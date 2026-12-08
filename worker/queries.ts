// Query baca untuk halaman publik (D1, prepared statements). Hanya konten `published` dengan published_at <= sekarang yang tayang.
import type { Env } from './env';
import type { Category, Settings, Tag } from '../shared/types';
import { excerptOf, readingMinutes } from '../shared/text';

export interface Card {
  id: string; title: string; slug: string; excerpt: string; published_at: string; updated_at: string; author_name: string; is_featured: number;
  category_name: string; category_slug: string; cover_key: string | null; cover_w: number | null; cover_h: number | null; cover_alt: string; minutes: number; pv?: number;
}
const CARD = `SELECT a.id, a.title, a.slug, a.excerpt, SUBSTR(a.content, 1, 600) AS snippet, LENGTH(a.content) AS len, a.published_at, a.updated_at, a.author_name, a.is_featured,
  c.name AS category_name, c.slug AS category_slug, m.object_key AS cover_key, m.width AS cover_w, m.height AS cover_h, m.alt_text AS cover_alt
  FROM articles a JOIN categories c ON c.id = a.category_id LEFT JOIN media m ON m.id = a.cover_media_id`;
const LIVE = "a.status = 'published' AND a.published_at <= ?";
/** Artikel kategori Sejarah HANYA tampil di halaman /sejarah/ (dan URL artikelnya sendiri); semua daftar umum (beranda, arsip, populer, tag, cari, terkait, RSS) mengecualikannya. */
export const NOT_HISTORY = "c.slug <> 'sejarah'";

const toCard = (r: any): Card => ({ ...r, excerpt: r.excerpt || excerptOf(r.snippet || '', 160), minutes: Math.max(1, Math.round(r.len / 6.5 / 200)) });
const now = () => new Date().toISOString();

// Pengaturan & kategori dibaca di SETIAP permintaan (juga saat halaman sudah ada di cache edge, karena content_version ada di pengaturan).
// Memo singkat per isolate menghapus 1–2 round-trip D1 per kunjungan; admin menyimpan → resetSiteMemo() (isolate yang sama) atau kedaluwarsa dalam ≤ MEMO_TTL.
const MEMO_TTL = 15_000;
let memoSettings: { t: number; v: Promise<Settings> } | null = null, memoCats: { t: number; v: Promise<Category[]> } | null = null;
export function resetSiteMemo() { memoSettings = null; memoCats = null; }
const fresh = <T,>(m: { t: number; v: Promise<T> } | null): m is { t: number; v: Promise<T> } => !!m && Date.now() - m.t < MEMO_TTL;

export function loadSettings(env: Env): Promise<Settings> {
  if (fresh(memoSettings)) return memoSettings.v;
  const v = env.DB.prepare('SELECT key, value FROM site_settings').all<{ key: string; value: string }>().then(r => {
    const s: Settings = {}; for (const x of r.results) s[x.key] = x.value; return s;
  });
  memoSettings = { t: Date.now(), v };
  v.catch(() => { if (memoSettings?.v === v) memoSettings = null; }); // galat tidak boleh "menempel"
  return v;
}
export function loadCategories(env: Env): Promise<Category[]> {
  if (fresh(memoCats)) return memoCats.v;
  const v = env.DB.prepare('SELECT * FROM categories ORDER BY sort_order, name').all<Category>().then(r => r.results);
  memoCats = { t: Date.now(), v };
  v.catch(() => { if (memoCats?.v === v) memoCats = null; });
  return v;
}

export async function listLive(env: Env, o: { limit: number; offset?: number; categoryId?: string; tagId?: string; exclude?: string[]; categorySlugs?: string[] }): Promise<Card[]> {
  const where = [LIVE], bind: unknown[] = [now()];
  if (!o.categoryId && !o.categorySlugs?.length) where.push(NOT_HISTORY);
  if (o.categoryId) { where.push('a.category_id = ?'); bind.push(o.categoryId); }
  if (o.categorySlugs?.length) { where.push(`c.slug IN (${o.categorySlugs.map(() => '?').join(',')})`); bind.push(...o.categorySlugs); }
  if (o.tagId) { where.push('EXISTS (SELECT 1 FROM article_tags x WHERE x.article_id = a.id AND x.tag_id = ?)'); bind.push(o.tagId); }
  if (o.exclude?.length) { where.push(`a.id NOT IN (${o.exclude.map(() => '?').join(',')})`); bind.push(...o.exclude); }
  const r = await env.DB.prepare(`${CARD} WHERE ${where.join(' AND ')} ORDER BY a.published_at DESC LIMIT ? OFFSET ?`).bind(...bind, o.limit, o.offset ?? 0).all();
  return r.results.map(toCard);
}
/** Artikel terpopuler sebuah kategori: total pageviews dari analytics_pages_daily (retensi ±13 bulan); sisanya diurutkan terbaru, sehingga slider tetap terisi walau statistik masih kosong. */
export async function popularLive(env: Env, categorySlug: string, n = 10): Promise<Card[]> {
  const r = await env.DB.prepare(`${CARD.replace('SELECT a.id,', 'SELECT COALESCE(v.pv, 0) AS pv, a.id,')}
    LEFT JOIN (SELECT path, SUM(pageviews) AS pv FROM analytics_pages_daily WHERE path LIKE ?1 GROUP BY path) v ON v.path = '/' || c.slug || '/' || a.slug || '/'
    WHERE ${LIVE.replace('?', '?2')} AND c.slug = ?3 ORDER BY COALESCE(v.pv, 0) DESC, a.published_at DESC LIMIT ?4`).bind(`/${categorySlug}/%`, now(), categorySlug, n).all();
  return r.results.map(toCard);
}
/** Artikel terpopuler seluruh situs: pageviews 30 hari terakhir (analytics_pages_daily); tanpa data → urut terbaru. */
export async function popularAll(env: Env, n = 6, days = 30): Promise<Card[]> {
  const since = new Date(Date.now() + 7 * 3600e3 - days * 86400e3).toISOString().slice(0, 10);
  const r = await env.DB.prepare(`${CARD.replace('SELECT a.id,', 'SELECT COALESCE(v.pv, 0) AS pv, a.id,')}
    LEFT JOIN (SELECT path, SUM(pageviews) AS pv FROM analytics_pages_daily WHERE day >= ?1 GROUP BY path) v ON v.path = '/' || c.slug || '/' || a.slug || '/'
    WHERE ${LIVE.replace('?', '?2')} AND ${NOT_HISTORY} ORDER BY COALESCE(v.pv, 0) DESC, a.published_at DESC LIMIT ?3`).bind(since, now(), n).all();
  return r.results.map(toCard);
}
export async function countLive(env: Env, o: { categoryId?: string; tagId?: string; exclude?: string[] } = {}): Promise<number> {
  const where = [LIVE], bind: unknown[] = [now()];
  if (!o.categoryId) where.push(NOT_HISTORY);
  if (o.categoryId) { where.push('a.category_id = ?'); bind.push(o.categoryId); }
  if (o.tagId) { where.push('EXISTS (SELECT 1 FROM article_tags x WHERE x.article_id = a.id AND x.tag_id = ?)'); bind.push(o.tagId); }
  if (o.exclude?.length) { where.push(`a.id NOT IN (${o.exclude.map(() => '?').join(',')})`); bind.push(...o.exclude); }
  return (await env.DB.prepare(`SELECT COUNT(*) AS n FROM articles a JOIN categories c ON c.id = a.category_id WHERE ${where.join(' AND ')}`).bind(...bind).first<{ n: number }>())?.n ?? 0;
}
export async function featured(env: Env): Promise<Card | null> {
  const r = await env.DB.prepare(`${CARD} WHERE ${LIVE} AND ${NOT_HISTORY} ORDER BY a.is_featured DESC, a.published_at DESC LIMIT 1`).bind(now()).first();
  return r ? toCard(r) : null;
}
/** Hero beranda: HANYA artikel bertanda "Pilihan editor" (is_featured = 1), terbaru dulu. Tanpa pilihan editor → hero statis. */
export async function featuredList(env: Env, n = 5): Promise<Card[]> {
  const r = await env.DB.prepare(`${CARD} WHERE ${LIVE} AND ${NOT_HISTORY} AND a.is_featured = 1 ORDER BY a.published_at DESC LIMIT ?`).bind(now(), n).all();
  return r.results.map(toCard);
}
export async function search(env: Env, q: string, limit = 20): Promise<Card[]> {
  const l = `%${q.replace(/[\\%_]/g, m => '\\' + m)}%`;
  const r = await env.DB.prepare(`${CARD} WHERE ${LIVE} AND ${NOT_HISTORY} AND (a.title LIKE ?2 ESCAPE '\\' OR a.excerpt LIKE ?2 ESCAPE '\\' OR a.content LIKE ?2 ESCAPE '\\') ORDER BY (a.title LIKE ?2 ESCAPE '\\') DESC, a.published_at DESC LIMIT ?3`).bind(now(), l, limit).all();
  return r.results.map(toCard);
}

export interface Full {
  id: string; title: string; slug: string; excerpt: string; content: string; status: string; published_at: string | null; updated_at: string; author_name: string; sources: string;
  seo_title: string | null; seo_description: string | null; canonical_url: string | null; category_id: string; category_name: string; category_slug: string;
  cover_key: string | null; cover_w: number | null; cover_h: number | null; cover_alt: string; cover_caption: string; cover_credit: string; og_key: string | null; tags: Tag[]; minutes: number;
}
const FULL = `SELECT a.*, c.name AS category_name, c.slug AS category_slug, m.object_key AS cover_key, m.width AS cover_w, m.height AS cover_h, m.alt_text AS cover_alt, m.caption AS cover_caption, m.credit AS cover_credit, o.object_key AS og_key
  FROM articles a JOIN categories c ON c.id = a.category_id LEFT JOIN media m ON m.id = a.cover_media_id LEFT JOIN media o ON o.id = a.og_media_id`;
async function hydrate(env: Env, r: any): Promise<Full> {
  const tags = await env.DB.prepare('SELECT t.id, t.name, t.slug FROM tags t JOIN article_tags x ON x.tag_id = t.id WHERE x.article_id = ? ORDER BY t.name').bind(r.id).all<Tag>();
  return { ...r, tags: tags.results, minutes: readingMinutes(r.content) };
}
export async function articleLive(env: Env, cat: string, slug: string): Promise<Full | null> {
  const r = await env.DB.prepare(`${FULL} WHERE c.slug = ? AND a.slug = ? AND a.status = 'published' AND a.published_at <= ?`).bind(cat, slug, now()).first();
  return r ? hydrate(env, r) : null;
}
export async function articleById(env: Env, id: string): Promise<Full | null> {
  const r = await env.DB.prepare(`${FULL} WHERE a.id = ?`).bind(id).first();
  return r ? hydrate(env, r) : null;
}
export async function related(env: Env, a: Full, n = 3): Promise<Card[]> {
  const same = await listLive(env, { limit: n, categoryId: a.category_id, exclude: [a.id] });
  if (same.length >= n) return same;
  return [...same, ...(await listLive(env, { limit: n - same.length, exclude: [a.id, ...same.map(s => s.id)] }))];
}
export async function tagBySlug(env: Env, slug: string): Promise<Tag | null> {
  return (await env.DB.prepare('SELECT id, name, slug FROM tags WHERE slug = ?').bind(slug).first<Tag>()) || null;
}
export async function redirectFor(env: Env, path: string): Promise<{ target_url: string; status_code: number } | null> {
  return (await env.DB.prepare('SELECT target_url, status_code FROM redirects WHERE source_path = ?').bind(path).first<{ target_url: string; status_code: number }>()) || null;
}

// API admin: artikel, kategori, tag, pengaturan, redirect, log. Semua query memakai binding parameter (prepared statements).
import type { Env } from './env';
import { json, clean, uuid, nowIso, log, bumpContent } from './util';
import { SLUG_RE, RESERVED_SLUGS, slugify } from '../shared/text';
import { STATUSES, SETTING_KEYS, type ArticleStatus } from '../shared/types';

const PER = 20;
type Ctx = { env: Env; req: Request; url: URL; me: { id: string }; ctx: ExecutionContext };
const pageOf = (url: URL) => { const n = Math.floor(Number(url.searchParams.get('page'))); return n >= 1 ? Math.min(n, 100000) : 1; };

// ---------- redirect otomatis saat path berubah ----------
export async function addRedirect(env: Env, from: string, to: string) {
  if (from === to) return;
  // Hindari rantai/loop: arahkan redirect lama yang menuju `from` langsung ke `to`; hapus redirect yang berasal dari `to`.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM redirects WHERE source_path = ?').bind(to),
    env.DB.prepare('UPDATE redirects SET target_url = ? WHERE target_url = ?').bind(to, from),
    env.DB.prepare("INSERT INTO redirects (source_path, target_url, status_code, created_at) VALUES (?, ?, 301, ?) ON CONFLICT(source_path) DO UPDATE SET target_url = excluded.target_url, status_code = 301").bind(from, to, nowIso()),
  ]);
}

// ---------- artikel ----------
const LIST_SQL = `SELECT a.id, a.title, a.slug, a.excerpt, a.cover_media_id, a.og_media_id, a.category_id, a.status, a.is_featured, a.author_name, a.sources,
  a.published_at, a.created_at, a.updated_at, a.seo_title, a.seo_description, a.canonical_url, c.name AS category_name, c.slug AS category_slug, m.object_key AS cover_key
  FROM articles a JOIN categories c ON c.id = a.category_id LEFT JOIN media m ON m.id = a.cover_media_id`;

export async function articlesList({ env, url }: Ctx) {
  const page = pageOf(url), status = url.searchParams.get('status') || '', cat = url.searchParams.get('category') || '', q = clean(url.searchParams.get('q'), 80);
  const where: string[] = [], bind: unknown[] = [];
  if ((STATUSES as string[]).includes(status)) { where.push('a.status = ?'); bind.push(status); }
  if (cat) { where.push('a.category_id = ?'); bind.push(cat); }
  if (q) { where.push("(a.title LIKE ? ESCAPE '\\' OR a.slug LIKE ? ESCAPE '\\')"); const l = `%${q.replace(/[\\%_]/g, m => '\\' + m)}%`; bind.push(l, l); }
  const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const [rows, total] = await Promise.all([
    env.DB.prepare(`${LIST_SQL}${w} ORDER BY a.updated_at DESC LIMIT ? OFFSET ?`).bind(...bind, PER, (page - 1) * PER).all(),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM articles a${w}`).bind(...bind).first<{ n: number }>(),
  ]);
  return json({ rows: rows.results, total: total?.n ?? 0, page, per: PER });
}

export async function articleGet({ env }: Ctx, id: string) {
  const a = await env.DB.prepare('SELECT a.*, c.slug AS category_slug FROM articles a JOIN categories c ON c.id = a.category_id WHERE a.id = ?').bind(id).first<{ cover_media_id: string | null; og_media_id: string | null }>();
  if (!a) return json({ error: 'not_found' }, 404);
  const tags = await env.DB.prepare('SELECT t.id, t.name, t.slug FROM tags t JOIN article_tags x ON x.tag_id = t.id WHERE x.article_id = ? ORDER BY t.name').bind(id).all();
  const m = (mid: string | null) => (mid ? env.DB.prepare('SELECT * FROM media WHERE id = ?').bind(mid).first() : Promise.resolve(null));
  const [cover, og] = await Promise.all([m(a.cover_media_id), m(a.og_media_id)]);
  return json({ ...a, tags: tags.results, cover, og });
}

interface Input { title: string; slug: string; excerpt: string; content: string; category_id: string; cover_media_id: string | null; og_media_id: string | null;
  status: ArticleStatus; published_at: string | null; is_featured: number; author_name: string; sources: string; seo_title: string | null; seo_description: string | null; canonical_url: string | null; tags: string[] }

async function parse(env: Env, b: any): Promise<{ v?: Input; error?: string }> {
  const title = clean(b?.title, 160); if (!title) return { error: 'title' };
  const slug = clean(b?.slug, 100) || slugify(title); if (!SLUG_RE.test(slug)) return { error: 'slug' };
  const content = typeof b?.content === 'string' ? b.content.slice(0, 200_000) : '';
  const category_id = clean(b?.category_id, 64);
  if (!(await env.DB.prepare('SELECT 1 FROM categories WHERE id = ?').bind(category_id).first())) return { error: 'category' };
  let status = clean(b?.status, 12) as ArticleStatus; if (!STATUSES.includes(status)) status = 'draft';
  let published_at: string | null = null;
  if (typeof b?.published_at === 'string' && b.published_at) { const d = new Date(b.published_at); if (isNaN(+d)) return { error: 'date' }; published_at = d.toISOString(); }
  if (status === 'published' || status === 'scheduled') {
    if (!content.trim()) return { error: 'content_empty' };
    published_at = published_at || nowIso();
    status = +new Date(published_at) > Date.now() + 30_000 ? 'scheduled' : 'published';
  }
  const canon = clean(b?.canonical_url, 300); if (canon && !/^https:\/\/[^\s]+$/.test(canon)) return { error: 'canonical' };
  const idOrNull = async (t: 'media', v: unknown) => { const s = clean(v, 64); if (!s) return null; return (await env.DB.prepare(`SELECT id FROM ${t} WHERE id = ?`).bind(s).first()) ? s : null; };
  const tags = Array.isArray(b?.tags) ? [...new Set((b.tags as unknown[]).map(x => clean(x, 40)).filter(Boolean))].slice(0, 10) : [];
  return { v: { title, slug, excerpt: clean(b?.excerpt, 400), content, category_id, cover_media_id: await idOrNull('media', b?.cover_media_id), og_media_id: await idOrNull('media', b?.og_media_id),
    status, published_at, is_featured: b?.is_featured ? 1 : 0, author_name: clean(b?.author_name, 80), sources: clean(b?.sources, 3000),
    seo_title: clean(b?.seo_title, 70) || null, seo_description: clean(b?.seo_description, 170) || null, canonical_url: canon || null, tags } };
}

async function tagStatements(env: Env, articleId: string, names: string[]) {
  const st: D1PreparedStatement[] = [env.DB.prepare('DELETE FROM article_tags WHERE article_id = ?').bind(articleId)];
  for (const name of names) {
    const slug = slugify(name, 50); if (!slug) continue;
    st.push(env.DB.prepare('INSERT OR IGNORE INTO tags (id, name, slug) VALUES (?, ?, ?)').bind(uuid(), name, slug));
    st.push(env.DB.prepare('INSERT OR IGNORE INTO article_tags (article_id, tag_id) SELECT ?, id FROM tags WHERE slug = ?').bind(articleId, slug));
  }
  return st;
}

export async function articleSave({ env, req, me, ctx }: Ctx, id: string | null) {
  const { v, error } = await parse(env, await req.json().catch(() => null)); if (!v) return json({ error }, 400);
  const prev = id ? await env.DB.prepare('SELECT a.slug, a.status, a.category_id, c.slug AS cat FROM articles a JOIN categories c ON c.id = a.category_id WHERE a.id = ?').bind(id).first<{ slug: string; status: string; category_id: string; cat: string }>() : null;
  if (id && !prev) return json({ error: 'not_found' }, 404);
  const dup = await env.DB.prepare('SELECT id FROM articles WHERE category_id = ? AND slug = ? AND id != ?').bind(v.category_id, v.slug, id || '').first();
  if (dup) return json({ error: 'slug_taken' }, 409);
  const now = nowIso(), aid = id || uuid(), author = v.author_name;
  const main = id
    ? env.DB.prepare(`UPDATE articles SET title=?, slug=?, excerpt=?, content=?, cover_media_id=?, og_media_id=?, category_id=?, status=?, is_featured=?, author_name=?, sources=?, published_at=?, updated_at=?, seo_title=?, seo_description=?, canonical_url=? WHERE id=?`)
        .bind(v.title, v.slug, v.excerpt, v.content, v.cover_media_id, v.og_media_id, v.category_id, v.status, v.is_featured, author, v.sources, v.published_at, now, v.seo_title, v.seo_description, v.canonical_url, id)
    : env.DB.prepare(`INSERT INTO articles (id, title, slug, excerpt, content, cover_media_id, og_media_id, category_id, status, is_featured, author_name, sources, published_at, created_at, updated_at, seo_title, seo_description, canonical_url) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(aid, v.title, v.slug, v.excerpt, v.content, v.cover_media_id, v.og_media_id, v.category_id, v.status, v.is_featured, author, v.sources, v.published_at, now, now, v.seo_title, v.seo_description, v.canonical_url);
  await env.DB.batch([main, ...(await tagStatements(env, aid, v.tags))]);

  // Slug/kategori berubah pada artikel yang pernah tayang → redirect 301 dari URL lama.
  let redirected = false;
  if (prev && (prev.status === 'published' || prev.status === 'archived') && (prev.slug !== v.slug || prev.category_id !== v.category_id)) {
    const cat = await env.DB.prepare('SELECT slug FROM categories WHERE id = ?').bind(v.category_id).first<{ slug: string }>();
    await addRedirect(env, `/${prev.cat}/${prev.slug}/`, `/${cat!.slug}/${v.slug}/`); redirected = true;
  }
  const action = !prev ? 'create' : prev.status !== v.status ? (v.status === 'published' ? 'publish' : v.status === 'scheduled' ? 'schedule' : v.status === 'archived' ? 'archive' : 'unpublish') : 'update';
  await log(env, me.id, action, 'article', aid, 'success', { title: v.title.slice(0, 80), status: v.status });
  await bumpContent(env, ctx);
  return json({ id: aid, status: v.status, published_at: v.published_at, slug: v.slug, redirected }, id ? 200 : 201);
}

export async function articleDelete({ env, me, ctx }: Ctx, id: string) {
  const a = await env.DB.prepare('SELECT title FROM articles WHERE id = ?').bind(id).first<{ title: string }>();
  if (!a) return json({ error: 'not_found' }, 404);
  await env.DB.prepare('DELETE FROM articles WHERE id = ?').bind(id).run();
  await log(env, me.id, 'delete', 'article', id, 'success', { title: a.title.slice(0, 80) });
  await bumpContent(env, ctx);
  return json({ ok: true });
}

// ---------- kategori ----------
export async function categoriesList({ env }: Ctx) {
  const r = await env.DB.prepare(`SELECT c.*, (SELECT COUNT(*) FROM articles a WHERE a.category_id = c.id) AS article_count FROM categories c ORDER BY c.sort_order, c.name`).all();
  return json({ rows: r.results });
}
export async function categorySave({ env, req, me, ctx }: Ctx, id: string | null) {
  const b = (await req.json().catch(() => null)) as any;
  const name = clean(b?.name, 60), slug = clean(b?.slug, 60) || slugify(name);
  if (!name) return json({ error: 'name' }, 400);
  if (!SLUG_RE.test(slug) || RESERVED_SLUGS.has(slug)) return json({ error: 'slug' }, 400);
  const dup = await env.DB.prepare('SELECT id FROM categories WHERE slug = ? AND id != ?').bind(slug, id || '').first();
  if (dup) return json({ error: 'slug_taken' }, 409);
  const vals = [name, slug, clean(b?.description, 400), clean(b?.seo_title, 70) || null, clean(b?.seo_description, 170) || null, Math.max(0, Math.min(999, Math.floor(Number(b?.sort_order) || 0)))];
  const cid = id || uuid();
  if (id) {
    const old = await env.DB.prepare('SELECT slug FROM categories WHERE id = ?').bind(id).first<{ slug: string }>();
    if (!old) return json({ error: 'not_found' }, 404);
    await env.DB.prepare('UPDATE categories SET name=?, slug=?, description=?, seo_title=?, seo_description=?, sort_order=? WHERE id=?').bind(...vals, id).run();
    if (old.slug !== slug) { // semua URL artikel & halaman kategori ikut berubah → redirect 301
      await addRedirect(env, `/${old.slug}/`, `/${slug}/`);
      const arts = await env.DB.prepare("SELECT slug FROM articles WHERE category_id = ? AND status IN ('published','archived')").bind(id).all<{ slug: string }>();
      for (const a of arts.results) await addRedirect(env, `/${old.slug}/${a.slug}/`, `/${slug}/${a.slug}/`);
    }
  } else await env.DB.prepare('INSERT INTO categories (name, slug, description, seo_title, seo_description, sort_order, id) VALUES (?,?,?,?,?,?,?)').bind(...vals, cid).run();
  await log(env, me.id, id ? 'update' : 'create', 'category', cid, 'success', { name });
  await bumpContent(env, ctx);
  return json({ id: cid }, id ? 200 : 201);
}
export async function categoryDelete({ env, me, ctx }: Ctx, id: string) {
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM articles WHERE category_id = ?').bind(id).first<{ n: number }>();
  if ((n?.n ?? 0) > 0) return json({ error: 'in_use', detail: 'Pindahkan atau hapus artikel di kategori ini dulu.' }, 409);
  await env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
  await log(env, me.id, 'delete', 'category', id); await bumpContent(env, ctx);
  return json({ ok: true });
}

// ---------- tag ----------
export async function tagsList({ env }: Ctx) {
  const r = await env.DB.prepare('SELECT t.id, t.name, t.slug, (SELECT COUNT(*) FROM article_tags x WHERE x.tag_id = t.id) AS article_count FROM tags t ORDER BY t.name').all();
  return json({ rows: r.results });
}
export async function tagDelete({ env, me, ctx }: Ctx, id: string) {
  await env.DB.prepare('DELETE FROM tags WHERE id = ?').bind(id).run();
  await log(env, me.id, 'delete', 'tag', id); await bumpContent(env, ctx);
  return json({ ok: true });
}

// ---------- pengaturan ----------
export async function settingsGet({ env }: Ctx) {
  const r = await env.DB.prepare('SELECT key, value FROM site_settings').all<{ key: string; value: string }>();
  const out: Record<string, string> = {}; for (const k of SETTING_KEYS) out[k] = '';
  for (const x of r.results) if ((SETTING_KEYS as readonly string[]).includes(x.key)) out[x.key] = x.value;
  return json(out);
}
export async function settingsSave({ env, req, me, ctx }: Ctx) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null; if (!b) return json({ error: 'body' }, 400);
  const now = nowIso(), st: D1PreparedStatement[] = [];
  for (const k of SETTING_KEYS) {
    if (!(k in b)) continue;
    let v = clean(b[k], k === 'description' ? 300 : 160);
    if (k.startsWith('social_') && v && !/^https:\/\/[^\s]+$/.test(v)) return json({ error: 'url', detail: `${k}: gunakan URL https://` }, 400);
    if (k === 'ads_enabled' && v !== '' && v !== '0' && v !== '1') return json({ error: 'ads', detail: 'ads_enabled: 0 atau 1' }, 400);
    if (k === 'ads_client' && v && !/^ca-pub-\d{10,20}$/.test(v)) return json({ error: 'ads', detail: 'ads_client: format ca-pub-1234567890123456' }, 400);
    if (k.startsWith('ads_slot_') && v && !/^\d{6,20}$/.test(v)) return json({ error: 'ads', detail: `${k}: isi angka ID unit iklan (data-ad-slot)` }, 400);
    if (k === 'contact_email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return json({ error: 'email' }, 400);
    st.push(env.DB.prepare('INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at').bind(k, v, now));
  }
  if (st.length) await env.DB.batch(st);
  await log(env, me.id, 'update', 'settings', null); await bumpContent(env, ctx);
  return json({ ok: true });
}

// ---------- redirect manual & audit SEO ----------
export async function redirectsList({ env }: Ctx) { return json({ rows: (await env.DB.prepare('SELECT * FROM redirects ORDER BY created_at DESC LIMIT 500').all()).results }); }
export async function redirectCreate({ env, req, me, ctx }: Ctx) {
  const b = (await req.json().catch(() => null)) as any;
  const src = clean(b?.source_path, 300), target = clean(b?.target_url, 500), code = [301, 302, 307, 308].includes(Number(b?.status_code)) ? Number(b.status_code) : 301;
  if (!/^\/[^\s?#]*$/.test(src) || /^\/(api|ruang-editor)(\/|$)/.test(src)) return json({ error: 'source' }, 400);
  if (!/^(\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/.test(target)) return json({ error: 'target' }, 400);
  if (target === src) return json({ error: 'loop' }, 400);
  await env.DB.prepare('INSERT INTO redirects (source_path, target_url, status_code, created_at) VALUES (?,?,?,?) ON CONFLICT(source_path) DO UPDATE SET target_url=excluded.target_url, status_code=excluded.status_code').bind(src, target, code, nowIso()).run();
  await log(env, me.id, 'create', 'redirect', src); await bumpContent(env, ctx);
  return json({ ok: true }, 201);
}
export async function redirectDelete({ env, url, me, ctx }: Ctx) {
  const src = url.searchParams.get('source') || '';
  await env.DB.prepare('DELETE FROM redirects WHERE source_path = ?').bind(src).run();
  await log(env, me.id, 'delete', 'redirect', src); await bumpContent(env, ctx);
  return json({ ok: true });
}
export async function seoAudit({ env }: Ctx) {
  const q = (sql: string) => env.DB.prepare(sql).first<{ n: number }>().then(r => r?.n ?? 0);
  const pub = "status = 'published'";
  const [published, noDesc, noExcerpt, noCover, noAlt, longTitle] = await Promise.all([
    q(`SELECT COUNT(*) n FROM articles WHERE ${pub}`),
    q(`SELECT COUNT(*) n FROM articles WHERE ${pub} AND (seo_description IS NULL OR seo_description = '') AND excerpt = ''`),
    q(`SELECT COUNT(*) n FROM articles WHERE ${pub} AND excerpt = ''`),
    q(`SELECT COUNT(*) n FROM articles WHERE ${pub} AND cover_media_id IS NULL`),
    q(`SELECT COUNT(*) n FROM articles a JOIN media m ON m.id = a.cover_media_id WHERE a.${pub} AND m.alt_text = ''`),
    q(`SELECT COUNT(*) n FROM articles WHERE ${pub} AND LENGTH(COALESCE(seo_title, title)) > 65`),
  ]);
  const cats = await q('SELECT COUNT(*) n FROM categories');
  return json({ published, categories: cats, sitemap_urls: published + cats + 6,
    issues: { no_meta_description: noDesc, no_excerpt: noExcerpt, no_cover: noCover, cover_without_alt: noAlt, title_too_long: longTitle } });
}

// ---------- log aktivitas ----------
export async function logsList({ env, url }: Ctx) {
  const page = pageOf(url);
  const [rows, total] = await Promise.all([
    env.DB.prepare('SELECT id, actor_id, action, entity_type, entity_id, outcome, metadata, created_at FROM activity_logs ORDER BY id DESC LIMIT ? OFFSET ?').bind(PER, (page - 1) * PER).all(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM activity_logs').first<{ n: number }>(),
  ]);
  return json({ rows: rows.results, total: total?.n ?? 0, page, per: PER });
}

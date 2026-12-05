// Analytics first-party (privacy-friendly). Alur: beacon.js → POST /api/analytics/collect → agregat harian di D1 → GET /api/admin/analytics/summary.
// TIDAK menyimpan IP mentah, user-agent mentah, atau cookie. Dedup memakai hash harian (IP+UA+garam rahasia+tanggal WIB) yang dihapus setelah 2 hari.
import type { Env } from './env';
import { json, clientIp, overLimit, sameOrigin, sha256Hex } from './util';
import { wibDay } from '../shared/text';


// ---------- Pemulihan skema ----------
// Penyebab umum Galat 500 di Dashboard/Statistik: `wrangler deploy` TIDAK menjalankan migrasi D1, sehingga tabel analytics_* belum ada di
// database produksi ("no such table"). Statement di bawah identik dengan db/migrations/0003_analytics.sql dan idempoten (IF NOT EXISTS).
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS analytics_daily (day TEXT PRIMARY KEY NOT NULL, pageviews INTEGER NOT NULL DEFAULT 0, visitors INTEGER NOT NULL DEFAULT 0, sessions INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS analytics_pages_daily (day TEXT NOT NULL, path TEXT NOT NULL, pageviews INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path))',
  "CREATE TABLE IF NOT EXISTS analytics_sources_daily (day TEXT NOT NULL, source TEXT NOT NULL, host TEXT NOT NULL DEFAULT '', sessions INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source, host))",
  'CREATE TABLE IF NOT EXISTS analytics_devices_daily (day TEXT NOT NULL, device TEXT NOT NULL, visitors INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, device))',
  'CREATE TABLE IF NOT EXISTS analytics_countries_daily (day TEXT NOT NULL, country TEXT NOT NULL, visitors INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, country))',
  "CREATE TABLE IF NOT EXISTS analytics_visitors_daily (day TEXT NOT NULL, vhash TEXT NOT NULL, last_ts INTEGER NOT NULL, last_path TEXT NOT NULL DEFAULT '', PRIMARY KEY (day, vhash))",
];
let schemaReady: Promise<void> | null = null;
/** Pastikan tabel analytics ada. Dijalankan paling banyak sekali per isolate; bila gagal, percobaan berikutnya diulang. */
export function ensureAnalyticsSchema(env: Env): Promise<void> {
  if (!schemaReady) schemaReady = env.DB.batch(SCHEMA.map(q => env.DB.prepare(q))).then(() => undefined, e => { schemaReady = null; throw e; });
  return schemaReady;
}
const isMissingTable = (e: unknown) => /no such table|no such column/i.test(String((e as Error)?.message || e));
/** Jalankan kueri analytics; bila tabel belum ada, buat lalu ulangi sekali. */
async function withSchema<T>(env: Env, fn: () => Promise<T>): Promise<T> {
  try { return await fn(); } catch (e) {
    if (!isMissingTable(e)) throw e;
    await ensureAnalyticsSchema(env);
    return fn();
  }
}

const SESSION_GAP = 30 * 60 * 1000;
const BOT = /bot|crawl|spider|slurp|bing|facebookexternalhit|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|java\/|go-http|axios|node-fetch|httpclient|scrapy/i;
const SEARCH = /(^|\.)(google|bing|duckduckgo|yahoo|yandex|ecosia|baidu|brave|startpage|qwant)\./i;
const SOCIAL = /(^|\.)(facebook|instagram|twitter|x|t|youtube|youtu|tiktok|whatsapp|wa|telegram|linkedin|pinterest|reddit|threads|lnkd)\.(com|co|be|me|in|net)$/i;

function normPath(p: unknown): string | null {
  if (typeof p !== 'string' || p.length > 300) return null;
  let path: string; try { path = new URL(p, 'https://x.invalid').pathname; } catch { return null; }
  if (!/^\/[A-Za-z0-9/_\-.%~]*$/.test(path) || path.length > 200) return null;
  if (/^\/(api|ruang-editor|pratinjau|cari|assets|media)(\/|$)/.test(path)) return null;
  if (!path.endsWith('/') && !/\.[a-z0-9]{2,5}$/i.test(path)) path += '/';
  return path;
}
const device = (ua: string) => (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? 'tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'mobile' : 'desktop');

export async function collect(req: Request, env: Env): Promise<Response> {
  const no = () => new Response(null, { status: 204 });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!sameOrigin(req, env)) return json({ error: 'origin' }, 403);
  const ip = clientIp(req);
  if (await overLimit(env.RATE_LIMITER_COLLECT, ip, 'collect', 60)) return json({ error: 'rate' }, 429);
  if (Number(req.headers.get('Content-Length') || 0) > 1024) return json({ error: 'size' }, 413);
  const ua = req.headers.get('User-Agent') || '';
  if (!ua || BOT.test(ua) || (req.cf as unknown as { botManagement?: { verifiedBot?: boolean } } | undefined)?.botManagement?.verifiedBot) return no();
  let b: { p?: string; r?: string } = {};
  try { b = JSON.parse((await req.text()).slice(0, 1024)); } catch { return no(); }
  const path = normPath(b.p); if (!path) return no();

  const now = Date.now(), day = wibDay(now), site = new URL(env.SITE_URL).hostname.replace(/^www\./, '');
  let source = 'Direct', host = '';
  if (b.r) { try { const h = new URL(b.r).hostname.replace(/^www\./, '').toLowerCase();
    if (h && h !== site) { host = h.slice(0, 80); source = SEARCH.test(h) ? 'Organic Search' : SOCIAL.test(h) ? 'Social' : 'Referral'; if (source !== 'Referral') host = h.replace(/^(m|l|lm|mobile)\./, ''); } } catch { /* abaikan */ } }

  const vhash = (await sha256Hex(`${env.ANALYTICS_SALT}|${day}|${ip}|${ua}`)).slice(0, 24);
  let prev: { last_ts: number; last_path: string } | null = null;
  try { prev = await withSchema(env, () => env.DB.prepare('SELECT last_ts, last_path FROM analytics_visitors_daily WHERE day = ? AND vhash = ?').bind(day, vhash).first<{ last_ts: number; last_path: string }>()); } catch (e) { console.error('collect', e); return no(); }
  if (prev && prev.last_path === path && now - prev.last_ts < 3000) return no(); // dedup: muat ulang/ganda dalam 3 detik
  const nv = prev ? 0 : 1, ns = !prev || now - prev.last_ts > SESSION_GAP ? 1 : 0;
  const ts = new Date(now).toISOString(), db = env.DB;
  const st = [
    db.prepare('INSERT INTO analytics_visitors_daily (day, vhash, last_ts, last_path) VALUES (?,?,?,?) ON CONFLICT(day, vhash) DO UPDATE SET last_ts = excluded.last_ts, last_path = excluded.last_path').bind(day, vhash, now, path),
    db.prepare('INSERT INTO analytics_daily (day, pageviews, visitors, sessions, updated_at) VALUES (?,1,?,?,?) ON CONFLICT(day) DO UPDATE SET pageviews = pageviews + 1, visitors = visitors + excluded.visitors, sessions = sessions + excluded.sessions, updated_at = excluded.updated_at').bind(day, nv, ns, ts),
    db.prepare('INSERT INTO analytics_pages_daily (day, path, pageviews) VALUES (?,?,1) ON CONFLICT(day, path) DO UPDATE SET pageviews = pageviews + 1').bind(day, path),
  ];
  if (ns) st.push(db.prepare('INSERT INTO analytics_sources_daily (day, source, host, sessions) VALUES (?,?,?,1) ON CONFLICT(day, source, host) DO UPDATE SET sessions = sessions + 1').bind(day, source, host));
  if (nv) {
    st.push(db.prepare('INSERT INTO analytics_devices_daily (day, device, visitors) VALUES (?,?,1) ON CONFLICT(day, device) DO UPDATE SET visitors = visitors + 1').bind(day, device(ua)));
    const cc = String((req.cf as unknown as { country?: string } | undefined)?.country || '').toUpperCase();
    if (/^[A-Z]{2}$/.test(cc) && cc !== 'XX') st.push(db.prepare('INSERT INTO analytics_countries_daily (day, country, visitors) VALUES (?,?,1) ON CONFLICT(day, country) DO UPDATE SET visitors = visitors + 1').bind(day, cc));
  }
  try { await withSchema(env, () => db.batch(st)); } catch (e) { console.error('collect', e); } // pengukuran tidak boleh membuat halaman publik gagal
  return no();
}

// Retensi: dedup 2 hari; agregat 400 hari (~13 bulan).
export async function analyticsCleanup(env: Env) {
  const d2 = wibDay(Date.now() - 2 * 864e5), d400 = wibDay(Date.now() - 400 * 864e5);
  await ensureAnalyticsSchema(env);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM analytics_visitors_daily WHERE day < ?').bind(d2),
    ...['analytics_daily', 'analytics_pages_daily', 'analytics_sources_daily', 'analytics_devices_daily', 'analytics_countries_daily'].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE day < ?`).bind(d400)),
  ]);
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const addDays = (d: string, n: number) => new Date(+new Date(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((+new Date(b + 'T00:00:00Z') - +new Date(a + 'T00:00:00Z')) / 864e5) + 1;
const MIN_COUNTRY_TOTAL = 20;

async function totals(env: Env, from: string, to: string) {
  const r = await env.DB.prepare('SELECT day, pageviews, visitors, sessions FROM analytics_daily WHERE day BETWEEN ? AND ? ORDER BY day').bind(from, to).all<{ day: string; pageviews: number; visitors: number; sessions: number }>();
  const map = new Map(r.results.map(x => [x.day, x])), series: { day: string; pageviews: number; visitors: number; sessions: number }[] = [];
  const t = { pageviews: 0, visitors: 0, sessions: 0 };
  for (let d = from; d <= to; d = addDays(d, 1)) { const x = map.get(d) || { day: d, pageviews: 0, visitors: 0, sessions: 0 }; series.push(x); t.pageviews += x.pageviews; t.visitors += x.visitors; t.sessions += x.sessions; }
  return { series, total: t };
}

export const analyticsSummary = (env: Env, url: URL): Promise<Response> => withSchema(env, () => analyticsSummaryRaw(env, url));
async function analyticsSummaryRaw(env: Env, url: URL): Promise<Response> {
  const today = wibDay();
  let to = url.searchParams.get('to') || today, from = url.searchParams.get('from') || addDays(to, -6);
  if (!DAY_RE.test(from) || !DAY_RE.test(to) || from > to) return json({ error: 'range' }, 400);
  if (to > today) to = today; if (daysBetween(from, to) > 366) from = addDays(to, -365);
  const len = daysBetween(from, to), compare = url.searchParams.get('compare') === '1';
  const pFrom = addDays(from, -len), pTo = addDays(from, -1);
  const category = (url.searchParams.get('category') || '').replace(/[^a-z0-9-]/g, ''), pathQ = url.searchParams.get('path') || '';
  const pathFilter = pathQ && /^\/[A-Za-z0-9/_\-.%~]{0,200}$/.test(pathQ) ? pathQ : '';
  const like = category ? `/${category}/%` : pathFilter ? `${pathFilter.replace(/[\\%_]/g, m => '\\' + m)}%` : '';
  const filtered = !!like;

  const [cur, prv, pagesRes, srcRes, devRes, ctyRes, upd] = await Promise.all([
    filtered ? pageSeries(env, from, to, like) : totals(env, from, to),
    compare ? (filtered ? pageSeries(env, pFrom, pTo, like) : totals(env, pFrom, pTo)) : Promise.resolve(null),
    env.DB.prepare(`SELECT path, SUM(pageviews) AS pageviews FROM analytics_pages_daily WHERE day BETWEEN ?1 AND ?2 ${like ? "AND path LIKE ?3 ESCAPE '\\'" : ''} GROUP BY path ORDER BY pageviews DESC LIMIT 15`).bind(...(like ? [from, to, like] : [from, to])).all<{ path: string; pageviews: number }>(),
    env.DB.prepare('SELECT source, host, SUM(sessions) AS sessions FROM analytics_sources_daily WHERE day BETWEEN ? AND ? GROUP BY source, host ORDER BY sessions DESC').bind(from, to).all<{ source: string; host: string; sessions: number }>(),
    env.DB.prepare('SELECT device, SUM(visitors) AS visitors FROM analytics_devices_daily WHERE day BETWEEN ? AND ? GROUP BY device ORDER BY visitors DESC').bind(from, to).all<{ device: string; visitors: number }>(),
    env.DB.prepare('SELECT country, SUM(visitors) AS visitors FROM analytics_countries_daily WHERE day BETWEEN ? AND ? GROUP BY country ORDER BY visitors DESC LIMIT 10').bind(from, to).all<{ country: string; visitors: number }>(),
    env.DB.prepare('SELECT MAX(updated_at) AS u FROM analytics_daily').first<{ u: string | null }>(),
  ]);

  // Judul halaman dari D1 (bukan dari data beacon).
  const slugs = [...new Set(pagesRes.results.map(p => p.path.split('/').filter(Boolean)[1]).filter(Boolean))].slice(0, 30);
  const titles = new Map<string, string>();
  if (slugs.length) {
    const r = await env.DB.prepare(`SELECT a.title, a.slug, c.slug AS cs FROM articles a JOIN categories c ON c.id = a.category_id WHERE a.slug IN (${slugs.map(() => '?').join(',')})`).bind(...slugs).all<{ title: string; slug: string; cs: string }>();
    for (const x of r.results) titles.set(`/${x.cs}/${x.slug}/`, x.title);
  }
  const cats = await env.DB.prepare('SELECT slug, name FROM categories').all<{ slug: string; name: string }>();
  const catName = new Map(cats.results.map(c => [`/${c.slug}/`, c.name]));
  const pages = pagesRes.results.map(p => ({ path: p.path, title: p.path === '/' ? 'Beranda' : titles.get(p.path) || catName.get(p.path) || p.path, pageviews: p.pageviews }));

  const sessTotal = srcRes.results.reduce((a, x) => a + x.sessions, 0);
  const bySource = new Map<string, number>(); for (const s of srcRes.results) bySource.set(s.source, (bySource.get(s.source) || 0) + s.sessions);
  const devTotal = devRes.results.reduce((a, x) => a + x.visitors, 0), ctyTotal = ctyRes.results.reduce((a, x) => a + x.visitors, 0);
  return json({
    range: { from, to, days: len }, previous: compare ? { from: pFrom, to: pTo } : null, filtered, timezone: 'Asia/Jakarta',
    totals: cur.total, previousTotals: prv?.total ?? null, series: cur.series, previousSeries: prv?.series ?? null,
    sources: [...bySource].map(([source, sessions]) => ({ source, sessions, pct: sessTotal ? Math.round((sessions / sessTotal) * 1000) / 10 : 0 })).sort((a, b) => b.sessions - a.sessions),
    referrers: srcRes.results.filter(s => s.host).slice(0, 10),
    pages, devices: devRes.results.map(d => ({ ...d, pct: devTotal ? Math.round((d.visitors / devTotal) * 1000) / 10 : 0 })),
    countries: ctyTotal >= MIN_COUNTRY_TOTAL ? ctyRes.results : null, countriesMin: MIN_COUNTRY_TOTAL,
    updated_at: upd?.u ?? null,
    definitions: {
      visitors: 'Estimasi pengunjung unik per hari (hash harian IP+UA, tanpa cookie), dijumlahkan sepanjang rentang. Pengunjung yang kembali di hari lain dihitung lagi.',
      sessions: 'Rangkaian kunjungan dari pengunjung yang sama; sesi baru setelah 30 menit tidak aktif.',
      pageviews: 'Halaman publik yang berhasil dimuat dan dikirim beacon (bot, DNT/GPC, dan muat ulang <3 detik diabaikan).',
    },
  });
}
async function pageSeries(env: Env, from: string, to: string, like: string) {
  const r = await env.DB.prepare("SELECT day, SUM(pageviews) AS pageviews FROM analytics_pages_daily WHERE day BETWEEN ? AND ? AND path LIKE ? ESCAPE '\\' GROUP BY day").bind(from, to, like).all<{ day: string; pageviews: number }>();
  const m = new Map(r.results.map(x => [x.day, x.pageviews])), series: { day: string; pageviews: number; visitors: number; sessions: number }[] = []; let pv = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) { const p = m.get(d) || 0; pv += p; series.push({ day: d, pageviews: p, visitors: 0, sessions: 0 }); }
  return { series, total: { pageviews: pv, visitors: 0, sessions: 0 } };
}

export async function dashboardSummary(env: Env): Promise<Response> {
  const q = (sql: string) => env.DB.prepare(sql).first<{ n: number }>().then(r => r?.n ?? 0);
  const byStatus = await env.DB.prepare('SELECT status, COUNT(*) AS n FROM articles GROUP BY status').all<{ status: string; n: number }>();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [pub30, recent] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS n FROM articles WHERE status='published' AND published_at >= ?").bind(since).first<{ n: number }>(),
    env.DB.prepare('SELECT a.id, a.title, a.status, a.updated_at, a.published_at, c.name AS category_name, c.slug AS category_slug, a.slug FROM articles a JOIN categories c ON c.id = a.category_id ORDER BY a.updated_at DESC LIMIT 6').all(),
  ]);
  const today = wibDay(), s7 = addDays(today, -6), p7 = addDays(today, -13), p7e = addDays(today, -7);
  // Lalu lintas bersifat tambahan: bila tabel analytics bermasalah, Dashboard tetap tampil (angka 0 + pesan), bukan Galat 500.
  const zero = { pageviews: 0, visitors: 0, sessions: 0 };
  let traffic: { current: typeof zero; previous: typeof zero; series: { day: string; pageviews: number; visitors: number; sessions: number }[]; from: string; to: string; error?: string };
  try {
    const [cur, prv] = await withSchema(env, () => Promise.all([totals(env, s7, today), totals(env, p7, p7e)]));
    traffic = { current: cur.total, previous: prv.total, series: cur.series, from: s7, to: today };
  } catch (e) {
    console.error('dashboard traffic', e);
    traffic = { current: zero, previous: zero, series: [], from: s7, to: today, error: 'Data statistik belum dapat dibaca. Jalankan `npm run db:migrate:remote` lalu muat ulang.' };
  }
  const [cats, media] = await Promise.all([q('SELECT COUNT(*) n FROM categories'), q('SELECT COUNT(*) n FROM media')]);
  return json({ status: Object.fromEntries(byStatus.results.map(x => [x.status, x.n])), published_30d: pub30?.n ?? 0, categories: cats, media, recent: recent.results, traffic });
}

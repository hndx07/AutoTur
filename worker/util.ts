import type { Env } from './env';
import { resetSiteMemo } from './queries';

export const json = (d: unknown, s = 200, h: Record<string, string> = {}) =>
  new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...h } });
export const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const uuid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();
export const clientIp = (req: Request) => req.headers.get('CF-Connecting-IP') || 'unknown';

// ---------- Rate limit ----------
// Jalur utama: binding `ratelimits` (wrangler.jsonc). Cadangan: Cache API per-lokasi (tidak berfungsi di *.workers.dev).
type RL = { limit(o: { key: string }): Promise<{ success: boolean }> } | undefined;
async function cacheLimited(ip: string, bucket: string, max: number): Promise<boolean> {
  const c = caches.default, k = new Request(`https://rl.internal/${bucket}/${encodeURIComponent(ip)}`);
  let n = 0, t = Date.now();
  const hit = await c.match(k);
  if (hit) { const d = (await hit.json()) as { n: number; t: number }; n = d.n; t = d.t; }
  n++;
  const ttl = Math.max(1, 60 - Math.floor((Date.now() - t) / 1000));
  await c.put(k, new Response(JSON.stringify({ n, t }), { headers: { 'Cache-Control': `max-age=${ttl}` } }));
  return n > max;
}
/** true = harus ditolak. */
export async function overLimit(rl: RL, ip: string, bucket: string, max: number): Promise<boolean> {
  if (rl) { try { return !(await rl.limit({ key: `${bucket}:${ip}` })).success; } catch (e) { console.error('ratelimit', e); } }
  return cacheLimited(ip, bucket, max);
}

// ---------- Origin / CSRF ----------
export function allowedOrigins(env: Env, req: Request): Set<string> {
  const s = new Set<string>();
  try { s.add(new URL(env.SITE_URL).origin); } catch { /* SITE_URL belum valid */ }
  for (const o of (env.EXTRA_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean)) s.add(o);
  const u = new URL(req.url);
  s.add(u.origin); // host yang sedang diakses = same-origin menurut definisi; Origin situs lain tetap ditolak
  if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') s.add(u.origin);
  return s;
}
/** Operasi tulis: Origin HARUS ada dan terdaftar; bila tidak ada, Sec-Fetch-Site harus same-origin. */
export function sameOrigin(req: Request, env: Env): boolean {
  const o = req.headers.get('Origin');
  if (o) return allowedOrigins(env, req).has(o);
  return req.headers.get('Sec-Fetch-Site') === 'same-origin';
}

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export function timingSafeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let r = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) r |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return r === 0;
}

// ---------- Activity log ----------
export async function log(env: Env, actorId: string | null, action: string, entityType: string, entityId: string | null = null, outcome: 'success' | 'failure' = 'success', metadata?: Record<string, unknown>) {
  try {
    await env.DB.prepare('INSERT INTO activity_logs (actor_id, action, entity_type, entity_id, outcome, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(actorId, action, entityType, entityId, outcome, metadata ? JSON.stringify(metadata).slice(0, 500) : null, nowIso()).run();
  } catch (e) { console.error('log', e); }
}

// ---------- Versi konten & cache ----------
export async function bumpContent(env: Env, ctx?: ExecutionContext) {
  resetSiteMemo();
  await env.DB.prepare("INSERT INTO site_settings (key, value, updated_at) VALUES ('content_version', '1', ?) ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = excluded.updated_at").bind(nowIso()).run();
  // Opsional: purge cache edge Cloudflare (bila token & zone diisi). Gagal tidak membatalkan penyimpanan.
  if (env.CF_API_TOKEN && env.CF_ZONE_ID) {
    const p = fetch(`https://api.cloudflare.com/client/v4/zones/${env.CF_ZONE_ID}/purge_cache`, { method: 'POST',
      headers: { Authorization: `Bearer ${env.CF_API_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ purge_everything: true }) })
      .then(r => { if (!r.ok) console.error('purge', r.status); }).catch(e => console.error('purge', e));
    ctx ? ctx.waitUntil(p) : await p;
  }
}

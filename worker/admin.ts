// Router /api/admin/*: SEMUA rute memerlukan session Better Auth yang valid (diperiksa di sini, server-side) dan, untuk operasi tulis, Origin yang sah.
import type { Env } from './env';
import { logDeniedAccess, requireAdmin } from './auth';
import { json, clientIp, overLimit, sameOrigin } from './util';
import * as C from './content';
import { mediaCleanup, mediaDelete, mediaList, mediaOptimize, mediaUpdate, mediaUpload, storageSummary } from './media';
import { analyticsSummary, dashboardSummary } from './analytics';
import * as H from './history';

export async function admin(req: Request, env: Env, ctx: ExecutionContext, parts: string[]): Promise<Response> {
  const me = await requireAdmin(req, env);
  if (!me) { await logDeniedAccess(req, env); return json({ error: 'unauthorized' }, 401); }
  const write = req.method !== 'GET' && req.method !== 'HEAD';
  if (write && !sameOrigin(req, env)) return json({ error: 'origin' }, 403);
  const ip = clientIp(req);
  if (await overLimit(env.RATE_LIMITER_ADMIN, me.id || ip, 'admin', 120)) return json({ error: 'rate' }, 429, { 'Retry-After': '30' });
  const url = new URL(req.url), c = { env, req, url, me, ctx }, [res, id, sub] = parts, M = req.method;
  const bad = () => json({ error: 'not_found' }, 404);
  try {
    switch (res) {
      case 'me': case 'security': // 'security/me' = nama rute yang sama dengan Rutusmaps
        return M === 'GET' ? json({ id: me.id, email: me.email, name: me.name, role: 'admin', mfa: { enabled: true, required: true, aal: 'cloudflare-access' },
          session: { issued_at: me.iat ? new Date(me.iat * 1000).toISOString() : null, expires_at: me.exp ? new Date(me.exp * 1000).toISOString() : null, ip, user_agent: (req.headers.get('User-Agent') || '').slice(0, 300) } }) : bad();
      case 'summary': return M === 'GET' ? dashboardSummary(env) : bad();
      case 'analytics': return id === 'summary' && M === 'GET' ? analyticsSummary(env, url) : bad();
      case 'articles':
        if (!id) return M === 'GET' ? C.articlesList(c) : M === 'POST' ? C.articleSave(c, null) : bad();
        return M === 'GET' ? C.articleGet(c, id) : M === 'PUT' ? C.articleSave(c, id) : M === 'DELETE' ? C.articleDelete(c, id) : bad();
      case 'categories':
        if (!id) return M === 'GET' ? C.categoriesList(c) : M === 'POST' ? C.categorySave(c, null) : bad();
        return M === 'PUT' ? C.categorySave(c, id) : M === 'DELETE' ? C.categoryDelete(c, id) : bad();
      case 'tags':
        if (!id) return M === 'GET' ? C.tagsList(c) : bad();
        return M === 'DELETE' ? C.tagDelete(c, id) : bad();
      case 'media':
        if (id === 'cleanup') return M === 'POST' ? mediaCleanup(env, me, ctx, url) : bad();
        if (id === 'optimize') return M === 'POST' ? mediaOptimize(env, me, url, ctx) : bad();
        if (!id) {
          if (M === 'GET') return mediaList(env, url);
          if (M === 'POST') { if (await overLimit(env.RATE_LIMITER_UPLOAD, me.id, 'upload', 20)) return json({ error: 'rate' }, 429); return mediaUpload(env, req, url, me, ctx); }
          return bad();
        }
        return M === 'PUT' ? mediaUpdate(env, req, me, id, ctx) : M === 'DELETE' ? mediaDelete(env, me, id, ctx) : bad();
      case 'storage': return M === 'GET' ? storageSummary(env, url) : bad();
      case 'settings': return M === 'GET' ? C.settingsGet(c) : M === 'PUT' ? C.settingsSave(c) : bad();
      case 'redirects': return M === 'GET' ? C.redirectsList(c) : M === 'POST' ? C.redirectCreate(c) : M === 'DELETE' ? C.redirectDelete(c) : bad();
      case 'seo': return id === 'audit' && M === 'GET' ? C.seoAudit(c) : bad();
      case 'history':
        if (!id) return M === 'GET' ? H.historyGet(c) : M === 'PUT' ? H.historyIntroSave(c) : bad();
        if (id !== 'events') return bad();
        if (!sub) return M === 'POST' ? H.eventSave(c, null) : bad();
        return M === 'PUT' ? H.eventSave(c, sub) : M === 'DELETE' ? H.eventDelete(c, sub) : bad();
      case 'logs': return M === 'GET' ? C.logsList(c) : bad();
    }
    void sub;
  } catch (e) {
    console.error('admin', res, e);
    const msg = String((e as Error)?.message || '');
    if (/UNIQUE|constraint/i.test(msg)) return json({ error: 'conflict' }, 409);
    // Tabel/kolom hilang = migrasi D1 belum dijalankan di database ini. Pesan ini hanya terlihat oleh admin (rute sudah lolos Cloudflare Access).
    if (/no such (table|column)/i.test(msg)) return json({ error: 'server', detail: `Skema database belum lengkap (${msg.replace(/^.*?(no such (?:table|column):? ?[\w.]+).*$/is, '$1')}). Jalankan: npm run db:migrate:remote` }, 500);
    return json({ error: 'server', detail: `Terjadi kesalahan di server (${res}). Lihat log Worker (wrangler tail) untuk rinciannya.` }, 500);
  }
  return bad();
}

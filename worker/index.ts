// Ototechpedia — Worker utama: routing publik (SSR), API admin (Cloudflare Access), analytics, media, cron.
import type { Env } from './env';
import { secure } from './security';
import { json } from './util';
import { CONTACT_EMAIL } from '../shared/text';
import { authRoute, requireAdmin } from './auth';
import { admin } from './admin';
import { collect, analyticsCleanup } from './analytics';
import { serveMedia } from './media';
import { pages, previewPage } from './pages';
import { bumpContent } from './util';

export type { Env };
const ADMIN_BASE = '/ruang-editor';

const SECURITY_TXT = (origin: string) => `Contact: mailto:${CONTACT_EMAIL}\nContact: ${origin}/kontak/\nExpires: 2027-12-01T00:00:00.000Z\nPreferred-Languages: id, en\nCanonical: ${origin}/.well-known/security.txt\n`;
// Origin publik SELALU dari SITE_URL (autotechpedia.com), tidak pernah mengikuti host *.workers.dev.
const publicOrigin = (req: Request, env: Env) => {
  const u = new URL(req.url);
  if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return u.origin;
  try { return new URL(env.SITE_URL).origin; } catch { return u.origin; }
};

async function adminShell(req: Request, env: Env): Promise<Response> {
  // SPA admin disajikan dari aset statis (dist/ruang-editor/). Tidak ditautkan dari mana pun di halaman publik.
  const res = await env.ASSETS.fetch(new Request(new URL(ADMIN_BASE + '/', req.url).toString(), { method: 'GET', headers: { Accept: 'text/html' } }));
  const h = new Headers(res.headers);
  h.set('X-Robots-Tag', 'noindex, nofollow, noarchive'); h.set('Cache-Control', 'no-store');
  return new Response(res.body, { status: res.status, headers: h });
}

const handler = {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url), pathname = url.pathname;
    try {
      if (pathname === '/api/health') return json({ ok: true });
      if (pathname === '/api/setup/admin' || pathname.startsWith('/api/auth/')) return authRoute(); // login lama dipensiunkan → 410
      if (pathname === '/api/analytics/collect') return collect(req, env);
      if (pathname.startsWith('/api/admin/')) return admin(req, env, ctx, pathname.slice(11).split('/').filter(Boolean));
      if (pathname.startsWith('/api/')) return json({ error: 'not_found' }, 404);

      if (pathname === ADMIN_BASE || pathname === ADMIN_BASE + '/') {
        if (pathname === ADMIN_BASE) return new Response(null, { status: 301, headers: { Location: ADMIN_BASE + '/', 'Cache-Control': 'no-store' } });
        return adminShell(req, env);
      }
      if (pathname.startsWith(ADMIN_BASE + '/')) return env.ASSETS.fetch(req); // aset bawaan Vite (jika ada di bawah prefix)

      if (pathname.startsWith('/pratinjau/') && req.method === 'GET') {
        if (!(await requireAdmin(req, env))) return new Response('Not found', { status: 404 });
        return previewPage(env, req, pathname.slice(11).replace(/\/$/, ''));
      }
      if (pathname.startsWith('/media/') && (req.method === 'GET' || req.method === 'HEAD')) return serveMedia(req, env, ctx, pathname.slice(7));
      if (pathname === '/.well-known/security.txt') return new Response(SECURITY_TXT(publicOrigin(req, env)), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });

      if (/^\/(ototechpedia\.css|beacon\.js|hero-slider\.js|history-slider\.js|ads-init\.js)$/.test(pathname)) return env.ASSETS.fetch(req); // jaring pengaman bila run_worker_first tidak mengecualikannya
      const pg = await pages(req, env, ctx, pathname);
      if (pg) return pg;
    } catch (e) { console.error(e); return json({ error: 'server' }, 500); }
    return env.ASSETS.fetch(req);
  },
};

export default {
  // Cron */5: terbitkan artikel terjadwal. Cron harian: bersihkan data dedup dan retensi analytics.
  async scheduled(ev: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const job = async () => {
      const r = await env.DB.prepare("UPDATE articles SET status = 'published', updated_at = ? WHERE status = 'scheduled' AND published_at <= ?").bind(new Date().toISOString(), new Date().toISOString()).run();
      if (r.meta.changes) { await bumpContent(env); console.log('terbit terjadwal:', r.meta.changes); }
      if (ev.cron === '0 20 * * *') await analyticsCleanup(env);
    };
    ctx.waitUntil(job().catch(e => console.error('cron', e)));
  },
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url), host = url.hostname.toLowerCase();
    const local = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost');
    if (!local && (url.protocol === 'http:' || (req.headers.get('cf-visitor') || '').includes('"scheme":"http"'))) {
      url.protocol = 'https:';
      return await secure(new Response(null, { status: 308, headers: { Location: url.toString(), 'Cache-Control': 'no-store' } }), false, url.pathname);
    }
    return await secure(await handler.fetch(req, env, ctx), env.CSP_REPORT_ONLY === '1', url.pathname);
  },
};

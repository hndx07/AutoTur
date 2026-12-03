// Better Auth di Cloudflare Workers + D1. Satu admin: pendaftaran publik dimatikan; akun dibuat sekali lewat /api/setup/admin
// (dilindungi SETUP_TOKEN) dan trigger D1 `single_admin_guard` menolak baris `user` kedua.
// CATATAN VERSI: konfigurasi mengikuti Better Auth ~1.3 (adapter Kysely + kysely-d1). Pin versi, lalu uji di `wrangler dev`/preview.
import { betterAuth } from 'better-auth';
import { D1Dialect } from 'kysely-d1';
import type { Env } from './env';
import { json, clientIp, log, overLimit, timingSafeEqual } from './util';

export function createAuth(env: Env, opts: { allowSignUp?: boolean } = {}) {
  const secure = env.SITE_URL.startsWith('https://');
  return betterAuth({
    appName: 'Ototechpedia',
    database: { dialect: new D1Dialect({ database: env.DB }), type: 'sqlite' },
    baseURL: env.SITE_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.SITE_URL, ...(env.EXTRA_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)],
    emailAndPassword: { enabled: true, disableSignUp: !opts.allowSignUp, autoSignIn: false, minPasswordLength: 12, maxPasswordLength: 128 },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    advanced: {
      useSecureCookies: secure,
      defaultCookieAttributes: { httpOnly: true, secure, sameSite: 'strict', path: '/' },
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    },
    databaseHooks: { session: { create: { after: async (s: { userId: string }) => { await log(env, s.userId, 'login', 'auth', s.userId); } } } },
  });
}

export interface Admin { id: string; email: string; name: string }

/** Pemeriksaan session di SETIAP request admin (server-side). */
export async function requireAdmin(req: Request, env: Env): Promise<Admin | null> {
  try {
    const s = await createAuth(env).api.getSession({ headers: req.headers });
    return s?.user ? { id: s.user.id, email: s.user.email, name: s.user.name } : null;
  } catch (e) { console.error('session', e); return null; }
}

// Rute Better Auth yang diizinkan lewat Worker. Semua pendaftaran/pemulihan via email ditutup (tidak ada layanan email).
const AUTH_ALLOW = new Set(['sign-in/email', 'sign-out', 'get-session', 'change-password', 'list-sessions', 'revoke-session', 'revoke-sessions', 'revoke-other-sessions']);

export async function authRoute(req: Request, env: Env): Promise<Response> {
  const sub = new URL(req.url).pathname.replace(/^\/api\/auth\//, '').replace(/\/$/, '');
  if (!AUTH_ALLOW.has(sub)) return json({ error: 'not_found' }, 404); // sign-up, reset-password, OAuth, dll. tidak tersedia
  const ip = clientIp(req);
  if (sub === 'sign-in/email') {
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    if (await overLimit(env.RATE_LIMITER_LOGIN, ip, 'login', 5)) return json({ error: 'rate' }, 429, { 'Retry-After': '60' });
  }
  const res = await createAuth(env).handler(req);
  if (sub === 'sign-in/email' && res.status >= 400) await log(env, null, 'login', 'auth', null, 'failure', { status: res.status });
  if (sub === 'sign-out' && res.ok) {
    const s = await requireAdmin(req, env).catch(() => null);
    if (s) await log(env, s.id, 'logout', 'auth', s.id);
  }
  return res;
}

/** Provisioning satu kali. Aktif hanya bila SETUP_TOKEN diset DAN belum ada user. Hapus secret setelah selesai. */
export async function setupAdmin(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.SETUP_TOKEN || env.SETUP_TOKEN.length < 16) return json({ error: 'not_found' }, 404);
  if (await overLimit(env.RATE_LIMITER_LOGIN, clientIp(req), 'setup', 5)) return json({ error: 'rate' }, 429);
  if (!timingSafeEqual(req.headers.get('X-Setup-Token') || '', env.SETUP_TOKEN)) { await log(env, null, 'setup_admin', 'auth', null, 'failure'); return json({ error: 'forbidden' }, 403); }
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM "user"').first<{ n: number }>();
  if ((n?.n ?? 0) > 0) return json({ error: 'already_provisioned' }, 409);
  const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string; name?: string };
  const email = (b.email || '').trim().toLowerCase(), password = b.password || '', name = (b.name || 'Admin Ototechpedia').trim().slice(0, 80);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'email' }, 400);
  if (password.length < 12) return json({ error: 'password_short' }, 400);
  try {
    const r = await createAuth(env, { allowSignUp: true }).api.signUpEmail({ body: { email, password, name } });
    await log(env, r.user.id, 'setup_admin', 'auth', r.user.id);
    return json({ ok: true, hint: 'Admin dibuat. Hapus secret SETUP_TOKEN sekarang: wrangler secret delete SETUP_TOKEN' }, 201);
  } catch (e) { console.error('setup', e); return json({ error: 'setup_failed' }, 500); }
}

// Autentikasi admin = Cloudflare Access (sama seperti Rutusmaps). Worker TIDAK menyimpan password/sesi sendiri:
// setiap request admin diverifikasi dari JWT Access (tanda tangan JWKS, issuer, audience, masa berlaku, allowlist email).
// Gagal tertutup: konfigurasi kosong atau JWT tidak valid selalu berarti ditolak.
import type { Env } from './env';
import { verifyAccessRequest } from './access';
import { json, log } from './util';

export interface Admin { id: string; email: string; name: string; iat: number | null; exp: number | null }

/** Pemeriksaan identitas di SETIAP request admin (server-side). */
export async function requireAdmin(req: Request, env: Env): Promise<Admin | null> {
  const v = await verifyAccessRequest(req, env);
  if (!v) return null;
  const { claims, email } = v, subject = typeof claims.sub === 'string' && claims.sub ? claims.sub : email;
  return { id: `cf-access:${subject}`, email, name: email.split('@')[0], iat: typeof claims.iat === 'number' ? claims.iat : null, exp: typeof claims.exp === 'number' ? claims.exp : null };
}

/** Hanya token yang dikirim tetapi tidak valid yang dicatat (tanpa token = kunjungan biasa, bukan serangan). */
export async function logDeniedAccess(req: Request, env: Env): Promise<void> {
  if (req.headers.get('Cf-Access-Jwt-Assertion')) await log(env, null, 'access', 'auth', null, 'failure', { reason: 'identitas Access tidak valid' });
}

// Endpoint login lama (Better Auth) sudah dipensiunkan.
export const authRoute = (): Response => json({ error: 'auth_migrated', detail: 'Autentikasi admin sekarang dikelola Cloudflare Access.' }, 410);

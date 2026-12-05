// Header keamanan untuk SEMUA respons Worker. Kebijakan terpisah: halaman publik, panel admin, dan API.
const PUBLIC_CSP = [
  "default-src 'self'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data:",
  "connect-src 'self' https://cloudflareinsights.com",
  "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'", "object-src 'none'", 'upgrade-insecure-requests',
].join('; ');
// Panel admin (React memakai atribut style → 'unsafe-inline' pada style). Tanpa skrip pihak ketiga.
const ADMIN_CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:", "img-src 'self' data: blob:", "connect-src 'self'",
  "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'", "object-src 'none'", 'upgrade-insecure-requests',
].join('; ');
// Halaman beriklan: AdSense hanya mendukung strict CSP (nonce + strict-dynamic), bukan daftar domain. Dipakai HANYA pada halaman yang memuat slot iklan.
const adsCsp = (nonce: string) => [
  "default-src 'self'", `script-src 'nonce-${nonce}' 'unsafe-inline' 'unsafe-eval' 'strict-dynamic' https:`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https:", "frame-src https:", "connect-src 'self' https:",
  "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'", "object-src 'none'", 'upgrade-insecure-requests',
].join('; ');
const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const PERMISSIONS = ['accelerometer=()', 'autoplay=()', 'bluetooth=()', 'camera=()', 'display-capture=()', 'geolocation=()', 'gyroscope=()',
  'magnetometer=()', 'microphone=()', 'midi=()', 'payment=()', 'serial=()', 'usb=()', 'xr-spatial-tracking=()'].join(', ');

export const ADMIN_BASE = '/ruang-editor';
const isAdminPath = (p: string) => p === ADMIN_BASE || p.startsWith(ADMIN_BASE + '/') || /^\/pratinjau(\/|$)/.test(p);

export async function secure(r: Response, reportOnly: boolean, pathname = '/'): Promise<Response> {
  if (r.status === 101) return r;
  const h = new Headers(r.headers);
  // Halaman beriklan (penanda internal X-Ads dari layout): nonce baru per respons, disisipkan ke setiap <script> (kecuali JSON-LD).
  const ads = h.get('X-Ads') === '1'; h.delete('X-Ads');
  let nonce = '', bodyOut: BodyInit | null = r.body;
  if (ads && r.body) {
    nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    bodyOut = (await r.text()).replace(/<script(?![^>]*\bnonce=)([^>]*)>/g, (m, a) => /type=["']application\/ld\+json/i.test(a) ? m : `<script nonce="${nonce}"${a}>`);
    h.delete('Content-Length');
  }
  const isApi = /^\/api(\/|$)/i.test(pathname), isAdmin = isAdminPath(pathname);
  h.set(reportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy', isApi ? API_CSP : isAdmin ? ADMIN_CSP : nonce ? adsCsp(nonce) : PUBLIC_CSP);
  h.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'DENY');
  h.set('Referrer-Policy', isApi || isAdmin ? 'no-referrer' : 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', PERMISSIONS);
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('X-Permitted-Cross-Domain-Policies', 'none');
  h.set('Origin-Agent-Cluster', '?1');
  if (isApi || isAdmin) {
    h.set('Cross-Origin-Resource-Policy', 'same-origin');
    h.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    if (isAdmin || !h.has('Cache-Control')) h.set('Cache-Control', 'no-store');
  }
  return new Response(bodyOut, { status: r.status, statusText: r.statusText, headers: h });
}

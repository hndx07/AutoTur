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
const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const PERMISSIONS = ['accelerometer=()', 'autoplay=()', 'bluetooth=()', 'camera=()', 'display-capture=()', 'geolocation=()', 'gyroscope=()',
  'magnetometer=()', 'microphone=()', 'midi=()', 'payment=()', 'serial=()', 'usb=()', 'xr-spatial-tracking=()'].join(', ');

export const ADMIN_BASE = '/ruang-editor';
const isAdminPath = (p: string) => p === ADMIN_BASE || p.startsWith(ADMIN_BASE + '/') || /^\/pratinjau(\/|$)/.test(p);

export function secure(r: Response, reportOnly: boolean, pathname = '/'): Response {
  if (r.status === 101) return r;
  const h = new Headers(r.headers);
  const isApi = /^\/api(\/|$)/i.test(pathname), isAdmin = isAdminPath(pathname);
  h.set(reportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy', isApi ? API_CSP : isAdmin ? ADMIN_CSP : PUBLIC_CSP);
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
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

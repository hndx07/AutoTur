// Utilitas teks yang dipakai Worker (SSR) dan panel admin (pratinjau) agar hasilnya identik.
// Email kontak redaksi: satu sumber untuk semua halaman publik (footer, Kontak, Privasi, JSON-LD, security.txt).
export const CONTACT_EMAIL = 'info@autotechpedia.com';
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const RESERVED_SLUGS = new Set(['ruang-editor', 'api', 'media', 'cari', 'tag', 'feed', 'pratinjau', 'tentang', 'kontak', 'kebijakan-privasi', 'pedoman-redaksi', 'sanggahan', 'assets', 'sitemap', 'robots', 'beacon', 'admin', 'login']);

export function slugify(s: string, max = 90): string {
  const out = s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' dan ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return out.slice(0, max).replace(/-+$/g, '');
}

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const stripMd = (s: string) => s.replace(/```[\s\S]*?```/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[#>*_`|~-]+/g, ' ').replace(/\s+/g, ' ').trim();

export const readingMinutes = (md: string) => Math.max(1, Math.round(stripMd(md).split(' ').filter(Boolean).length / 200));

export function excerptOf(md: string, n = 160): string {
  const t = stripMd(md);
  if (t.length <= n) return t;
  return t.slice(0, n).replace(/\s+\S*$/, '') + '…';
}

// Tanggal tampilan: selalu Asia/Jakarta.
const TZ = 'Asia/Jakarta';
export const fmtDate = (iso: string | null | undefined, withTime = false) => {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(+d)) return '';
  return new Intl.DateTimeFormat('id-ID', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) }).format(d) + (withTime ? ' WIB' : '');
};
export const fmtDateShort = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(+d)) return '';
  return new Intl.DateTimeFormat('id-ID', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }).format(d);
};
// Hari kalender WIB (YYYY-MM-DD) untuk agregat analytics.
export const wibDay = (t: number | Date = Date.now()) => new Date(+t + 7 * 3600e3).toISOString().slice(0, 10);
// "datetime-local" (waktu dinding WIB) ↔ ISO UTC.
export const wibLocalToIso = (local: string) => { const d = new Date(local + ':00+07:00'); return isNaN(+d) ? null : d.toISOString(); };
export const isoToWibLocal = (iso: string | null | undefined) => (iso ? new Date(+new Date(iso) + 7 * 3600e3).toISOString().slice(0, 16) : '');

/** Waktu relatif ("8 jam lalu"); lebih dari 7 hari memakai tanggal singkat. */
export function timeAgo(iso: string | null | undefined, nowMs = Date.now()): string {
  if (!iso) return '';
  const t = +new Date(iso); if (isNaN(t)) return '';
  const s = Math.max(0, Math.round((nowMs - t) / 1000));
  if (s < 60) return 'baru saja';
  if (s < 3600) return `${Math.floor(s / 60)} menit lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} hari lalu`;
  return fmtDateShort(iso);
}

// Kerangka HTML halaman publik (SSR): head SEO lengkap, header, footer. Tanpa tautan login admin.
import type { Env } from './env';
import type { Category, Settings } from '../shared/types';
import { CONTACT_EMAIL, esc, fmtDateShort, timeAgo } from '../shared/text';
import type { Card } from './queries';
import { ASSET_V } from './assetVersion';
export { ASSET_V };

export interface Page {
  title: string; desc: string; path: string; body: string; ogImage?: string | null; ogType?: 'website' | 'article'; ld?: unknown[]; noindex?: boolean; status?: number;
  canonical?: string; prev?: string; next?: string; published?: string | null; modified?: string | null; section?: string; active?: string; cache?: boolean;
}
export interface Ctx { env: Env; origin: string; settings: Settings; cats: Category[] }

// Ikon logo: WebP kecil (156×132, ±12 KB) untuk header & placeholder; versi 379×320 hanya untuk slide brand. (Dulu PNG 112 KB di setiap halaman.)
export const MARK = `<img class="mark" src="/logo-mark-sm.webp?v=${ASSET_V}" alt="" width="156" height="132" decoding="async">`;
export const ld = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
/** Warna wordmark (sama dengan gradien footer). Dipakai untuk menghitung warna per huruf di slide brand. */
const WM_STOPS: [number, number[]][] = [[0, [30, 107, 255]], [.3, [11, 63, 208]], [.56, [43, 78, 224]], [.61, [255, 138, 0]], [1, [255, 176, 74]]];
export const wmColor = (t: number): string => {
  for (let i = 1; i < WM_STOPS.length; i++) {
    const [t1, c1] = WM_STOPS[i], [t0, c0] = WM_STOPS[i - 1];
    if (t <= t1) { const k = (t - t0) / (t1 - t0 || 1); return '#' + c0.map((v, j) => Math.round(v + (c1[j] - v) * k).toString(16).padStart(2, '0')).join(''); }
  }
  return '#FFB04A';
};
/** Logo header: ikon (logo-mark-sm.webp, tanpa tulisan) + nama situs sebagai teks bergradien yang sama dengan footer. Nama dari Pengaturan admin (site_name). */
export const logoHtml = (name: string) => `<a class="logo" href="/" aria-label="${esc(name)} — beranda"><img class="logo-mk" src="/logo-mark-sm.webp?v=${ASSET_V}" alt="" width="156" height="132" decoding="async"><span class="logo-t">${esc(name)}</span></a>`;
// Kredit pengembang di footer (sama dengan Rutusmaps): pil dengan ikon kode + handle.
const CREDIT = '<a class="credit" href="https://rutusdev.com" target="_blank" rel="noopener" aria-label="Developed by @hndx07 (rutusdev.com)"><span class="credit-dim">Developed by</span><svg class="credit-ico" viewBox="0 0 24 24" aria-hidden="true"><polyline points="8 6 2 12 8 18"/><polyline points="16 6 22 12 16 18"/><line x1="14" y1="4" x2="10" y2="20"/></svg><span class="credit-handle">@hndx07</span></a>';
/** Iklan AdSense aktif hanya bila saklar menyala dan ID penerbit valid. */
export const adsOn = (s: Settings) => s.ads_enabled === '1' && /^ca-pub-\d{10,20}$/.test(s.ads_client || '');
/** Slot iklan responsif. Kosong bila iklan nonaktif / ID unit belum diisi. Wadah ber-min-height (CSS .ad) agar tidak menggeser tata letak (CLS). */
export function adSlot(s: Settings, key: 'ads_slot_home' | 'ads_slot_article', cls = ''): string {
  const slot = s[key] || '';
  if (!adsOn(s) || !/^\d{6,20}$/.test(slot)) return '';
  return `<aside class="ad${cls ? ' ' + cls : ''}" aria-label="Iklan"><span class="ad-l">Iklan</span><ins class="adsbygoogle" data-ad-client="${esc(s.ads_client)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins></aside>`;
}
const isHex32 = (s?: string) => !!s && /^[a-f0-9]{32}$/i.test(s);

// Gambar responsif dari R2 (Worker memilih AVIF/WebP lewat Cloudflare Images saat ?w=… diminta).
export function img(key: string | null, alt: string, o: { w?: number | null; h?: number | null; sizes: string; eager?: boolean; cls?: string }): string {
  if (!key) return '';
  const k = esc(key), dim = o.w && o.h ? ` width="${o.w}" height="${o.h}"` : '', c = o.cls ? ` class="${o.cls}"` : '';
  const load = o.eager ? ' fetchpriority="high" decoding="async"' : ' loading="lazy" decoding="async"';
  if (/\.gif$/.test(key)) return `<img${c} src="/media/${k}" alt="${esc(alt)}"${dim}${load}>`;
  return `<img${c} src="/media/${k}?w=960" srcset="${[320, 640, 960, 1280].map(w => `/media/${k}?w=${w} ${w}w`).join(', ')}" sizes="${o.sizes}" alt="${esc(alt)}"${dim}${load}>`;
}

// Ikon kategori (garis, 24×24). Kunci = slug kategori; slug lain memakai ikon umum.
const CAT_ICON: Record<string, string> = {
  berita: '<path d="M4 4h13a1 1 0 0 1 1 1v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z"/><path d="M18 8h2a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2"/><path d="M8 8h6M8 12h6M8 16h4"/>',
  tutorial: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  mobil: '<path d="M5 17H3v-5l2-5a2 2 0 0 1 2-1.4h10a2 2 0 0 1 2 1.4l2 5v5h-2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M3 12h18M9.5 17h5"/>',
  motor: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M8 16.5h5l3-6h-4l-2-3H7M15 7h3l2 4"/>',
  bus: '<rect x="3" y="4" width="18" height="14" rx="2.5"/><path d="M3 11h18M3 15h18M8 4v7M16 4v7"/><circle cx="7.5" cy="18" r="1.8"/><circle cx="16.5" cy="18" r="1.8"/><path d="M6 20.5v-1M18 20.5v-1"/>',
  truk: '<path d="M2 6h11v11H2z"/><path d="M13 9h4.5l3.5 4v4h-8z"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="16.5" cy="17.5" r="2"/><path d="M15.5 12v-1.5"/>',
  teknologi: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  review: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  harga: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><path d="M7 7h.01"/>',
  aksesori: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M3.5 10.5l6 1M20.5 10.5l-6 1M12 14.5V21"/>',
  panduan: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6"/>',
  sejarah: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
const catIcon = (slug: string) => `<span class="ci" aria-hidden="true"><svg viewBox="0 0 24 24">${CAT_ICON[slug] || '<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>'}</svg></span>`;
// Ilustrasi kategori (gambar vektor buatan sendiri, bukan paket ikon). Warna blob/lubang mengikuti variabel CSS --bc pada kartu.
const CAT_ART: Record<string, string> = {
  'berita': `<rect x="30" y="27" width="50" height="46" rx="4" fill="#fff" stroke="#011640" stroke-width="3"/><path d="M80 37h8a4 4 0 0 1 4 4v24a7 7 0 0 1-7 7H80" fill="#CFE3FF" stroke="#011640" stroke-width="3" stroke-linejoin="round"/><rect x="36" y="33" width="38" height="11" rx="2" fill="#FF8A00"/><path d="M36 51h38M36 58h38M36 65h24" stroke="#011640" stroke-width="3" stroke-linecap="round"/>`,
  'tutorial': `<g transform="rotate(40 60 50)"><rect x="56" y="34" width="8" height="42" rx="4" fill="#011640"/><circle cx="60" cy="34" r="12" fill="#011640"/><rect x="55" y="18" width="10" height="15" class="bf"/></g><g transform="rotate(-40 60 50)"><rect x="55.5" y="50" width="9" height="26" rx="4" fill="#FF8A00"/><rect x="58.5" y="26" width="3" height="26" fill="#8FA3C4"/><path d="M58.5 26h3l-1.5-4z" fill="#8FA3C4"/></g>`,
  'mobil': `<ellipse cx="61" cy="79" rx="40" ry="3.5" fill="#011640" opacity=".12"/><path d="M18 68V59q0-7 8-8l12-2 11-12q3-3 8-3h18q5 0 8 3l10 12 5 2q6 1 6 8v9z" fill="#0B2A66"/><path d="M45 48l8-9h11v9zM69 48v-9h7l8 9z" fill="#CFE3FF"/><path d="M18 60h86v3H18z" fill="#FF8A00"/><circle cx="101" cy="55" r="2.8" fill="#FFD27A"/><circle cx="34" cy="68" r="9.5" fill="#011640"/><circle cx="34" cy="68" r="4" fill="#D8E2F5"/><circle cx="88" cy="68" r="9.5" fill="#011640"/><circle cx="88" cy="68" r="4" fill="#D8E2F5"/>`,
  'motor': `<ellipse cx="61" cy="79" rx="40" ry="3.5" fill="#011640" opacity=".12"/><circle cx="34" cy="66" r="12" fill="none" stroke="#011640" stroke-width="4.5"/><circle cx="88" cy="66" r="12" fill="none" stroke="#011640" stroke-width="4.5"/><circle cx="34" cy="66" r="3" fill="#011640"/><circle cx="88" cy="66" r="3" fill="#011640"/><path d="M34 66l16-17h20l18 17M82 44l6 22" fill="none" stroke="#011640" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 49q4-10 17-8l5 8z" fill="#FF8A00"/><path d="M36 47h15v5H34z" fill="#011640"/><rect x="54" y="54" width="15" height="10" rx="2" fill="#0B2A66"/><path d="M78 43l5-9h8" fill="none" stroke="#011640" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="93" cy="38" r="3.5" fill="#FFD27A"/>`,
  'bus': `<ellipse cx="61" cy="79" rx="42" ry="3.5" fill="#011640" opacity=".12"/><rect x="16" y="29" width="90" height="42" rx="8" fill="#0B2A66"/><rect x="22" y="35" width="14" height="15" rx="2" fill="#CFE3FF"/><rect x="40" y="35" width="14" height="15" rx="2" fill="#CFE3FF"/><rect x="58" y="35" width="14" height="15" rx="2" fill="#CFE3FF"/><rect x="76" y="35" width="14" height="15" rx="2" fill="#CFE3FF"/><path d="M94 35h6a3 3 0 0 1 3 3v12H94z" fill="#CFE3FF"/><path d="M16 56h90v5H16z" fill="#FF8A00"/><circle cx="103" cy="65" r="2.6" fill="#FFD27A"/><circle cx="35" cy="71" r="9.5" fill="#011640"/><circle cx="35" cy="71" r="4" fill="#D8E2F5"/><circle cx="85" cy="71" r="9.5" fill="#011640"/><circle cx="85" cy="71" r="4" fill="#D8E2F5"/>`,
  'truk': `<ellipse cx="61" cy="79" rx="42" ry="3.5" fill="#011640" opacity=".12"/><rect x="14" y="30" width="55" height="38" rx="4" fill="#fff" stroke="#011640" stroke-width="3"/><path d="M22 40h39M22 48h39M22 56h26" stroke="#8FA3C4" stroke-width="3" stroke-linecap="round"/><path d="M72 40h18q4 0 6 3l10 13q2 3 2 6v6H72z" fill="#0B2A66"/><path d="M78 44h12l8 11H78z" fill="#CFE3FF"/><path d="M72 62h36v4H72z" fill="#FF8A00"/><circle cx="106" cy="61" r="2.4" fill="#FFD27A"/><circle cx="32" cy="70" r="9.5" fill="#011640"/><circle cx="32" cy="70" r="4" fill="#D8E2F5"/><circle cx="54" cy="70" r="9.5" fill="#011640"/><circle cx="54" cy="70" r="4" fill="#D8E2F5"/><circle cx="92" cy="70" r="9.5" fill="#011640"/><circle cx="92" cy="70" r="4" fill="#D8E2F5"/>`,
  'teknologi': `<path d="M48 21v7M60 21v7M72 21v7M48 68v7M60 68v7M72 68v7M33 38h7M33 48h7M33 58h7M80 38h7M80 48h7M80 58h7" stroke="#011640" stroke-width="3.5" stroke-linecap="round"/><rect x="40" y="28" width="40" height="40" rx="6" fill="#0B2A66"/><rect x="48" y="36" width="24" height="24" rx="3" fill="#FF8A00"/><rect x="55" y="43" width="10" height="10" rx="2" fill="#FFD27A"/><circle cx="48" cy="20" r="2.2" fill="#FF8A00"/><circle cx="87" cy="38" r="2.2" fill="#FF8A00"/><circle cx="33" cy="58" r="2.2" fill="#FF8A00"/>`,
  'review': `<polygon points="26.0,25.0 28.4,30.8 34.6,31.2 29.8,35.2 31.3,41.3 26.0,38.0 20.7,41.3 22.2,35.2 17.4,31.2 23.6,30.8" fill="#FFB04A" stroke="#011640" stroke-width="2" stroke-linejoin="round"/><polygon points="95.0,25.0 97.4,30.8 103.6,31.2 98.8,35.2 100.3,41.3 95.0,38.0 89.7,41.3 91.2,35.2 86.4,31.2 92.6,30.8" fill="#FFB04A" stroke="#011640" stroke-width="2" stroke-linejoin="round"/><polygon points="60.0,22.0 67.1,39.3 85.7,40.7 71.4,52.7 75.9,70.8 60.0,61.0 44.1,70.8 48.6,52.7 34.3,40.7 52.9,39.3" fill="#FF8A00" stroke="#011640" stroke-width="3" stroke-linejoin="round"/><path d="M52 50l6 6 11-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  'harga': `<path d="M26 48 48 27h38a5 5 0 0 1 5 5v32a5 5 0 0 1-5 5H48z" fill="#FF8A00" stroke="#011640" stroke-width="3" stroke-linejoin="round"/><circle cx="46" cy="48" r="4.5" class="bf" stroke="#011640" stroke-width="2.5"/><path d="M44 45q-8-10-12-20" fill="none" stroke="#011640" stroke-width="2.5" stroke-linecap="round"/><text x="69" y="55" text-anchor="middle" font-family="Archivo,Inter,sans-serif" font-size="19" font-weight="800" fill="#fff">Rp</text><circle cx="96" cy="72" r="8" fill="#FFD27A" stroke="#011640" stroke-width="2.5"/><circle cx="96" cy="72" r="3.5" fill="none" stroke="#011640" stroke-width="2"/>`,
  'aksesori': `<circle cx="60" cy="48" r="26" fill="none" stroke="#011640" stroke-width="7"/><path d="M34 50h18M68 50h18M60 58v16" stroke="#011640" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="50" r="9" fill="#FF8A00" stroke="#011640" stroke-width="3"/><path d="M60 19v7" stroke="#FF8A00" stroke-width="6" stroke-linecap="round"/>`,
  'panduan': `<path d="M60 34Q44 27 26 31v42q18-4 34 2z" fill="#fff" stroke="#011640" stroke-width="3" stroke-linejoin="round"/><path d="M60 34q16-7 34-3v42q-18-4-34 2z" fill="#FFF1DC" stroke="#011640" stroke-width="3" stroke-linejoin="round"/><path d="M33 42q10-2 20 1M33 50q10-2 20 1M33 58q10-2 20 1" fill="none" stroke="#8FA3C4" stroke-width="2.5" stroke-linecap="round"/><path d="M69 42q10-2 18-1M69 50q10-2 18-1" fill="none" stroke="#8FA3C4" stroke-width="2.5" stroke-linecap="round"/><path d="M76 30v24l5-5 5 5V30z" fill="#FF8A00"/>`,
  'sejarah': `<ellipse cx="58" cy="79" rx="38" ry="3.5" fill="#011640" opacity=".12"/><rect x="45" y="30" width="38" height="5" rx="2" fill="#011640"/><rect x="49" y="35" width="30" height="20" fill="#0B2A66"/><rect x="53" y="38" width="22" height="13" fill="#fff"/><path d="M24 62V53h28v2h46v7z" fill="#FF8A00"/><circle cx="22" cy="54" r="3.5" fill="#FFD27A"/><circle cx="38" cy="68" r="11" fill="#fff" stroke="#011640" stroke-width="4"/><circle cx="84" cy="68" r="11" fill="#fff" stroke="#011640" stroke-width="4"/><path d="M38 59v18M29 68h18M84 59v18M75 68h18" stroke="#011640" stroke-width="2"/><circle cx="94" cy="28" r="11" fill="#fff" stroke="#011640" stroke-width="3"/><path d="M94 28v-7M94 28l5 3" stroke="#011640" stroke-width="2.5" stroke-linecap="round"/>`,
  _: `<circle cx="60" cy="48" r="21" fill="none" stroke="#011640" stroke-width="9" stroke-dasharray="6.4 4"/><circle cx="60" cy="48" r="16" fill="#0B2A66"/><circle cx="60" cy="48" r="7" class="bf"/><circle cx="60" cy="48" r="3" fill="#FF8A00"/>`,
};
const CAT_SUB: Record<string, string> = {
  berita: 'Kabar Industri Terkini', tutorial: 'Langkah demi Langkah', mobil: 'Kupas Dunia Roda Empat', motor: 'Kupas Dunia Roda Dua', bus: 'Angkutan Penumpang', truk: 'Tulang Punggung Logistik', teknologi: 'Inovasi di Balik Kemudi',
  review: 'Ulasan Jujur & Mendalam', harga: 'Cek Harga Terbaru', aksesori: 'Pilih Upgrade yang Tepat', panduan: 'Perawatan & Dasar', sejarah: 'Jejak Perjalanan Otomotif',
};
/** Bagian "Sajian Kami" (beranda): kartu kategori berilustrasi dalam carousel geser; tombol panah ditambahkan oleh /history-slider.js. */
export function sajianKami(cats: { slug: string; name: string; description?: string }[]): string {
  if (!cats.length) return '';
  const sub = (c: { slug: string; description?: string }) => esc(CAT_SUB[c.slug] || (c.description ? c.description.slice(0, 40).replace(/\s+\S*$/, '') : 'Jelajahi Artikel'));
  return `<section class="sj" aria-labelledby="sj-h"><div class="wrap"><h2 class="sj-h" id="sj-h">Sajian Kami</h2><div class="sj-wrap" aria-roledescription="carousel" aria-label="Kategori"><div class="sj-track" tabindex="0">${cats.map(c =>
    `<a class="sj-card" href="/${esc(c.slug)}/"><span class="sj-art" aria-hidden="true"><svg viewBox="0 0 120 100" focusable="false"><circle class="blob" cx="60" cy="48" r="38"/>${CAT_ART[c.slug] || CAT_ART._}</svg></span><b class="sj-t">${esc(c.name)}</b><span class="sj-s">${sub(c)}</span></a>`).join('')}</div></div></div></section>`;
}

/** Chip kategori bertema: ikon oranye + nama. */
export const catChips = (cats: { slug: string; name: string }[], label = 'Pilihan kategori') =>
  `<nav class="chips" aria-label="${label}">${cats.map(x => `<a href="/${esc(x.slug)}/">${catIcon(x.slug)}<span>${esc(x.name)}</span></a>`).join('')}</nav>`;


/** Slide pembuka beranda (brand): logo berputar masuk → wordmark → judul → deretan ikon kategori. Murni CSS (tanpa JS), jadi tetap tampil walau skrip gagal. */
export function brandSlide(name: string, tagline: string, cats: { slug: string; name: string }[], total: number): string {
  const m = /^(.+?)(pedia)$/i.exec(name), w1 = m ? m[1] : name, w2 = m ? m[2] : '';
  let k = 0;
  const nL = [...name].length;
  const letters = (t: string, cls: string) => [...t].map(ch => { const i = k++; return `<span class="${cls}" style="--i:${i}">${esc(ch)}</span>`; }).join('');
  return `<article class="hs-slide hs-brand" role="group" aria-roledescription="slide" aria-label="1 dari ${total}" data-title="${esc(name)}"><div class="hs-media hs-bg" aria-hidden="true"></div>
<div class="hs-brand-in"><div class="bd-art" aria-hidden="true"><i class="bd-ring bd-r1"></i><i class="bd-ring bd-r2"></i><img class="bd-mark" src="/logo-mark.webp?v=${ASSET_V}" alt="" width="379" height="320" fetchpriority="high" decoding="async"></div>
<p class="bd-word" aria-hidden="true"><span class="bd-w1">${letters(w1, 'bd-l')}</span>${w2 ? `<span class="bd-w2">${letters(w2, 'bd-l')}</span>` : ''}</p>
<p class="bd-h">Lebih Paham Kendaraan.<br><em>Lebih Cerdas Berkendara.</em></p>
<p class="bd-p">${esc(tagline || 'Berita, tutorial, teknologi, dan panduan otomotif untuk perjalanan Anda.')}</p>
<a class="btn bd-cta" href="#terbaru">Jelajahi Artikel<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a>
</div></article>`;
}

/** Satu slide hero (beranda). Gambar penuh dengan keterangan di atas scrim gelap. */
export function heroSlide(a: Card, i: number, total: number): string {
  const href = `/${esc(a.category_slug)}/${esc(a.slug)}/`;
  const media = a.cover_key ? img(a.cover_key, a.cover_alt || a.title, { w: a.cover_w, h: a.cover_h, sizes: '100vw' }) : `<span class="ph" aria-hidden="true">${MARK}</span>`;
  return `<article class="hs-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} dari ${total}"><a class="hs-media" href="${href}" tabindex="-1" aria-hidden="true">${media}</a>
<div class="hs-cap"><div class="wrap"><span class="tag-cat">${esc(a.category_name)}</span><h2 class="hs-title"><a href="${href}">${esc(a.title)}</a></h2><p class="hs-ex">${esc(a.excerpt)}</p>
<p class="meta"><time datetime="${esc(a.published_at)}">${fmtDateShort(a.published_at)}</time><span>${a.minutes} mnt baca</span></p></div></div></article>`;
}

export function card(a: Card, o: { big?: boolean; eager?: boolean } = {}): string {
  const href = `/${esc(a.category_slug)}/${esc(a.slug)}/`;
  const media = a.cover_key ? img(a.cover_key, a.cover_alt || a.title, { w: a.cover_w, h: a.cover_h, sizes: o.big ? '(min-width:900px) 720px, 100vw' : '(min-width:900px) 360px, (min-width:600px) 50vw, 100vw', eager: o.eager })
    : `<span class="ph" aria-hidden="true">${MARK}</span>`;
  return `<article class="card${o.big ? ' card-big' : ''}"><a class="card-media" href="${href}" tabindex="-1" aria-hidden="true">${media}</a><span class="tag-cat">${esc(a.category_name)}</span>
<div class="card-body"><h${o.big ? 2 : 3} class="card-title"><a href="${href}">${esc(a.title)}</a></h${o.big ? 2 : 3}>${o.big ? `<p class="card-ex">${esc(a.excerpt)}</p>` : ''}
<p class="meta"><time datetime="${esc(a.published_at)}">${fmtDateShort(a.published_at)}</time><span>${a.minutes} mnt baca</span></p></div></article>`;
}

const CLOCK = '<svg class="clk" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
/** Bagian "Berita Terbaru": daftar ringkas (thumbnail kecil) di kiri + artikel utama besar di kanan. Mobile: artikel utama dulu, lalu daftar. */
export function latestNews(feature: Card, list: Card[], opt: { title: string; more?: string }): string {
  const href = (a: Card) => `/${esc(a.category_slug)}/${esc(a.slug)}/`;
  const thumb = (a: Card) => a.cover_key ? img(a.cover_key, a.cover_alt || a.title, { w: a.cover_w, h: a.cover_h, sizes: '(min-width:900px) 128px, 96px' }) : `<span class="ph" aria-hidden="true">${MARK}</span>`;
  const item = (a: Card, i: number) => `<li class="ln-i"><a class="ln-th" href="${href(a)}" tabindex="-1" aria-hidden="true">${thumb(a)}</a><div class="ln-tx"><h3 class="ln-t"><a href="${href(a)}">${esc(a.title)}</a></h3>${i === 0 ? `<p class="ln-ago"><time datetime="${esc(a.published_at)}">${esc(timeAgo(a.published_at))}</time></p>` : ''}<p class="ln-rd">${CLOCK}<span>${a.minutes} mnt baca</span></p></div></li>`;
  const media = feature.cover_key ? img(feature.cover_key, feature.cover_alt || feature.title, { w: feature.cover_w, h: feature.cover_h, sizes: '(min-width:900px) 560px, 100vw' }) : `<span class="ph" aria-hidden="true">${MARK}</span>`;
  const author = feature.author_name;
  return `<section class="wrap sect ln" id="terbaru" aria-labelledby="terbaru-h"><div class="ln-grid">
<article class="ln-feat"><a class="ln-fm" href="${href(feature)}" tabindex="-1" aria-hidden="true">${media}</a>
<a class="ln-cat" href="/${esc(feature.category_slug)}/">${esc(feature.category_name)}</a><h2 class="ln-ft"><a href="${href(feature)}">${esc(feature.title)}</a></h2>${feature.excerpt ? `<p class="ln-fx">${esc(feature.excerpt)}</p>` : ''}
${author ? `<p class="ln-by">Oleh ${esc(author)}</p>` : ''}<p class="ln-rd">${CLOCK}<span>${feature.minutes} mnt baca</span></p></article>
<div class="ln-list"><h2 class="ln-h" id="terbaru-h">${esc(opt.title)}</h2><ul>${list.map(item).join('')}</ul>${opt.more ? `<a class="more-l" href="${esc(opt.more)}">Lihat semua berita</a>` : ''}</div></div></section>`;
}

export function pager(base: string, page: number, total: number, per: number): string {
  const pages = Math.max(1, Math.ceil(total / per)); if (pages <= 1) return '';
  const href = (p: number) => (p <= 1 ? base : `${base}${base.includes('?') ? '&' : '?'}page=${p}`);
  const nums: number[] = []; for (let p = 1; p <= pages; p++) if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p);
  let last = 0, out = '';
  for (const p of nums) { if (p - last > 1) out += '<span class="gap" aria-hidden="true">…</span>'; out += p === page ? `<span class="cur" aria-current="page">${p}</span>` : `<a href="${esc(href(p))}">${p}</a>`; last = p; }
  return `<nav class="pager" aria-label="Halaman">${page > 1 ? `<a rel="prev" href="${esc(href(page - 1))}">Sebelumnya</a>` : ''}${out}${page < pages ? `<a rel="next" href="${esc(href(page + 1))}">Berikutnya</a>` : ''}</nav>`;
}

const SOCIAL: [string, string][] = [['social_instagram', 'Instagram'], ['social_facebook', 'Facebook'], ['social_youtube', 'YouTube'], ['social_tiktok', 'TikTok'], ['social_x', 'X']];
export const socialLinks = (s: Settings) => SOCIAL.filter(([k]) => /^https:\/\//.test(s[k] || '')).map(([k, l]) => ({ url: s[k], label: l }));

// Ikon sosial footer (hanya YouTube, TikTok, Instagram): lingkaran gelap + glyph putih buatan sendiri.
const SOC_ICON: Record<string, string> = {
  social_youtube: `<path fill-rule="evenodd" d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3z"/>`,
  social_tiktok: `<path d="M16.5 3h-2.9v12.1a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.6a5.5 5.5 0 1 0 4.7 5.4V9.2a6.6 6.6 0 0 0 3.8 1.2V7.5A3.8 3.8 0 0 1 16.5 3z"/>`,
  social_instagram: `<rect x="4.5" y="4.5" width="15" height="15" rx="4.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16.8" cy="7.2" r="1.2"/>`,
};
const FOOT_SOCIAL = ['social_instagram', 'social_tiktok', 'social_youtube'];
/** Wordmark raksasa di dasar footer: teks ditarik pas selebar kolom (textLength), garis dasar sedikit "tenggelam" di tepi bawah, dan memudar ke bawah. */
const wordmark = (name: string) => `<a class="wm" href="/" aria-label="${esc(name)} — beranda"><svg class="wm-svg" viewBox="0 0 1000 142" role="img" aria-label="${esc(name)}" preserveAspectRatio="xMinYMax meet"><defs><linearGradient id="wmg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#1E6BFF"/><stop offset=".3" stop-color="#0B3FD0"/><stop offset=".56" stop-color="#2B4EE0"/><stop offset=".61" stop-color="#FF8A00"/><stop offset="1" stop-color="#FFB04A"/></linearGradient><linearGradient id="wmf" x1="0" x2="0" y1="0" y2="1"><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient><mask id="wmm"><rect width="1000" height="142" fill="url(#wmf)"/></mask></defs><text x="0" y="112" textLength="1000" lengthAdjust="spacingAndGlyphs" font-family="Archivo,system-ui,sans-serif" font-size="148" font-weight="900" fill="url(#wmg)" mask="url(#wmm)">${esc(name)}</text></svg></a>`;

export function layout(c: Ctx, p: Page): Response {
  const { origin, settings: s } = c, name = s.site_name || 'Ototechpedia';
  const canonical = p.canonical || origin + p.path, ogImg = p.ogImage ? `${origin}/media/${esc(p.ogImage)}` : `${origin}/og-default.png`;
  const robots = p.noindex || p.status === 404 ? 'noindex,follow' : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1';
  const primary = c.cats.slice(0, 6), more = c.cats.slice(6);
  const nav = primary.map(x => `<a href="/${esc(x.slug)}/"${p.active === x.slug ? ' aria-current="page"' : ''}>${esc(x.name)}</a>`).join('')
    + (more.length ? `<details class="more"><summary>Lainnya</summary><div>${more.map(x => `<a href="/${esc(x.slug)}/">${esc(x.name)}</a>`).join('')}</div></details>` : '');
  const fsoc = FOOT_SOCIAL.filter(k => /^https:\/\//.test(s[k] || '')).map(k => `<li><a href="${esc(s[k])}" rel="noopener nofollow me" target="_blank" aria-label="${esc(SOCIAL.find(x => x[0] === k)![1])}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${SOC_ICON[k]}</svg></a></li>`).join('');
  const live = adsOn(s) && !p.noindex && !(p.status && p.status >= 400);
  const hasSlots = live && p.body.includes('class="adsbygoogle"');
  // Halaman Kebijakan Privasi memuat CMP (tanpa skrip iklan) supaya pengunjung dapat membuka/menarik persetujuan dari halaman yang menjelaskannya.
  const hasAds = hasSlots || (live && p.path === '/kebijakan-privasi/');
  const fcId = adsOn(s) ? s.ads_client.replace('ca-', '') : '';
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)}</title><meta name="description" content="${esc(p.desc)}"><link rel="canonical" href="${esc(canonical)}">${p.prev ? `<link rel="prev" href="${esc(origin + p.prev)}">` : ''}${p.next ? `<link rel="next" href="${esc(origin + p.next)}">` : ''}
<meta name="robots" content="${robots}"><meta name="theme-color" content="#FF8A00">
<meta property="og:site_name" content="${esc(name)}"><meta property="og:locale" content="id_ID"><meta property="og:type" content="${p.ogType || 'website'}"><meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:image" content="${ogImg}">${p.ogImage ? '' : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}
${p.ogType === 'article' ? `${p.published ? `<meta property="article:published_time" content="${esc(p.published)}">` : ''}${p.modified ? `<meta property="article:modified_time" content="${esc(p.modified)}">` : ''}${p.section ? `<meta property="article:section" content="${esc(p.section)}">` : ''}` : ''}
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(p.title)}"><meta name="twitter:description" content="${esc(p.desc)}"><meta name="twitter:image" content="${ogImg}">
<link rel="alternate" type="application/rss+xml" title="${esc(name)}" href="/feed.xml">
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..125,500..900&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/ototechpedia.css?v=${ASSET_V}">${adsOn(s) ? `<meta name="google-adsense-account" content="${esc(s.ads_client)}">` : ''}${hasAds ? `<script async src="https://fundingchoicesmessages.google.com/i/${esc(fcId)}?ps=${esc(fcId)}"></script>` : ''}${hasSlots ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(s.ads_client)}" crossorigin="anonymous"></script>` : ''}${(p.ld || []).map(ld).join('')}</head><body>
<a class="skip" href="#isi">Langsung ke konten</a>
<header class="top"><div class="wrap bar">${logoHtml(name)}
<input type="checkbox" id="mn" class="mn-t" aria-label="Buka menu"><label for="mn" class="mn-b" aria-hidden="true"><i></i></label>
<div class="mn-p"><nav class="cats" aria-label="Kategori">${nav}</nav>
<form class="srch" role="search" action="/cari/" method="get"><label class="sr" for="q">Cari artikel</label><input id="q" name="q" type="search" placeholder="Cari artikel…" maxlength="80" autocomplete="off"><button type="submit" aria-label="Cari"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></form></div></div></header>
<main id="isi">${p.body}</main>
<footer class="foot"><div class="wrap"><div class="foot-grid">
<div class="fg fg-cod"><p class="fg-cap">${esc(s.tagline || 'Portal pengetahuan & berita otomotif')}</p>
<div class="foot-mail"><h2 class="fm-h">Email Redaksi</h2><a class="fm-link" href="mailto:${CONTACT_EMAIL}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6.5L20.5 7"/></svg><span>${CONTACT_EMAIL}</span></a><p class="fm-note">Saran topik, koreksi artikel, dan kerja sama. <a href="/kontak/">Halaman Kontak</a></p></div></div>
<nav class="fg" aria-label="Kategori"><h2 class="fh">Kategori</h2><ul>${c.cats.map(x => `<li><a href="/${esc(x.slug)}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>
<nav class="fg" aria-label="Redaksi"><h2 class="fh">Redaksi</h2><ul><li><a href="/tentang/">Tentang</a></li><li><a href="/kontak/">Kontak</a></li><li><a href="/pedoman-redaksi/">Pedoman Redaksi</a></li></ul></nav>
<nav class="fg" aria-label="Sumber"><h2 class="fh">Sumber</h2><ul><li><a href="/cari/">Cari Artikel</a></li><li><a href="/feed.xml">RSS</a></li><li><a href="/sitemap.xml">Peta Situs</a></li></ul></nav>
<nav class="fg" aria-label="Legal"><h2 class="fh">Legal</h2><ul><li><a href="/kebijakan-privasi/">Kebijakan Privasi</a></li><li><a href="/sanggahan/">Sanggahan</a></li>${adsOn(s) ? '<li><a href="/kebijakan-privasi/#iklan" data-fc-revoke>Cookie &amp; Iklan</a></li>' : ''}</ul></nav></div>
${fsoc ? `<ul class="foot-soc" aria-label="Media sosial">${fsoc}</ul>` : ''}<div class="foot-bottom"><p class="copy">© ${new Date().getUTCFullYear()} ${esc(name)}${adsOn(s) ? ' · Situs ini menayangkan iklan Google AdSense yang dapat memakai cookie. <a href="/kebijakan-privasi/#iklan" data-fc-revoke>Pelajari &amp; atur pilihan</a>.' : ''}</p>${CREDIT}</div>${wordmark(name)}</div></footer>
<script src="/beacon.js?v=${ASSET_V}" defer></script>${hasAds ? `<script src="/ads-init.js?v=${ASSET_V}" defer></script>` : ''}${isHex32(c.env.CF_BEACON_TOKEN) ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${c.env.CF_BEACON_TOKEN}"}'></script>` : ''}
</body></html>`;
  return new Response(html, { status: p.status || 200, headers: { 'Content-Type': 'text/html; charset=utf-8', ...(hasAds ? { 'X-Ads': '1' } : {}),
    'Cache-Control': p.status === 404 || p.noindex ? 'no-store' : 'public, max-age=60, s-maxage=300, stale-while-revalidate=600' } });
}

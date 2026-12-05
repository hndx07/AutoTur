// Kerangka HTML halaman publik (SSR): head SEO lengkap, header, footer. Tanpa tautan login admin.
import type { Env } from './env';
import type { Category, Settings } from '../shared/types';
import { esc, fmtDateShort } from '../shared/text';
import type { Card } from './queries';

export interface Page {
  title: string; desc: string; path: string; body: string; ogImage?: string | null; ogType?: 'website' | 'article'; ld?: unknown[]; noindex?: boolean; status?: number;
  canonical?: string; prev?: string; next?: string; published?: string | null; modified?: string | null; section?: string; active?: string; cache?: boolean;
}
export interface Ctx { env: Env; origin: string; settings: Settings; cats: Category[] }

export const MARK = '<img class="mark" src="/logo-mark.png" alt="" width="371" height="320" decoding="async">';
export const ld = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
export const logoHtml = (name: string) => `<a class="logo" href="/" aria-label="${esc(name)} — beranda"><img src="/logo.png" alt="${esc(name)}" width="720" height="195" decoding="async"></a>`;
// Kredit pengembang di footer (sama dengan Rutusmaps): pil dengan ikon kode + handle.
const CREDIT = '<a class="credit" href="https://rutusdev.com" target="_blank" rel="noopener" aria-label="Developed by @hndx07 (rutusdev.com)"><span class="credit-dim">Developed by</span><svg class="credit-ico" viewBox="0 0 24 24" aria-hidden="true"><polyline points="8 6 2 12 8 18"/><polyline points="16 6 22 12 16 18"/><line x1="14" y1="4" x2="10" y2="20"/></svg><span class="credit-handle">@hndx07</span></a>';
/** Naikkan nilai ini setiap CSS/JS statis berubah: memutus cache browser & cache halaman di edge. */
export const ASSET_V = '20261205d';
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
  teknologi: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  review: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  harga: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><path d="M7 7h.01"/>',
  aksesori: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M3.5 10.5l6 1M20.5 10.5l-6 1M12 14.5V21"/>',
  panduan: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6"/>',
  sejarah: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
const catIcon = (slug: string) => `<span class="ci" aria-hidden="true"><svg viewBox="0 0 24 24">${CAT_ICON[slug] || '<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>'}</svg></span>`;
/** Chip kategori bertema: ikon oranye + nama. */
export const catChips = (cats: { slug: string; name: string }[], label = 'Pilihan kategori') =>
  `<nav class="chips" aria-label="${label}">${cats.map(x => `<a href="/${esc(x.slug)}/">${catIcon(x.slug)}<span>${esc(x.name)}</span></a>`).join('')}</nav>`;

/** Satu slide hero (beranda). Gambar penuh dengan keterangan di atas scrim gelap. */
export function heroSlide(a: Card, i: number, total: number): string {
  const href = `/${esc(a.category_slug)}/${esc(a.slug)}/`;
  const media = a.cover_key ? img(a.cover_key, a.cover_alt || a.title, { w: a.cover_w, h: a.cover_h, sizes: '100vw', eager: i === 0 }) : `<span class="ph" aria-hidden="true">${MARK}</span>`;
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

export function pager(base: string, page: number, total: number, per: number): string {
  const pages = Math.max(1, Math.ceil(total / per)); if (pages <= 1) return '';
  const href = (p: number) => (p <= 1 ? base : `${base}${base.includes('?') ? '&' : '?'}page=${p}`);
  const nums: number[] = []; for (let p = 1; p <= pages; p++) if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p);
  let last = 0, out = '';
  for (const p of nums) { if (p - last > 1) out += '<span class="gap" aria-hidden="true">…</span>'; out += p === page ? `<span class="cur" aria-current="page">${p}</span>` : `<a href="${esc(href(p))}">${p}</a>`; last = p; }
  return `<nav class="pager" aria-label="Halaman">${page > 1 ? `<a rel="prev" href="${esc(href(page - 1))}">Sebelumnya</a>` : ''}${out}${page < pages ? `<a rel="next" href="${esc(href(page + 1))}">Berikutnya</a>` : ''}</nav>`;
}

const SOCIAL: [string, string][] = [['social_instagram', 'Instagram'], ['social_facebook', 'Facebook'], ['social_youtube', 'YouTube'], ['social_x', 'X']];
export const socialLinks = (s: Settings) => SOCIAL.filter(([k]) => /^https:\/\//.test(s[k] || '')).map(([k, l]) => ({ url: s[k], label: l }));

export function layout(c: Ctx, p: Page): Response {
  const { origin, settings: s } = c, name = s.site_name || 'Ototechpedia';
  const canonical = p.canonical || origin + p.path, ogImg = p.ogImage ? `${origin}/media/${esc(p.ogImage)}` : `${origin}/og-default.png`;
  const robots = p.noindex || p.status === 404 ? 'noindex,follow' : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1';
  const primary = c.cats.slice(0, 6), more = c.cats.slice(6);
  const nav = primary.map(x => `<a href="/${esc(x.slug)}/"${p.active === x.slug ? ' aria-current="page"' : ''}>${esc(x.name)}</a>`).join('')
    + (more.length ? `<details class="more"><summary>Lainnya</summary><div>${more.map(x => `<a href="/${esc(x.slug)}/">${esc(x.name)}</a>`).join('')}</div></details>` : '');
  const soc = socialLinks(s).map(x => `<a href="${esc(x.url)}" rel="noopener nofollow me" target="_blank">${x.label}</a>`).join('');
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
<link rel="stylesheet" href="/ototechpedia.css?v=${ASSET_V}">${(p.ld || []).map(ld).join('')}</head><body>
<a class="skip" href="#isi">Langsung ke konten</a>
<header class="top"><div class="wrap bar">${logoHtml(name)}
<input type="checkbox" id="mn" class="mn-t" aria-label="Buka menu"><label for="mn" class="mn-b" aria-hidden="true"><i></i></label>
<div class="mn-p"><nav class="cats" aria-label="Kategori">${nav}</nav>
<form class="srch" role="search" action="/cari/" method="get"><label class="sr" for="q">Cari artikel</label><input id="q" name="q" type="search" placeholder="Cari artikel…" maxlength="80" autocomplete="off"><button type="submit" aria-label="Cari"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></form></div></div></header>
<main id="isi">${p.body}</main>
<footer class="foot"><div class="wrap"><div class="foot-top">${logoHtml(name)}<p>${esc(s.tagline || '')}</p></div>
<nav class="foot-cats" aria-label="Kategori">${c.cats.map(x => `<a href="/${esc(x.slug)}/">${esc(x.name)}</a>`).join('')}</nav>
<nav class="foot-info" aria-label="Informasi"><a href="/tentang/">Tentang</a><a href="/kontak/">Kontak</a><a href="/kebijakan-privasi/">Kebijakan Privasi</a><a href="/pedoman-redaksi/">Pedoman Redaksi</a><a href="/sanggahan/">Sanggahan</a><a href="/feed.xml">RSS</a></nav>
${soc ? `<nav class="foot-soc" aria-label="Media sosial">${soc}</nav>` : ''}<div class="foot-bottom"><p class="copy">© ${new Date().getUTCFullYear()} ${esc(name)}. Semua hak dilindungi.</p>${CREDIT}</div></div></footer>
<script src="/beacon.js?v=${ASSET_V}" defer></script>${isHex32(c.env.CF_BEACON_TOKEN) ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${c.env.CF_BEACON_TOKEN}"}'></script>` : ''}
</body></html>`;
  return new Response(html, { status: p.status || 200, headers: { 'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': p.status === 404 || p.noindex ? 'no-store' : 'public, max-age=60, s-maxage=300, stale-while-revalidate=600' } });
}

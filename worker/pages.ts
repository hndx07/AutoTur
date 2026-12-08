// Router halaman publik (SSR): beranda, kategori, artikel, tag, pencarian, halaman informasi, sitemap, feed, robots, redirect, 404.
import type { Env } from './env';
import type { Category, Settings } from '../shared/types';
import { CONTACT_EMAIL, esc, fmtDate, fmtDateShort, excerptOf, SLUG_RE } from '../shared/text';
import { renderMarkdown } from '../shared/markdown';
import { popularAll, articleById, articleLive, countLive, featuredList, listLive, loadCategories, loadSettings, redirectFor, related, search, tagBySlug, type Card, type Full } from './queries';
import { HISTORY_SLUG, loadHistory, popularHistory } from './history';
import type { HistoryEvent } from '../shared/history';
import { ASSET_V, card, catChips, brandSlide, heroSlide, img, latestNews, layout, pager, sajianKami, socialLinks, type Ctx, type Page, adSlot, adsOn } from './render';
import { infoPage, INFO_PATHS } from './infoPages';
import { feedXml, robotsTxt, sitemapArticles, sitemapCategories, sitemapIndex } from './sitemap';
import { clientIp, overLimit } from './util';

const PER = 12;
/** Grid kartu: kartu pertama dimuat segera (kandidat LCP di atas lipatan); sisanya lazy. */
const cards = (list: Card[]) => list.map((a, i) => card(a, { eager: i === 0 })).join('');
const HOME_N = 7; // beranda: 1 artikel utama + 6 daftar ringkas; halaman arsip (?page=2) melanjutkan dari artikel ke-8
const archiveOffset = (page: number) => HOME_N + (page - 2) * PER;
const archivePages = (total: number) => 1 + Math.max(0, Math.ceil((total - HOME_N) / PER));
const pageNo = (u: URL) => { const n = Math.floor(Number(u.searchParams.get('page'))); return n >= 1 ? Math.min(n, 10000) : 1; };
const withPage = (base: string, p: number) => (p > 1 ? `${base}?page=${p}` : base);
const SAFETY = 'Pekerjaan pada kendaraan berisiko: mesin panas, bahan bakar, aki, dan komponen bergerak dapat menyebabkan cedera. Pastikan kendaraan terparkir aman dan mesin mati, gunakan perlengkapan pelindung, dan serahkan pekerjaan yang di luar kemampuan Anda kepada bengkel resmi atau mekanik berpengalaman.';
// Judul & deskripsi beranda: selalu deskriptif (tidak bergantung pada tagline yang bisa kosong/berupa slogan).
const HOME_TITLE = 'Berita, Tutorial, dan Panduan Otomotif Indonesia';
const HOME_DESC = 'Portal pengetahuan dan berita otomotif berbahasa Indonesia: berita terbaru, tutorial perawatan, teknologi, review, harga, dan panduan kendaraan.';
const PRICE_NOTE = 'Harga dapat berubah sewaktu-waktu dan berbeda antarwilayah. Periksa tanggal pembaruan artikel dan konfirmasi ke dealer atau penjual resmi sebelum membeli.';

const orgLd = (c: Ctx) => {
  const sameAs = socialLinks(c.settings).map(x => x.url);
  return { '@type': 'Organization', '@id': `${c.origin}/#organization`, name: c.settings.site_name || 'Ototechpedia', url: c.origin + '/', email: CONTACT_EMAIL,
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: CONTACT_EMAIL, availableLanguage: ['id'] },
    logo: { '@type': 'ImageObject', url: `${c.origin}/logo-512.png`, width: 512, height: 512 }, ...(sameAs.length ? { sameAs } : {}) };
};
const crumbs = (c: Ctx, items: [string, string][]) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: c.origin + path })) });
const crumbHtml = (items: [string, string?][]) => `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map(([n, h]) => `<li>${h ? `<a href="${esc(h)}">${esc(n)}</a>` : `<span aria-current="page">${esc(n)}</span>`}</li>`).join('')}</ol></nav>`;


// ---------- Sejarah otomotif ----------
// Artikel sejarah tidak bercampur dengan daftar umum; di beranda tampil sebagai section tersendiri (slider 10 artikel sejarah terpopuler), selengkapnya di /sejarah/ (linimasa + daftar artikel; isinya disunting dari panel admin).
const timeline = (events: HistoryEvent[]) => `<ol class="tl">${events.map(e => `<li><span class="tl-y">${esc(e.year_label)}</span><h3>${esc(e.title)}</h3>${e.body ? `<p>${esc(e.body)}</p>` : ''}</li>`).join('')}</ol>`;

async function historyPage(c: Ctx, url: URL): Promise<Page> {
  const page = pageNo(url), base = `/${HISTORY_SLUG}/`, name = c.settings.site_name || 'Ototechpedia', cat = c.cats.find(x => x.slug === HISTORY_SLUG);
  const [h, list, total] = await Promise.all([loadHistory(c.env, c.settings),
    cat ? listLive(c.env, { limit: PER, offset: (page - 1) * PER, categoryId: cat.id }) : Promise.resolve([] as Card[]), cat ? countLive(c.env, { categoryId: cat.id }) : Promise.resolve(0)]);
  const title = (cat?.seo_title || `${h.title} — Linimasa & Artikel`) + (page > 1 ? ` — halaman ${page}` : '') + ` | ${name}`;
  const desc = cat?.seo_description || h.intro || c.settings.description || '';
  const body = `<section class="hist hist-page"><div class="wrap hist-in"><div class="hist-intro">${crumbHtml([['Beranda', '/'], [h.title]])}<span class="eyebrow">Sejarah</span><h1>${esc(h.title)}</h1><p>${esc(h.intro)}</p></div>${timeline(h.events)}</div></section>
<div class="wrap sect" id="artikel-sejarah"><div class="sec-head"><h2 class="h-sec">Artikel sejarah otomotif</h2></div>${list.length ? `<div class="grid">${list.map(a => card(a)).join('')}</div>${pager(base, page, total, PER)}` : '<p class="empty">Belum ada artikel sejarah yang terbit.</p>'}</div>`;
  return { title, desc, path: base, canonical: c.origin + withPage(base, page), prev: page > 1 ? withPage(base, page - 1) : undefined, next: page * PER < total ? withPage(base, page + 1) : undefined, active: HISTORY_SLUG, body, ogImage: list[0]?.cover_key || null,
    ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: h.title, description: desc, url: c.origin + base, inLanguage: 'id-ID', isPartOf: { '@id': `${c.origin}/#website` } },
      { '@context': 'https://schema.org', ...crumbs(c, [['Beranda', '/'], [h.title, base]]) }] };
}

// ---------- Beranda ----------
async function home(c: Ctx, url: URL): Promise<Page> {
  const page = pageNo(url), s = c.settings, name = s.site_name || 'Ototechpedia';
  if (page > 1) {
    const [list, total] = await Promise.all([listLive(c.env, { limit: PER, offset: archiveOffset(page) }), countLive(c.env)]);
    return { title: `Artikel terbaru — halaman ${page} | ${name}`, desc: s.description || HOME_DESC, path: '/', canonical: `${c.origin}/?page=${page}`, prev: withPage('/', page - 1), next: page < archivePages(total) ? `/?page=${page + 1}` : undefined,
      body: `<div class="wrap sect"><h1 class="h-sec">Terbaru di ${esc(name)}</h1><div class="grid">${cards(list)}</div>${pager('/', page, total - HOME_N + PER, PER)}</div>` };
  }
  const HERO_N = 5; // jumlah slide artikel di hero (di luar slide brand)
  const hasHist = c.cats.some(x => x.slug === HISTORY_SLUG);
  // Semua query beranda berjalan paralel (sebelumnya 3 putaran berurutan ke D1).
  const [featured, histList, histMeta, latest, popular, evergreen, total] = await Promise.all([
    featuredList(c.env, HERO_N),
    hasHist ? popularHistory(c.env, 10) : Promise.resolve([] as Card[]),
    hasHist ? loadHistory(c.env, s) : Promise.resolve(null),
    listLive(c.env, { limit: HOME_N }),
    popularAll(c.env, 6).catch(e => { console.error('popular', e); return [] as Card[]; }),
    listLive(c.env, { limit: 3, categorySlugs: ['tutorial', 'panduan'] }),
    countLive(c.env),
  ]);
  let slides = featured;
  if (slides.length < HERO_N) { // "unggulan" belum 5: lengkapi dengan artikel terbaru agar hero selalu terisi (hanya bila perlu)
    const more = await listLive(c.env, { limit: HERO_N - slides.length, exclude: slides.map(a => a.id) });
    slides = slides.concat(more);
  }
  const nSl = slides.length + 1, tag = s.tagline || 'Berita, tutorial, dan panduan otomotif';
  const hero = `<section class="hs${slides.length ? ' hs-pre' : ' hs-solo'}" aria-roledescription="carousel" aria-label="Sorotan"><h1 class="sr">${esc(name)} — ${esc(tag)}</h1><div class="hs-track">${brandSlide(name, s.tagline || '', c.cats, nSl)}${slides.map((a, i) => heroSlide(a, i + 1, nSl)).join('')}</div></section>${slides.length ? `<script src="/hero-slider.js?v=${ASSET_V}" defer></script>` : ''}`;
  const body = `<div class="hs-pin">${hero}
${sajianKami(c.cats)}</div>
${latest.length ? '' : `<section class="wrap sect empty"><h2 class="h-sec">Belum ada artikel</h2><p>Artikel pertama akan tampil di sini setelah diterbitkan.</p></section>`}
${latest.length ? latestNews(latest[0], latest.slice(1), { title: 'Berita Terbaru', more: total > HOME_N ? '/?page=2' : undefined }) : ''}
${popular.length ? `<section class="wrap sect" id="terpopuler" aria-labelledby="terpopuler-h"><div class="sec-head"><h2 class="h-sec" id="terpopuler-h">Terpopuler</h2></div><div class="grid">${popular.map(a => card(a)).join('')}</div></section>` : ''}
${latest.length ? adSlot(s, 'ads_slot_home') : ''}
${evergreen.length ? `<section class="band"><div class="wrap sect"><h2 class="h-sec">Panduan perawatan &amp; pengetahuan dasar</h2><p class="sub">Artikel evergreen yang tetap berguna kapan pun Anda membacanya.</p><div class="grid g3">${evergreen.map(a => card(a)).join('')}</div></div></section>` : ''}
${histMeta ? `<section class="hist hist-home" id="sejarah" aria-labelledby="sejarah-h"><div class="wrap hist-top"><div class="hist-intro"><span class="eyebrow">Sejarah</span><h2 id="sejarah-h">${esc(histMeta.title)}</h2><p>${esc(histMeta.intro)}</p><a class="btn" href="/${HISTORY_SLUG}/">Lihat linimasa lengkap<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a></div></div>${histList.length ? `<div class="wrap hist-cards"><div class="hsl" aria-roledescription="carousel" aria-label="Artikel sejarah terpopuler"><div class="hsl-track" tabindex="0">${histList.map(a => `<div class="hsl-item">${card(a)}</div>`).join('')}</div></div></div>` : ''}</section>` : ''}
<script src="/history-slider.js?v=${ASSET_V}" defer></script>`;
  return { title: `${name} — ${HOME_TITLE}`, desc: s.description || HOME_DESC, path: '/', body, ogImage: slides[0]?.cover_key || null,
    ld: [{ '@context': 'https://schema.org', '@graph': [orgLd(c), { '@type': 'WebSite', '@id': `${c.origin}/#website`, url: c.origin + '/', name, inLanguage: 'id-ID', publisher: { '@id': `${c.origin}/#organization` },
      potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${c.origin}/cari/?q={search_term_string}` }, 'query-input': 'required name=search_term_string' } }] }] };
}

// ---------- Kategori ----------
async function category(c: Ctx, cat: Category, url: URL): Promise<Page> {
  const page = pageNo(url), base = `/${cat.slug}/`, name = c.settings.site_name || 'Ototechpedia';
  const [list, total] = await Promise.all([listLive(c.env, { limit: PER, offset: (page - 1) * PER, categoryId: cat.id }), countLive(c.env, { categoryId: cat.id })]);
  const title = (cat.seo_title || `${cat.name} Otomotif`) + (page > 1 ? ` — halaman ${page}` : '') + ` | ${name}`;
  const desc = cat.seo_description || cat.description || c.settings.description || '';
  const body = `<div class="wrap sect">${crumbHtml([['Beranda', '/'], [cat.name]])}<header class="cat-head"><h1>${esc(cat.name)}</h1>${cat.description ? `<p class="lede">${esc(cat.description)}</p>` : ''}</header>
${cat.slug === 'harga' ? `<p class="note">${esc(PRICE_NOTE)}</p>` : ''}${list.length ? `<div class="grid">${cards(list)}</div>${list.length >= 6 ? adSlot(c.settings, 'ads_slot_home') : ''}${pager(base, page, total, PER)}` : '<p class="empty">Belum ada artikel di kategori ini.</p>'}</div>`;
  return { title, desc, path: base, canonical: c.origin + withPage(base, page), prev: page > 1 ? withPage(base, page - 1) : undefined, next: page * PER < total ? withPage(base, page + 1) : undefined, active: cat.slug, body,
    ogImage: list[0]?.cover_key || null, ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: cat.name, description: desc, url: c.origin + base, inLanguage: 'id-ID', isPartOf: { '@id': `${c.origin}/#website` } }, { '@context': 'https://schema.org', ...crumbs(c, [['Beranda', '/'], [cat.name, base]]) }] };
}

// ---------- Artikel ----------
const linkify = (line: string) => esc(line).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" rel="noopener nofollow" target="_blank">$1</a>');
/** Sisipkan iklan sebelum <h2> kedua (selalu di tingkat atas isi, tidak memecah paragraf/daftar). Artikel < 2 subjudul tidak disisipi. */
function injectAd(html: string, ad: string): string {
  if (!ad) return html;
  const first = html.indexOf('<h2'); if (first < 0) return html;
  const second = html.indexOf('<h2', first + 3); if (second < 0) return html;
  return html.slice(0, second) + ad + html.slice(second);
}
/** Alt text + dimensi dari Pustaka Media untuk gambar di isi artikel (![](/media/…)). Dimensi → atribut width/height agar tidak ada layout shift saat gambar lazy dimuat. */
type MediaInfo = { alt?: string; w?: number; h?: number };
async function mediaAlts(env: Env, content: string): Promise<Map<string, MediaInfo>> {
  const keys = [...new Set([...content.matchAll(/\/media\/(uploads\/[0-9a-f-]{36}\.(?:png|jpg|webp|gif))/g)].map(m => m[1]))].slice(0, 50);
  if (!keys.length) return new Map();
  try {
    const r = await env.DB.prepare(`SELECT object_key, alt_text, width, height FROM media WHERE object_key IN (${keys.map(() => '?').join(',')})`).bind(...keys).all<{ object_key: string; alt_text: string | null; width: number | null; height: number | null }>();
    return new Map(r.results.map(x => [x.object_key, { alt: x.alt_text || undefined, w: x.width || undefined, h: x.height || undefined }]));
  } catch (e) { console.error('mediaAlts', e); return new Map(); }
}
function articlePage(c: Ctx, a: Full, rel: Card[], preview = false, alts: Map<string, MediaInfo> = new Map()): Page {
  const name = c.settings.site_name || 'Ototechpedia', path = `/${a.category_slug}/${a.slug}/`, url = c.origin + path;
  const { html, headings } = renderMarkdown(a.content, { imgAlt: k => alts.get(k)?.alt, imgSize: k => { const m = alts.get(k); return m?.w && m?.h ? { w: m.w, h: m.h } : undefined; } });
  const h2 = headings.filter(h => h.level === 2);
  const desc = a.seo_description || a.excerpt || excerptOf(a.content, 155);
  const authorName = a.author_name || c.settings.editor_name || '';
  const author = authorName || name;
  const modified = a.updated_at && a.published_at && +new Date(a.updated_at) - +new Date(a.published_at) > 864e5 ? a.updated_at : null;
  const srcs = a.sources.split('\n').map(x => x.trim()).filter(Boolean);
  const imgUrl = (a.og_key || a.cover_key) ? `${c.origin}/media/${a.og_key || a.cover_key}` : `${c.origin}/og-default.png`;
  const isNews = a.category_slug === 'berita';
  const body = `${preview ? `<div class="preview-bar">Pratinjau — status: <b>${esc(a.status)}</b>. Halaman ini hanya terlihat oleh admin.</div>` : ''}<article class="art"><div class="wrap-n">${crumbHtml([['Beranda', '/'], [a.category_name, `/${a.category_slug}/`], [a.title]])}
<header class="art-head"><a class="tag-cat tc-inline" href="/${esc(a.category_slug)}/">${esc(a.category_name)}</a><h1>${esc(a.title)}</h1>${desc ? `<p class="lede">${esc(a.excerpt || desc)}</p>` : ''}
<p class="meta"><span>Oleh <b>${esc(author)}</b></span>${a.published_at ? `<span>Terbit <time datetime="${esc(a.published_at)}">${fmtDate(a.published_at)}</time></span>` : ''}${modified ? `<span>Diperbarui <time datetime="${esc(modified)}">${fmtDate(modified)}</time></span>` : ''}<span>${a.minutes} mnt baca</span></p></header></div>
${a.cover_key ? `<figure class="art-cover wrap-w">${img(a.cover_key, a.cover_alt || a.title, { w: a.cover_w, h: a.cover_h, sizes: '(min-width:1100px) 1080px, 100vw', eager: true })}${a.cover_caption || a.cover_credit ? `<figcaption>${esc(a.cover_caption)}${a.cover_caption && a.cover_credit ? ' ' : ''}${a.cover_credit ? `<span class="img-credit">Foto: ${esc(a.cover_credit)}</span>` : ''}</figcaption>` : ''}</figure>` : ''}
<div class="wrap-n">${h2.length >= 3 ? `<details class="toc" open><summary>Daftar isi</summary><ol>${h2.map(h => `<li><a href="#${esc(h.id)}">${esc(h.text)}</a></li>`).join('')}</ol></details>` : ''}
<div class="prose">${injectAd(html, preview ? '' : adSlot(c.settings, 'ads_slot_article'))}</div>
${a.category_slug === 'tutorial' ? `<aside class="note warn"><b>Catatan keselamatan.</b> ${esc(SAFETY)}</aside>` : ''}${a.category_slug === 'harga' ? `<aside class="note"><b>Catatan harga.</b> ${esc(PRICE_NOTE)}</aside>` : ''}
${srcs.length ? `<section class="srcs"><h2>Sumber &amp; referensi</h2><ul>${srcs.map(x => `<li>${linkify(x)}</li>`).join('')}</ul></section>` : ''}
<aside class="note"><b>Menemukan kekeliruan?</b> Kirim koreksi ke <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> atau lewat halaman <a href="/kontak/">Kontak</a>. Kami memperbaiki kesalahan fakta dan menandainya dengan tanggal pembaruan; lihat <a href="/pedoman-redaksi/">Pedoman Redaksi</a>.</aside>
${preview ? '' : adSlot(c.settings, 'ads_slot_article')}
${a.tags.length ? `<p class="tags">${a.tags.map(t => `<a href="/tag/${esc(t.slug)}/" rel="tag">${esc(t.name)}</a>`).join('')}</p>` : ''}</div></article>
${rel.length ? `<section class="band"><div class="wrap sect"><h2 class="h-sec">Baca juga</h2><div class="grid g3">${rel.map(x => card(x)).join('')}</div></div></section>` : ''}`;
  const ldArticle = { '@context': 'https://schema.org', '@type': isNews ? 'NewsArticle' : 'Article', headline: a.title.slice(0, 110), description: desc, image: [imgUrl], inLanguage: 'id-ID',
    ...(a.published_at ? { datePublished: a.published_at } : {}), dateModified: a.updated_at, articleSection: a.category_name, mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    author: authorName ? { '@type': 'Person', name: authorName } : { '@id': `${c.origin}/#organization` }, publisher: { '@id': `${c.origin}/#organization` }, ...(a.tags.length ? { keywords: a.tags.map(t => t.name).join(', ') } : {}) };
  return { title: `${a.seo_title || a.title} | ${name}`, desc, path, canonical: a.canonical_url || url, ogType: 'article', ogImage: a.og_key || a.cover_key, published: a.published_at, modified: a.updated_at, section: a.category_name, active: a.category_slug,
    noindex: preview, body, ld: preview ? [] : [ldArticle, { '@context': 'https://schema.org', ...crumbs(c, [['Beranda', '/'], [a.category_name, `/${a.category_slug}/`], [a.title, path]]) }, { '@context': 'https://schema.org', ...orgLd(c) }] };
}

export async function previewPage(env: Env, req: Request, id: string): Promise<Response> {
  const c = await ctxOf(env, req), a = await articleById(env, id);
  if (!a) return notFound(c);
  const res = layout(c, articlePage(c, a, [], true, await mediaAlts(env, a.content)));
  const h = new Headers(res.headers); h.set('Cache-Control', 'no-store'); h.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return new Response(res.body, { status: 200, headers: h });
}

// ---------- Tag & pencarian ----------
async function tagPage(c: Ctx, slug: string, url: URL): Promise<Page | null> {
  const tag = SLUG_RE.test(slug) ? await tagBySlug(c.env, slug) : null; if (!tag) return null;
  const page = pageNo(url), base = `/tag/${tag.slug}/`;
  const [list, total] = await Promise.all([listLive(c.env, { limit: PER, offset: (page - 1) * PER, tagId: tag.id }), countLive(c.env, { tagId: tag.id })]);
  return { title: `Artikel bertopik “${tag.name}” | ${c.settings.site_name || 'Ototechpedia'}`, desc: `Kumpulan artikel dengan tag ${tag.name}.`, path: base, canonical: c.origin + withPage(base, page), noindex: true,
    body: `<div class="wrap sect">${crumbHtml([['Beranda', '/'], [`Tag: ${tag.name}`]])}<h1 class="h-sec">Tag: ${esc(tag.name)}</h1>${list.length ? `<div class="grid">${cards(list)}</div>${pager(base, page, total, PER)}` : '<p class="empty">Belum ada artikel.</p>'}</div>` };
}
async function searchPage(c: Ctx, req: Request, url: URL): Promise<Page | Response> {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  if (q && await overLimit(c.env.RATE_LIMITER_SEARCH, clientIp(req), 'search', 30)) return new Response('Terlalu banyak permintaan', { status: 429, headers: { 'Retry-After': '60' } });
  const list = q.length >= 2 ? await search(c.env, q) : [];
  return { title: `${q ? `Hasil pencarian “${q}”` : 'Cari artikel'} | ${c.settings.site_name || 'Ototechpedia'}`, desc: 'Cari artikel otomotif.', path: '/cari/', noindex: true,
    body: `<div class="wrap sect"><h1 class="h-sec">${q ? `Hasil untuk “${esc(q)}”` : 'Cari artikel'}</h1><form class="srch srch-lg" role="search" action="/cari/" method="get"><label class="sr" for="q2">Kata kunci</label><input id="q2" name="q" type="search" value="${esc(q)}" maxlength="80" placeholder="Misal: cara merawat CVT"><button type="submit">Cari</button></form>
${q.length >= 2 ? (list.length ? `<p class="sub">${list.length} artikel ditemukan.</p><div class="grid">${cards(list)}</div>` : '<p class="empty">Tidak ada artikel yang cocok. Coba kata kunci lain atau jelajahi kategori di menu atas.</p>') : q ? '<p class="empty">Masukkan minimal 2 karakter.</p>' : ''}</div>` };
}

// ---------- 404 / konteks ----------
export function notFound(c: Ctx): Response {
  return layout(c, { title: `Halaman tidak ditemukan | ${c.settings.site_name || 'Ototechpedia'}`, desc: 'Halaman tidak ditemukan.', path: '/404', status: 404,
    body: `<div class="wrap sect nf"><h1>Halaman tidak ditemukan</h1><p class="lede">Alamat yang Anda tuju tidak ada atau sudah dipindahkan. Kembali ke <a href="/">beranda</a> atau pilih kategori:</p>${catChips(c.cats, 'Kategori')}</div>` });
}
async function ctxOf(env: Env, req: Request, settings?: Settings): Promise<Ctx> {
  const requestOrigin = new URL(req.url).origin;
  // Canonical/sitemap/JSON-LD selalu memakai SITE_URL (autotechpedia.com), bukan host workers.dev.
  const origin = (() => { try { return new URL(env.SITE_URL).origin; } catch { return requestOrigin; } })();
  const u = new URL(req.url), local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  const [s, cats] = await Promise.all([settings ? Promise.resolve(settings) : loadSettings(env), loadCategories(env)]);
  return { env, origin: local ? u.origin : origin, settings: s, cats };
}

// ---------- Router ----------
export async function pages(req: Request, env: Env, ctx: ExecutionContext, path: string): Promise<Response | null> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return null;
  const url = new URL(req.url);
  // Alamat tanpa garis miring penutup → 301 ke bentuk kanonik (kecuali berkas seperti /feed.xml).
  if (path !== '/' && !path.endsWith('/') && !/\.[a-z0-9]{2,4}$/i.test(path)) { url.pathname = path + '/'; return new Response(null, { status: 301, headers: { Location: url.pathname + url.search, 'Cache-Control': 'public, max-age=3600' } }); }

  const settings = await loadSettings(env);
  const ver = settings.content_version || '1', cacheable = !/^\/(cari)\//.test(path);
  const paged = path === '/' || /^\/[^/]+\/$/.test(path) || /^\/tag\/[^/]+\/$/.test(path), pg = paged ? pageNo(url) : 1;
  // Kunci cache hanya memuat nomor halaman yang sah: parameter pelacakan (utm_*, fbclid, …) tidak lagi membuat entri cache baru & render ulang.
  const cache = caches.default, key = new Request(`https://cache.internal/v${ver}-${ASSET_V}${path}${pg > 1 ? `?page=${pg}` : ''}`);
  if (cacheable) { const hit = await cache.match(key); if (hit) return hit; }
  const c = await ctxOf(env, req, settings);
  const res = await route(c, req, url, path);
  if (cacheable && res && res.status === 200 && res.headers.get('Cache-Control')?.startsWith('public')) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

async function route(c: Ctx, req: Request, url: URL, path: string): Promise<Response> {
  const L = (p: Page | Response | null) => (p instanceof Response ? p : p ? layout(c, p) : notFound(c));
  if (path === '/robots.txt') return robotsTxt(c.origin);
  if (path === '/ads.txt') return new Response(adsOn(c.settings) ? `google.com, ${c.settings.ads_client.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n` : '# belum dikonfigurasi\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
  if (path === '/sitemap.xml') return sitemapIndex(c.env, c.origin);
  if (path === '/sitemap-articles.xml') return sitemapArticles(c.env, c.origin);
  if (path === '/sitemap-categories.xml') return sitemapCategories(c.env, c.origin, c.cats, c.cats.some(x => x.slug === HISTORY_SLUG) ? INFO_PATHS : [...INFO_PATHS, `/${HISTORY_SLUG}/`]);
  if (path === '/feed.xml') return feedXml(c.env, c.origin, c.settings);
  if (path === '/') return L(await home(c, url));
  if (path === '/cari/') return L(await searchPage(c, req, url));
  if (INFO_PATHS.includes(path)) return L(infoPage(path, c));
  if (path === `/${HISTORY_SLUG}/`) return L(await historyPage(c, url));
  const seg = path.split('/').filter(Boolean);
  if (seg[0] === 'tag' && seg.length === 2) return L(await tagPage(c, seg[1], url));
  if (seg.length === 1) { const cat = c.cats.find(x => x.slug === seg[0]); if (cat) return L(await category(c, cat, url)); }
  if (seg.length === 2 && SLUG_RE.test(seg[0]) && SLUG_RE.test(seg[1])) {
    const a = await articleLive(c.env, seg[0], seg[1]);
    if (a) { const [rel, alts] = await Promise.all([related(c.env, a), mediaAlts(c.env, a.content)]); return L(articlePage(c, a, rel, false, alts)); }
  }
  const r = await redirectFor(c.env, path);
  if (r) { const loc = /^https?:\/\//.test(r.target_url) ? r.target_url : r.target_url; return new Response(null, { status: r.status_code, headers: { Location: loc, 'Cache-Control': 'public, max-age=3600' } }); }
  return notFound(c);
}

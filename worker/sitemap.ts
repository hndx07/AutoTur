// robots.txt, sitemap (index + artikel + kategori/informasi), dan feed RSS. Hanya konten published & canonical yang masuk.
import type { Env } from './env';
import type { Category, Settings } from '../shared/types';
import { esc } from '../shared/text';

const xml = (body: string) => new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
const NOW = () => new Date().toISOString();

export const robotsTxt = (origin: string) => new Response(
  `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /ruang-editor/\nDisallow: /pratinjau/\nDisallow: /cari/\n\nSitemap: ${origin}/sitemap.xml\n`,
  { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });

export async function sitemapIndex(env: Env, origin: string) {
  const last = await env.DB.prepare("SELECT MAX(updated_at) AS u FROM articles WHERE status = 'published'").first<{ u: string | null }>();
  const lm = (last?.u || NOW()).slice(0, 10);
  return xml(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${origin}/sitemap-articles.xml</loc><lastmod>${lm}</lastmod></sitemap><sitemap><loc>${origin}/sitemap-categories.xml</loc><lastmod>${lm}</lastmod></sitemap></sitemapindex>`);
}

export async function sitemapArticles(env: Env, origin: string) {
  const r = await env.DB.prepare(`SELECT a.slug, a.title, a.updated_at, c.slug AS cs, m.object_key AS img, m.alt_text AS alt, a.canonical_url
    FROM articles a JOIN categories c ON c.id = a.category_id LEFT JOIN media m ON m.id = a.cover_media_id
    WHERE a.status = 'published' AND a.published_at <= ? ORDER BY a.published_at DESC LIMIT 5000`).bind(NOW()).all<{ slug: string; title: string; updated_at: string; cs: string; img: string | null; alt: string; canonical_url: string | null }>();
  const rows = r.results.filter(a => !a.canonical_url || a.canonical_url === `${origin}/${a.cs}/${a.slug}/`); // canonical ke tempat lain → bukan URL kanonik situs ini
  return xml(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${rows.map(a =>
    `<url><loc>${esc(`${origin}/${a.cs}/${a.slug}/`)}</loc><lastmod>${a.updated_at.slice(0, 10)}</lastmod>${a.img ? `<image:image><image:loc>${esc(`${origin}/media/${a.img}`)}</image:loc>${a.alt ? `<image:title>${esc(a.alt)}</image:title>` : ''}</image:image>` : ''}</url>`).join('')}</urlset>`);
}

export async function sitemapCategories(env: Env, origin: string, cats: Category[], info: string[]) {
  const r = await env.DB.prepare("SELECT category_id, MAX(updated_at) AS u FROM articles WHERE status = 'published' GROUP BY category_id").all<{ category_id: string; u: string }>();
  const lm = new Map(r.results.map(x => [x.category_id, x.u.slice(0, 10)]));
  const u = (loc: string, d?: string) => `<url><loc>${esc(origin + loc)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`;
  return xml(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${u('/', [...lm.values()].sort().pop())}${cats.map(c => u(`/${c.slug}/`, lm.get(c.id))).join('')}${info.map(p => u(p)).join('')}</urlset>`);
}

export async function feedXml(env: Env, origin: string, s: Settings) {
  const r = await env.DB.prepare(`SELECT a.title, a.slug, a.excerpt, SUBSTR(a.content,1,400) AS snip, a.published_at, c.slug AS cs, c.name AS cn
    FROM articles a JOIN categories c ON c.id = a.category_id WHERE a.status = 'published' AND a.published_at <= ? AND c.slug <> 'sejarah' ORDER BY a.published_at DESC LIMIT 30`).bind(NOW()).all<{ title: string; slug: string; excerpt: string; snip: string; published_at: string; cs: string; cn: string }>();
  const { excerptOf } = await import('../shared/text');
  const items = r.results.map(a => { const link = `${origin}/${a.cs}/${a.slug}/`;
    return `<item><title>${esc(a.title)}</title><link>${esc(link)}</link><guid isPermaLink="true">${esc(link)}</guid><pubDate>${new Date(a.published_at).toUTCString()}</pubDate><category>${esc(a.cn)}</category><description>${esc(a.excerpt || excerptOf(a.snip, 200))}</description></item>`; }).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(s.site_name || 'Ototechpedia')}</title><link>${origin}/</link><description>${esc(s.description || '')}</description><language>id-ID</language><atom:link href="${origin}/feed.xml" rel="self" type="application/rss+xml"/>${r.results[0] ? `<lastBuildDate>${new Date(r.results[0].published_at).toUTCString()}</lastBuildDate>` : ''}${items}</channel></rss>`,
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
}

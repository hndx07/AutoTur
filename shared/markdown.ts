// Markdown aman untuk artikel. Seluruh teks di-escape dulu, baru diberi tag; tautan & gambar dibatasi.
// Mendukung: H2/H3 (H1 diblokir — judul artikel adalah H1), paragraf, daftar bullet/bernomor, kutipan, tabel, kode, gambar+caption, garis.
import { esc, slugify } from './text';

const safeHref = (u: string) => {
  const x = u.replace(/&amp;/g, '&');
  if (/^https?:\/\//i.test(x) || /^\/(?!\/)/.test(x) || x.startsWith('#') || /^mailto:/i.test(x)) return u;
  return '';
};
const isExternal = (u: string) => /^https?:\/\//i.test(u.replace(/&amp;/g, '&'));
const safeImg = (u: string) => (/^\/media\/uploads\/[0-9a-f-]{36}\.(png|jpe?g|webp|gif)$/i.test(u) ? u : '');

function inline(t: string): string {
  return t
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, href: string) => {
      const h = safeHref(href);
      if (!h) return text;
      return isExternal(h) ? `<a href="${h}" rel="noopener nofollow ugc" target="_blank">${text}</a>` : `<a href="${h}">${text}</a>`;
    });
}

export interface Heading { level: 2 | 3; text: string; id: string }

export function renderMarkdown(src: string, opts: { imgAlt?: (key: string) => string | undefined } = {}): { html: string; headings: Heading[] } {
  const out: string[] = [], headings: Heading[] = [], used = new Set<string>();
  let para: string[] = [], list: string[] = [], listTag: 'ul' | 'ol' = 'ul', quote: string[] = [], code: string[] | null = null, table: string[] = [];
  const fp = () => { if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`); para = []; };
  const fl = () => { if (list.length) out.push(`<${listTag}>${list.map(i => `<li>${inline(i)}</li>`).join('')}</${listTag}>`); list = []; };
  const fq = () => { if (quote.length) out.push(`<blockquote><p>${inline(quote.join(' '))}</p></blockquote>`); quote = []; };
  const ft = () => {
    if (table.length >= 2 && /^\|?\s*:?-{2,}/.test(table[1])) {
      const cells = (r: string) => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const head = cells(table[0]), rows = table.slice(2).map(cells);
      out.push(`<div class="tbl"><table><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else for (const r of table) para.push(r);
    table = [];
  };
  const flush = () => { fp(); fl(); fq(); ft(); };

  for (const line of esc(src).split('\n')) {
    if (line.startsWith('```')) { if (code) { out.push(`<pre><code>${code.join('\n')}</code></pre>`); code = null; } else { flush(); code = []; } continue; }
    if (code) { code.push(line); continue; }
    if (/^\s*\|.*\|\s*$/.test(line)) { fp(); fl(); fq(); table.push(line.trim()); continue; } else if (table.length) ft();

    const h = /^(#{1,3})\s+(.+?)\s*#*$/.exec(line);
    const ul = /^[-*]\s+(.+)/.exec(line), ol = /^\d+[.)]\s+(.+)/.exec(line), q = /^&gt;\s?(.*)/.exec(line);
    const img = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)\s*$/.exec(line);
    if (h) {
      flush();
      const level = (h[1].length === 1 ? 2 : h[1].length) as 2 | 3; // # → H2: satu H1 per halaman
      const text = h[2].replace(/&amp;/g, '&').replace(/&lt;|&gt;|&quot;|&#39;/g, ''), base = slugify(text) || 'bagian';
      let id = base, n = 2; while (used.has(id)) id = `${base}-${n++}`; used.add(id);
      headings.push({ level, text, id });
      out.push(`<h${level} id="${id}">${inline(h[2])}</h${level}>`);
    } else if (img) {
      flush();
      const src2 = safeImg(img[2]);
      if (src2) {
        const key = src2.slice(7), alt = img[1] || opts.imgAlt?.(key) || '', cap = img[3] || '';
        const w = [320, 640, 960, 1280];
        const pic = /\.gif$/i.test(src2) ? `<img src="${src2}" alt="${alt}" loading="lazy">`
          : `<img src="${src2}?w=960" srcset="${w.map(x => `${src2}?w=${x} ${x}w`).join(', ')}" sizes="(min-width:900px) 760px, 100vw" alt="${alt}" loading="lazy" decoding="async">`;
        out.push(`<figure>${pic}${cap ? `<figcaption>${inline(cap)}</figcaption>` : ''}</figure>`);
      }
    } else if (/^(-{3,}|\*{3,})$/.test(line.trim())) { flush(); out.push('<hr>'); }
    else if (ul || ol) {
      fp(); fq(); const tag = ul ? 'ul' : 'ol'; if (list.length && listTag !== tag) fl(); listTag = tag; list.push((ul || ol)![1]);
    } else if (q) { fp(); fl(); quote.push(q[1]); }
    else if (!line.trim()) flush();
    else { fl(); fq(); para.push(line.trim()); }
  }
  if (code) out.push(`<pre><code>${code.join('\n')}</code></pre>`);
  flush();
  return { html: out.join('\n'), headings };
}

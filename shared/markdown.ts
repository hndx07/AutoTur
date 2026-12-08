// Markdown aman untuk artikel. Seluruh teks di-escape dulu, baru diberi tag; tautan & gambar dibatasi.
// Mendukung: H2/H3 (H1 diblokir — judul artikel adalah H1), paragraf, daftar bullet/bernomor (longgar = item dipisah baris kosong,
// lanjutan beris menjorok, satu tingkat sublist, angka awal dihormati), kutipan, tabel, kode, gambar+caption, garis.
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

/** imgAlt: alt text mentah (belum di-escape) dari Pustaka Media; di-escape di sini. imgSize: dimensi asli gambar (angka) → atribut width/height agar tidak ada layout shift. */
export function renderMarkdown(src: string, opts: { imgAlt?: (key: string) => string | undefined; imgSize?: (key: string) => { w: number; h: number } | undefined } = {}): { html: string; headings: Heading[] } {
  const out: string[] = [], headings: Heading[] = [], used = new Set<string>();
  interface Item { t: string; sub: string[]; subTag: 'ul' | 'ol' }
  let para: string[] = [], list: Item[] = [], listTag: 'ul' | 'ol' = 'ul', listStart = 1, quote: string[] = [], code: string[] | null = null, table: string[] = [];
  const fp = () => { if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`); para = []; };
  const fl = () => {
    if (list.length) {
      const items = list.map(i => `<li>${inline(i.t)}${i.sub.length ? `<${i.subTag}>${i.sub.map(x => `<li>${inline(x)}</li>`).join('')}</${i.subTag}>` : ''}</li>`).join('');
      out.push(`<${listTag}${listTag === 'ol' && listStart !== 1 ? ` start="${listStart}"` : ''}>${items}</${listTag}>`);
    }
    list = []; listStart = 1;
  };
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

  const lines = esc(src).replace(/\r\n?/g, '\n').split('\n');
  // Penanda daftar: indentasi, jenis, isi. Indentasi ≥ 2 spasi (atau tab) = sublist dari item terakhir.
  const LI = /^([ \t]*)([-*]|\d+[.)])[ \t]+(.+)/;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('```')) { if (code) { out.push(`<pre><code>${code.join('\n')}</code></pre>`); code = null; } else { flush(); code = []; } continue; }
    if (code) { code.push(line); continue; }
    if (/^\s*\|.*\|\s*$/.test(line)) { fp(); fl(); fq(); table.push(line.trim()); continue; } else if (table.length) ft();

    const h = /^(#{1,3})\s+(.+?)\s*#*$/.exec(line);
    const li = LI.exec(line), q = /^&gt;\s?(.*)/.exec(line);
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
        const key = src2.slice(7), fromLib = opts.imgAlt?.(key), alt = img[1] || (fromLib ? esc(fromLib) : '') || img[3] || '', cap = img[3] || '';
        const w = [320, 640, 960, 1280], sz = opts.imgSize?.(key), dim = sz && sz.w > 0 && sz.h > 0 ? ` width="${Math.round(sz.w)}" height="${Math.round(sz.h)}"` : '';
        const pic = /\.gif$/i.test(src2) ? `<img src="${src2}" alt="${alt}"${dim} loading="lazy" decoding="async">`
          : `<img src="${src2}?w=960" srcset="${w.map(x => `${src2}?w=${x} ${x}w`).join(', ')}" sizes="(min-width:900px) 760px, 100vw" alt="${alt}"${dim} loading="lazy" decoding="async">`;
        out.push(`<figure>${pic}${cap ? `<figcaption>${inline(cap)}</figcaption>` : ''}</figure>`);
      }
    } else if (/^(-{3,}|\*{3,})$/.test(line.trim())) { flush(); out.push('<hr>'); }
    else if (li) {
      fp(); fq();
      const nested = li[1].replace(/\t/g, '    ').length >= 2 && list.length > 0, isUl = /^[-*]$/.test(li[2]);
      if (nested) { const last = list[list.length - 1]; last.subTag = isUl ? 'ul' : 'ol'; last.sub.push(li[3].trim()); }
      else {
        const tag = isUl ? 'ul' : 'ol';
        if (list.length && listTag !== tag) fl();
        if (!list.length) { listTag = tag; listStart = isUl ? 1 : parseInt(li[2], 10) || 1; }
        list.push({ t: li[3].trim(), sub: [], subTag: 'ul' });
      }
    } else if (q) { fp(); fl(); quote.push(q[1]); }
    else if (!line.trim()) {
      // Baris kosong DI ANTARA item daftar bukan akhir daftar (daftar "longgar"): lanjutkan bila baris bermakna berikutnya masih item/lanjutan.
      let j = i + 1; while (j < lines.length && !lines[j].trim()) j++;
      const nx = lines[j];
      if (list.length && nx !== undefined && (LI.test(nx) || /^[ \t]{2,}\S/.test(nx)) && !nx.startsWith('```')) continue;
      flush();
    }
    else if (list.length && /^[ \t]+\S/.test(line)) {
      // Lanjutan paragraf item (baris menjorok): gabungkan ke item/sublist terakhir.
      const last = list[list.length - 1];
      if (last.sub.length) last.sub[last.sub.length - 1] += ' ' + line.trim(); else last.t += ' ' + line.trim();
    }
    else { fl(); fq(); para.push(line.trim()); }
  }
  if (code) out.push(`<pre><code>${code.join('\n')}</code></pre>`);
  flush();
  return { html: out.join('\n'), headings };
}

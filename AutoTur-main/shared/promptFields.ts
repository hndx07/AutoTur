// Sumber tunggal label kolom untuk "Pembuat Prompt" (menghasilkan penanda `@@ Label`) dan kotak "Impor dari AI" di Editor/Kategori
// (membaca penanda yang sama). Karena keduanya memakai berkas ini, nama penanda di prompt PASTI cocok dengan yang dibaca importer.
export type FieldKey = 'title' | 'slug' | 'category' | 'excerpt' | 'content' | 'tags' | 'author' | 'seo_title' | 'seo_description' | 'sources' | 'cover_alt' | 'name' | 'description' | 'notes';

export const LABEL: Record<FieldKey, string> = {
  title: 'Judul', slug: 'Slug', category: 'Kategori', excerpt: 'Ringkasan (excerpt)', content: 'Isi', tags: 'Tag', author: 'Penulis',
  seo_title: 'Judul SEO', seo_description: 'Meta description', sources: 'Sumber & referensi', cover_alt: 'Teks alternatif sampul',
  name: 'Nama', description: 'Deskripsi', notes: 'Catatan untuk editor',
};
// Urutan = urutan tampil kolom di Editor.
export const ARTICLE_FIELDS: FieldKey[] = ['title', 'slug', 'category', 'excerpt', 'content', 'tags', 'author', 'seo_title', 'seo_description', 'sources', 'cover_alt', 'notes'];
export const SEO_FIELDS: FieldKey[] = ['excerpt', 'seo_title', 'seo_description', 'tags', 'cover_alt', 'notes'];
export const CATEGORY_FIELDS: FieldKey[] = ['name', 'slug', 'description', 'seo_title', 'seo_description'];

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '');
// Nama lain yang masih diterima bila AI menulis label sedikit berbeda.
const ALIAS: Record<FieldKey, string[]> = {
  title: ['judulartikel'], slug: [], category: [], excerpt: ['ringkasan', 'excerpt', 'kutipansingkat'], content: ['isiartikel', 'konten'], tags: ['tags'], author: [],
  seo_title: ['seotitle'], seo_description: ['deskripsiseo', 'seodescription', 'metadeskripsi'], sources: ['sumber', 'sumberdanreferensi', 'referensi'],
  cover_alt: ['altsampul', 'altsampulgambar'], name: ['namakategori'], description: [], notes: ['catatan'],
};
const KEYS = new Map<string, FieldKey>();
for (const k of Object.keys(LABEL) as FieldKey[]) { KEYS.set(norm(LABEL[k]), k); for (const a of ALIAS[k]) KEYS.set(a, k); }

export interface Parsed { fields: Partial<Record<FieldKey, string>>; skipped: FieldKey[]; unknown: string[] }

const HEAD = /^\s*@@\s*(.+?)\s*:?\s*$/;
const ONE_LINE: FieldKey[] = ['title', 'slug', 'category', 'excerpt', 'seo_title', 'seo_description', 'author', 'cover_alt', 'name', 'description'];

function clean(k: FieldKey, v: string): string {
  if (ONE_LINE.includes(k)) return v.replace(/\s+/g, ' ').trim();
  if (k === 'tags') return [...new Set(v.split(/[,\n]/).map(t => t.replace(/^[\s\-*•#]+/, '').trim()).filter(Boolean))].join(', ');
  if (k === 'sources') return v.split('\n').map(l => l.replace(/^\s*[-*•]\s+/, '').trim()).filter(Boolean).join('\n');
  return v.trim();
}

/** Baca balasan AI: satu blok (boleh berpagar ```markdown) berisi penanda `@@ Label` diikuti isi kolom. "-" = kolom kosong (dilewati). */
export function parseFields(src: string): Parsed {
  const lines = src.replace(/\r\n?/g, '\n').split('\n'), out: Parsed = { fields: {}, skipped: [], unknown: [] };
  const first = lines.findIndex(l => HEAD.test(l));
  if (first < 0) return out;
  let end = lines.length;
  // Pagar blok luar (```markdown … ```) dibuang; pagar kode DI DALAM kolom Isi tetap utuh.
  if (first > 0 && /^\s*`{3,}[\w-]*\s*$/.test(lines[first - 1])) {
    let e = lines.length - 1; while (e > first && !lines[e].trim()) e--;
    if (/^\s*`{3,}\s*$/.test(lines[e])) end = e;
  }
  let cur: { label: string; key: FieldKey | null; buf: string[] } | null = null;
  const flush = () => {
    if (!cur) return;
    const v = cur.buf.join('\n').trim();
    if (!cur.key) out.unknown.push(cur.label);
    else if (!v || v === '-') out.skipped.push(cur.key);
    else { const c = clean(cur.key, v); if (c) out.fields[cur.key] = c; else out.skipped.push(cur.key); }
  };
  for (let i = first; i < end; i++) {
    const m = HEAD.exec(lines[i]);
    if (m) { flush(); cur = { label: m[1], key: KEYS.get(norm(m[1])) ?? null, buf: [] }; } else cur!.buf.push(lines[i]);
  }
  flush();
  return out;
}

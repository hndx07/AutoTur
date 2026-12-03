import { useState } from 'react';
import { api, errMsg } from './api';
import { Status, useLoad } from './ui';

interface Audit { published: number; categories: number; sitemap_urls: number; issues: Record<string, number> }
const LBL: Record<string, string> = { no_meta_description: 'Tanpa meta description maupun ringkasan', no_excerpt: 'Tanpa ringkasan (excerpt)', no_cover: 'Tanpa gambar sampul', cover_without_alt: 'Sampul tanpa teks alternatif', title_too_long: 'Judul SEO lebih dari 65 karakter' };

export default function Seo() {
  const audit = useLoad(() => api<Audit>('seo/audit'), []), reds = useLoad(() => api<{ rows: { source_path: string; target_url: string; status_code: number; created_at: string }[] }>('redirects'), []);
  const [src, setSrc] = useState(''), [tgt, setTgt] = useState(''), [code, setCode] = useState(301), [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const add = async (e: React.FormEvent) => { e.preventDefault(); try { await api('redirects', { method: 'POST', json: { source_path: src, target_url: tgt, status_code: code } }); setSrc(''); setTgt(''); setMsg({ t: 'Redirect tersimpan.' }); reds.reload(); } catch (x) { setMsg({ t: errMsg(x), bad: true }); } };
  const del = async (s: string) => { if (!window.confirm(`Hapus redirect ${s}?`)) return; try { await api('redirects?source=' + encodeURIComponent(s), { method: 'DELETE' }); reds.reload(); } catch (x) { setMsg({ t: errMsg(x), bad: true }); } };
  return (
    <>
      <div className="ph-head"><div><h1>SEO &amp; Sitemap</h1><p className="dim">Audit konten terbit, redirect, dan berkas penemuan.</p></div></div>
      <Status err={audit.err} loading={audit.loading && !audit.data} />
      {audit.data && <section className="card2"><h2>Audit konten terbit</h2><p className="dim">{audit.data.published} artikel terbit · {audit.data.categories} kategori · ± {audit.data.sitemap_urls} URL di sitemap</p>
        <ul className="plain">{Object.entries(audit.data.issues).map(([k, n]) => <li key={k}><span>{LBL[k] || k}</span><span className={`pill ${n ? 'scheduled' : 'published'}`}>{n ? `${n} perlu perbaikan` : 'Baik'}</span></li>)}</ul>
        <p className="dim">Status indeks Google tidak dapat dibaca dari sini; periksa di Google Search Console setelah sitemap dikirim.</p></section>}
      <section className="card2"><h2>Berkas penemuan</h2><ul className="plain"><li><a href="/sitemap.xml" target="_blank" rel="noopener noreferrer">/sitemap.xml</a></li><li><a href="/sitemap-articles.xml" target="_blank" rel="noopener noreferrer">/sitemap-articles.xml</a></li><li><a href="/sitemap-categories.xml" target="_blank" rel="noopener noreferrer">/sitemap-categories.xml</a></li><li><a href="/robots.txt" target="_blank" rel="noopener noreferrer">/robots.txt</a></li><li><a href="/feed.xml" target="_blank" rel="noopener noreferrer">/feed.xml</a></li></ul>
        <p className="dim">Sitemap dibuat dinamis dari artikel berstatus terbit; draft, terjadwal, dan arsip tidak masuk.</p></section>
      <section className="card2"><h2>Redirect</h2>{msg && <p className={msg.bad ? 'err' : 'ok'}>{msg.t}</p>}
        <form className="filters" onSubmit={add}><input required placeholder="/path-lama/" value={src} onChange={e => setSrc(e.target.value)} aria-label="Path asal" /><input required placeholder="/path-baru/ atau https://…" value={tgt} onChange={e => setTgt(e.target.value)} aria-label="Tujuan" />
          <select value={code} onChange={e => setCode(Number(e.target.value))} aria-label="Kode"><option value={301}>301 permanen</option><option value={302}>302 sementara</option></select><button>Tambah</button></form>
        <Status err={reds.err} loading={reds.loading && !reds.data} />
        {reds.data && (reds.data.rows.length ? <div className="tbl-w"><table><thead><tr><th>Dari</th><th>Ke</th><th>Kode</th><th /></tr></thead><tbody>{reds.data.rows.map(r => <tr key={r.source_path}><td>{r.source_path}</td><td className="wrapt">{r.target_url}</td><td>{r.status_code}</td><td className="act"><button className="g danger" onClick={() => del(r.source_path)}>Hapus</button></td></tr>)}</tbody></table></div> : <p className="empty">Belum ada redirect. Redirect 301 dibuat otomatis saat slug artikel atau kategori yang sudah tayang diubah.</p>)}</section>
    </>
  );
}

import { useState } from 'react';
import { api, errMsg } from './api';
import { Pager, Status, useLoad } from './ui';
import { STATUSES, STATUS_LABEL, type ArticleListItem, type Category } from '../../../shared/types';
import { fmtDate } from '../../../shared/text';

type Page = { rows: ArticleListItem[]; total: number; page: number; per: number };
export default function Articles({ onEdit, onNew }: { onEdit: (id: string) => void; onNew: () => void }) {
  const [page, setPage] = useState(1), [status, setStatus] = useState(''), [cat, setCat] = useState(''), [q, setQ] = useState(''), [qq, setQq] = useState(''), [msg, setMsg] = useState('');
  const cats = useLoad(() => api<{ rows: Category[] }>('categories'), []);
  const { data, err, loading, reload } = useLoad(() => api<Page>(`articles?page=${page}&status=${status}&category=${cat}&q=${encodeURIComponent(qq)}`), [page, status, cat, qq]);
  const del = async (a: ArticleListItem) => {
    if (!window.confirm(`Hapus artikel “${a.title}” secara permanen?`)) return;
    try { await api('articles/' + a.id, { method: 'DELETE' }); setMsg('Artikel dihapus.'); reload(); } catch (e) { setMsg(errMsg(e)); }
  };
  return (
    <>
      <div className="ph-head"><div><h1>Artikel</h1><p className="dim">Draft, jadwal, terbit, dan arsip.</p></div><button onClick={onNew}>+ Artikel baru</button></div>
      <form className="filters" onSubmit={e => { e.preventDefault(); setPage(1); setQq(q); }}>
        <input type="search" placeholder="Cari judul atau slug…" value={q} onChange={e => setQ(e.target.value)} aria-label="Cari artikel" />
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} aria-label="Status"><option value="">Semua status</option>{STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
        <select value={cat} onChange={e => { setCat(e.target.value); setPage(1); }} aria-label="Kategori"><option value="">Semua kategori</option>{cats.data?.rows.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <button className="g">Cari</button>
      </form>
      {msg && <p className="ok" role="status">{msg}</p>}<Status err={err} loading={loading && !data} />
      {data && (data.rows.length ? <div className="tbl-w"><table><thead><tr><th>Judul</th><th>Kategori</th><th>Status</th><th>Diperbarui</th><th /></tr></thead><tbody>
        {data.rows.map(a => <tr key={a.id}><td><button className="lnk" onClick={() => onEdit(a.id)}>{a.title}</button><small className="dim block">/{a.category_slug}/{a.slug}/</small></td><td>{a.category_name}</td>
          <td><span className={`pill ${a.status}`}>{STATUS_LABEL[a.status]}</span>{a.status === 'scheduled' && <small className="dim block">{fmtDate(a.published_at, true)}</small>}</td><td>{fmtDate(a.updated_at, true)}</td>
          <td className="act">{a.status === 'published' && <a className="g btn-s" href={`/${a.category_slug}/${a.slug}/`} target="_blank" rel="noopener noreferrer">Lihat</a>}<button className="g" onClick={() => onEdit(a.id)}>Edit</button><button className="g danger" onClick={() => del(a)}>Hapus</button></td></tr>)}
      </tbody></table></div> : <p className="empty">Tidak ada artikel{status || cat || qq ? ' yang cocok dengan filter' : ''}.</p>)}
      {data && <Pager page={data.page} total={data.total} per={data.per} onPage={setPage} />}
    </>
  );
}

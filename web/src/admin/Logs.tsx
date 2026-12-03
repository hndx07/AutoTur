import { useState } from 'react';
import { api } from './api';
import { ACTION, ENTITY, Pager, Status, useLoad } from './ui';
import { fmtDate } from '../../../shared/text';

interface L { id: number; action: string; entity_type: string; entity_id: string | null; outcome: string; metadata: string | null; created_at: string }
export default function Logs() {
  const [page, setPage] = useState(1);
  const { data, err, loading } = useLoad(() => api<{ rows: L[]; total: number; page: number; per: number }>('logs?page=' + page), [page]);
  const meta = (m: string | null) => { if (!m) return ''; try { const o = JSON.parse(m) as Record<string, unknown>; return Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(' · '); } catch { return ''; } };
  return (<><div className="ph-head"><div><h1>Log Aktivitas</h1><p className="dim">Login, perubahan konten, publikasi, SEO, penghapusan, dan pengaturan.</p></div></div>
    <Status err={err} loading={loading && !data} />
    {data && (data.rows.length ? <div className="tbl-w"><table><thead><tr><th>Waktu (WIB)</th><th>Aksi</th><th>Objek</th><th>Hasil</th><th>Rincian</th></tr></thead><tbody>{data.rows.map(r => <tr key={r.id}><td>{fmtDate(r.created_at, true)}</td><td>{ACTION[r.action] || r.action}</td><td>{ENTITY[r.entity_type] || r.entity_type}</td><td><span className={`pill ${r.outcome === 'success' ? 'published' : 'archived'}`}>{r.outcome === 'success' ? 'Berhasil' : 'Gagal'}</span></td><td className="wrapt dim">{meta(r.metadata)}</td></tr>)}</tbody></table></div> : <p className="empty">Belum ada aktivitas.</p>)}
    {data && <Pager page={data.page} total={data.total} per={data.per} onPage={setPage} />}</>);
}

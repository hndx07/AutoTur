import { useRef, useState } from 'react';
import { api, errMsg, upload } from './api';
import { Modal, Pager, Status, fmtBytes, useLoad } from './ui';
import StorageCard from './Storage';
import type { MediaRow } from '../../../shared/types';
import { fmtDateShort } from '../../../shared/text';

type Page = { rows: MediaRow[]; total: number; page: number; per: number };
const kb = fmtBytes;
export const thumb = (m: { object_key: string }) => `/media/${m.object_key}?w=320`;

export function Uploader({ onDone, alt = '' }: { onDone: (m: MediaRow) => void; alt?: string }) {
  const ref = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const pick = async (files: FileList | null) => {
    if (!files?.length) return; setBusy(true); setErr(''); setInfo('');
    let before = 0, after = 0;
    try { for (const f of Array.from(files)) { const m = await upload(f, alt); before += f.size; after += m.size_bytes; onDone(m); } if (before > after) setInfo(`Dikompres otomatis: ${fmtBytes(before)} → ${fmtBytes(after)} (hemat ${fmtBytes(before - after)}).`); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); if (ref.current) ref.current.value = ''; }
  };
  return <div className="upl"><input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={e => pick(e.target.files)} /><button disabled={busy} onClick={() => ref.current?.click()}>{busy ? 'Mengunggah…' : '+ Unggah gambar'}</button><span className="dim"> PNG, JPG, WebP, GIF · otomatis dikecilkan ke WebP ≤ 1920 px · GIF maks 3 MB</span>{info && <p className="ok" role="status">{info}</p>}{err && <p className="err" role="alert">{err}</p>}</div>;
}

export function MediaPicker({ onPick, onClose }: { onPick: (m: MediaRow) => void; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const { data, err, loading, reload } = useLoad(() => api<Page>('media?page=' + page), [page]);
  return <Modal title="Pilih gambar" onClose={onClose} wide><Uploader onDone={() => { setPage(1); reload(); }} />
    <Status err={err} loading={loading && !data} />
    {data && (data.rows.length ? <div className="mgrid">{data.rows.map(m => <button key={m.id} className="mitem" onClick={() => onPick(m)} title={m.alt_text || m.object_key}><img src={thumb(m)} alt={m.alt_text} loading="lazy" onError={e => ((e.target as HTMLImageElement).style.visibility = 'hidden')} /><small>{m.alt_text || '(tanpa alt)'}</small></button>)}</div> : <p className="empty">Belum ada media. Unggah gambar pertama.</p>)}
    {data && <Pager page={data.page} total={data.total} per={data.per} onPage={setPage} />}</Modal>;
}

export default function MediaLibrary() {
  const [page, setPage] = useState(1), [sel, setSel] = useState<MediaRow | null>(null), [msg, setMsg] = useState('');
  const { data, err, loading, reload } = useLoad(() => api<Page>('media?page=' + page), [page]);
  const save = async () => {
    if (!sel) return;
    try { await api('media/' + sel.id, { method: 'PUT', json: { alt_text: sel.alt_text, caption: sel.caption, credit: sel.credit || '', is_public: sel.is_public } }); setMsg('Tersimpan.'); setSel(null); reload(); } catch (e) { setMsg(errMsg(e)); }
  };
  const del = async (m: MediaRow) => {
    if (!window.confirm('Hapus gambar ini secara permanen?')) return;
    try { await api('media/' + m.id, { method: 'DELETE' }); setSel(null); setMsg('Media dihapus.'); reload(); } catch (e) { setMsg(errMsg(e)); }
  };
  const cleanup = async () => {
    if (!window.confirm('Hapus SEMUA media yang tidak dipakai artikel mana pun?')) return;
    try { const r = await api<{ removed: number }>('media/cleanup', { method: 'POST' }); setMsg(`${r.removed} media tak terpakai dihapus.`); reload(); } catch (e) { setMsg(errMsg(e)); }
  };
  return (
    <>
      <div className="ph-head"><div><h1>Media Library</h1><p className="dim">Unggahan disimpan di Cloudflare R2. Isi teks alternatif untuk aksesibilitas dan SEO.</p></div><button className="g" onClick={cleanup}>Bersihkan media tak terpakai</button></div>
      <StorageCard onChange={reload} /><Uploader onDone={() => { setPage(1); reload(); }} />{msg && <p className="ok" role="status">{msg}</p>}<Status err={err} loading={loading && !data} />
      {data && (data.rows.length ? <div className="mgrid big">{data.rows.map(m => <button key={m.id} className="mitem" onClick={() => setSel({ ...m })}><img src={thumb(m)} alt={m.alt_text} loading="lazy" onError={e => ((e.target as HTMLImageElement).style.visibility = 'hidden')} /><small>{m.alt_text || '(tanpa alt)'}</small><small className="dim">{m.width && m.height ? `${m.width}×${m.height} · ` : ''}{kb(m.size_bytes)} · dipakai {m.used_in ?? 0}×{m.is_public ? '' : ' · privat'}</small></button>)}</div> : <p className="empty">Belum ada media.</p>)}
      {data && <Pager page={data.page} total={data.total} per={data.per} onPage={setPage} />}
      {sel && <Modal title="Detail media" onClose={() => setSel(null)}>
        <img className="mprev" src={`/media/${sel.object_key}?w=640`} alt={sel.alt_text} />
        <p className="dim">Diunggah {fmtDateShort(sel.created_at)} · {sel.mime_type} · {kb(sel.size_bytes)}</p>
        <label>Teks alternatif (alt)<input value={sel.alt_text} maxLength={200} onChange={e => setSel({ ...sel, alt_text: e.target.value })} /></label>
        <label>Keterangan (caption)<input value={sel.caption} maxLength={300} onChange={e => setSel({ ...sel, caption: e.target.value })} /></label>
        <label>Atribusi (fotografer / sumber / lisensi)<input value={sel.credit || ''} maxLength={200} onChange={e => setSel({ ...sel, credit: e.target.value })} /></label>
        <label className="chk"><input type="checkbox" checked={!!sel.is_public} onChange={e => setSel({ ...sel, is_public: e.target.checked ? 1 : 0 })} />Dapat diakses publik</label>
        <label>Tempel di artikel (Markdown)<input readOnly value={`![${sel.alt_text}](/media/${sel.object_key})`} onFocus={e => e.target.select()} /></label>
        <div className="row"><button onClick={save}>Simpan</button><button className="g danger" onClick={() => del(sel)}>Hapus</button></div>
      </Modal>}
    </>
  );
}

import { useEffect, useState } from 'react';
import { api, errMsg } from './api';
import { Modal, Status, fmtNum, useLoad } from './ui';

interface Ev { id: string; year_label: string; title: string; body: string; sort_order: number }
interface Data { title: string; intro: string; events: Ev[]; popular: { id: string; title: string; path: string; views: number }[] }
const BLANK: Ev = { id: '', year_label: '', title: '', body: '', sort_order: 0 };

// Tab "Sejarah Otomotif": judul & pengantar halaman /sejarah/, tonggak linimasa, dan pratinjau 10 artikel terpopuler yang tampil di slider beranda.
export default function History() {
  const d = useLoad(() => api<Data>('history'), []);
  const [title, setTitle] = useState(''), [intro, setIntro] = useState(''), [edit, setEdit] = useState<Ev | null>(null), [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  useEffect(() => { if (d.data) { setTitle(d.data.title); setIntro(d.data.intro); } }, [d.data]);
  const ok = (t: string) => setMsg({ t }), bad = (e: unknown) => setMsg({ t: errMsg(e), bad: true });
  const saveIntro = async () => { try { await api('history', { method: 'PUT', json: { title, intro } }); ok('Judul dan pengantar tersimpan.'); d.reload(); } catch (e) { bad(e); } };
  const saveEv = async () => {
    if (!edit) return;
    try { await api(edit.id ? 'history/events/' + edit.id : 'history/events', { method: edit.id ? 'PUT' : 'POST', json: edit }); ok('Tonggak tersimpan.'); setEdit(null); d.reload(); } catch (e) { bad(e); }
  };
  const del = async (e: Ev) => { if (!window.confirm(`Hapus tonggak “${e.year_label} — ${e.title}”?`)) return; try { await api('history/events/' + e.id, { method: 'DELETE' }); ok('Tonggak dihapus.'); d.reload(); } catch (x) { bad(x); } };
  const nextOrder = () => (d.data?.events.reduce((m, e) => Math.max(m, e.sort_order), 0) ?? 0) + 10;
  return (
    <>
      <div className="ph-head"><div><h1>Sejarah Otomotif</h1><p className="dim">Mengatur halaman <a href="/sejarah/" target="_blank" rel="noopener noreferrer">/sejarah/</a>: judul, pengantar, dan linimasa tonggak. Artikelnya ditulis di tab Artikel dengan kategori berslug <code>sejarah</code>.</p></div></div>
      {msg && <p className={msg.bad ? 'err' : 'ok'} role={msg.bad ? 'alert' : 'status'}>{msg.t}</p>}
      <Status err={d.err} loading={d.loading && !d.data} />
      {d.data && <>
        <section className="card2 form"><h2>Judul &amp; pengantar</h2>
          <label>Judul halaman<input value={title} maxLength={80} onChange={e => setTitle(e.target.value)} /></label>
          <label>Pengantar (tampil di halaman sejarah dan di beranda)<textarea rows={3} maxLength={400} value={intro} onChange={e => setIntro(e.target.value)} /></label>
          <div className="row"><button onClick={saveIntro} disabled={!title.trim()}>Simpan</button></div></section>
        <section className="card2"><div className="row" style={{ justifyContent: 'space-between' }}><h2>Linimasa tonggak</h2><button onClick={() => setEdit({ ...BLANK, sort_order: nextOrder() })}>+ Tonggak</button></div>
          {d.data.events.length ? <div className="tbl-w"><table><thead><tr><th>Urutan</th><th>Tahun</th><th>Judul &amp; keterangan</th><th /></tr></thead><tbody>{d.data.events.map(e => <tr key={e.id}><td>{e.sort_order}</td><td><b>{e.year_label}</b></td><td><b>{e.title}</b><small className="dim block">{e.body}</small></td>
            <td className="act"><button className="g" onClick={() => setEdit({ ...e })}>Edit</button><button className="g danger" onClick={() => del(e)}>Hapus</button></td></tr>)}</tbody></table></div>
            : <p className="dim">Belum ada tonggak. Halaman publik memakai isi bawaan sampai Anda menambahkan tonggak sendiri.</p>}
          <p className="dim">Tonggak diurutkan dari angka urutan terkecil. Beri jarak (10, 20, 30…) agar mudah menyisipkan tonggak baru.</p></section>
        <section className="card2"><h2>10 artikel terpopuler di slider beranda</h2>
          {d.data.popular.length ? <ol className="plain">{d.data.popular.map(p => <li key={p.id}><a href={p.path} target="_blank" rel="noopener noreferrer">{p.title}</a><span className="dim">{fmtNum(p.views)} tayangan</span></li>)}</ol>
            : <p className="dim">Belum ada artikel terbit berkategori <code>sejarah</code>. Slider akan muncul di beranda setelah ada.</p>}
          <p className="dim">Urutan dihitung otomatis dari total tayangan (statistik pengunjung); artikel dengan tayangan sama diurutkan dari yang terbaru.</p></section>
      </>}
      {edit && <Modal title={edit.id ? 'Edit tonggak' : 'Tonggak baru'} onClose={() => setEdit(null)}>
        <label>Tahun / periode<input value={edit.year_label} maxLength={20} placeholder="1886 atau 2020-an" onChange={e => setEdit({ ...edit, year_label: e.target.value })} /></label>
        <label>Judul<input value={edit.title} maxLength={120} onChange={e => setEdit({ ...edit, title: e.target.value })} /></label>
        <label>Keterangan<textarea rows={4} maxLength={600} value={edit.body} onChange={e => setEdit({ ...edit, body: e.target.value })} /></label>
        <label>Urutan<input type="number" min={0} max={9999} value={edit.sort_order} onChange={e => setEdit({ ...edit, sort_order: Number(e.target.value) })} /></label>
        <div className="row"><button onClick={saveEv} disabled={!edit.year_label.trim() || !edit.title.trim()}>Simpan</button><button className="g" onClick={() => setEdit(null)}>Batal</button></div></Modal>}
    </>
  );
}

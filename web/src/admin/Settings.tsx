import { useEffect, useState } from 'react';
import { api, errMsg } from './api';
import { Status, useLoad } from './ui';

const FIELDS: [string, string, string?][] = [['site_name', 'Nama situs'], ['tagline', 'Slogan'], ['description', 'Deskripsi situs (meta description beranda)', 'area'], ['editor_name', 'Nama penulis bawaan'], ['contact_email', 'Email kontak redaksi'],
  ['social_instagram', 'Instagram (URL https://)'], ['social_facebook', 'Facebook (URL https://)'], ['social_youtube', 'YouTube (URL https://)'], ['social_tiktok', 'TikTok (URL https://)'], ['social_x', 'X (URL https://)'],
  ['ads_enabled', 'Tampilkan iklan Google AdSense', 'bool'], ['ads_client', 'ID penerbit AdSense (ca-pub-…)'], ['ads_slot_home', 'ID unit iklan: beranda & kategori (angka)'], ['ads_slot_article', 'ID unit iklan: artikel (angka)']];
export default function Settings() {
  const { data, err, loading } = useLoad(() => api<Record<string, string>>('settings'), []);
  const [f, setF] = useState<Record<string, string>>({}), [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  useEffect(() => { if (data) setF(data); }, [data]);
  const save = async (e: React.FormEvent) => { e.preventDefault(); try { await api('settings', { method: 'PUT', json: f }); window.dispatchEvent(new CustomEvent('sitename', { detail: f.site_name })); setMsg({ t: 'Pengaturan tersimpan.' }); } catch (x) { setMsg({ t: errMsg(x), bad: true }); } };
  return (<><div className="ph-head"><div><h1>Pengaturan</h1><p className="dim">Identitas dan kontak yang tampil di situs publik. Rahasia (kunci, token) tidak disimpan di sini.</p></div></div>
    <Status err={err} loading={loading && !data} />
    {data && <form className="card2 form" onSubmit={save}>{FIELDS.map(([k, l, t]) => t === 'bool' ? <label key={k} className="row"><input type="checkbox" checked={f[k] === '1'} onChange={e => setF({ ...f, [k]: e.target.checked ? '1' : '0' })} /> {l}</label> : <label key={k}>{l}{t === 'area' ? <textarea rows={3} maxLength={300} value={f[k] || ''} onChange={e => setF({ ...f, [k]: e.target.value })} /> : <input value={f[k] || ''} maxLength={160} onChange={e => setF({ ...f, [k]: e.target.value })} />}</label>)}
      {msg && <p className={msg.bad ? 'err' : 'ok'} role={msg.bad ? 'alert' : 'status'}>{msg.t}</p>}<div className="row"><button>Simpan</button></div></form>}</>);
}

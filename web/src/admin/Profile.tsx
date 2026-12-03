import { useState } from 'react';
import { authApi } from './api';
import { useLoad } from './ui';
import { fmtDate } from '../../../shared/text';

export default function Profile({ me, onLogout }: { me: { email: string; name: string }; onLogout: () => void }) {
  const [cur, setCur] = useState(''), [nw, setNw] = useState(''), [rev, setRev] = useState(true), [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null), [busy, setBusy] = useState(false);
  const ss = useLoad(async () => (await authApi.sessions()).data ?? [], []);
  const change = async (e: React.FormEvent) => {
    e.preventDefault(); if (nw.length < 12) { setMsg({ t: 'Password baru minimal 12 karakter.', bad: true }); return; }
    setBusy(true); const r = await authApi.changePassword(cur, nw, rev); setBusy(false);
    if (r.ok) { setCur(''); setNw(''); setMsg({ t: 'Password diganti.' }); ss.reload(); } else setMsg({ t: 'Gagal: periksa password saat ini dan panjang password baru.', bad: true });
  };
  const revoke = async (t: string) => { await authApi.revoke(t); ss.reload(); };
  return (<><div className="ph-head"><div><h1>Profil Admin</h1><p className="dim">{me.name} · {me.email}</p></div><button className="g" onClick={onLogout}>Keluar</button></div>
    <form className="card2 form" onSubmit={change}><h2>Ganti password</h2>
      <label>Password saat ini<input type="password" autoComplete="current-password" required value={cur} onChange={e => setCur(e.target.value)} /></label>
      <label>Password baru (min. 12 karakter)<input type="password" autoComplete="new-password" required minLength={12} value={nw} onChange={e => setNw(e.target.value)} /></label>
      <label className="chk"><input type="checkbox" checked={rev} onChange={e => setRev(e.target.checked)} />Keluarkan perangkat lain</label>
      {msg && <p className={msg.bad ? 'err' : 'ok'} role={msg.bad ? 'alert' : 'status'}>{msg.t}</p>}<div className="row"><button disabled={busy}>Ganti password</button></div></form>
    <section className="card2"><h2>Sesi aktif</h2>{ss.data && ss.data.length ? <ul className="plain">{ss.data.map(s => <li key={s.id}><span>{(s.userAgent || 'Perangkat tidak dikenal').slice(0, 70)}<small className="dim block">Masuk {fmtDate(s.createdAt, true)} · berakhir {fmtDate(s.expiresAt)}</small></span><button className="g" onClick={() => revoke(s.token)}>Cabut</button></li>)}</ul> : <p className="dim">Memuat…</p>}
      <button className="g" onClick={async () => { await authApi.revokeOthers(); ss.reload(); }}>Cabut semua sesi lain</button></section>
    <section className="card2"><h2>Verifikasi 2 langkah (MFA)</h2><p className="dim">Belum diaktifkan. Keputusan terbuka dalam rencana: aktifkan plugin twoFactor Better Auth hanya setelah diuji pada deployment Worker.</p></section></>);
}

import { useState } from 'react';
import { authApi } from './api';
import { Mark } from './icons';

export default function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await authApi.login(email.trim(), pw);
      if (r.ok) onDone();
      else setErr(r.status === 429 ? 'Terlalu banyak percobaan. Tunggu semenit.' : 'Email atau password salah.'); // pesan generik
    } catch { setErr('Tidak dapat terhubung ke server.'); } finally { setBusy(false); }
  };
  return (
    <main className="solo"><form className="login" onSubmit={submit}>
      <div className="lg-brand"><Mark h={28} /><b>ototech<span>pedia</span></b></div>
      <h1>Ruang Editor</h1><p className="dim">Masuk untuk mengelola konten.</p>
      <label>Email<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Password<input type="password" autoComplete="current-password" required value={pw} onChange={e => setPw(e.target.value)} /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
    </form></main>
  );
}

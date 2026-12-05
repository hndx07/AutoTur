// Keamanan & Akses: identitas administrator dari Cloudflare Access (sama seperti halaman Keamanan di Rutusmaps).
// Password, MFA, masa sesi, dan pencabutan sesi dikelola Cloudflare Zero Trust, bukan dari panel ini.
import { fmtDate } from '../../../shared/text';

export type Me = {
  id: string; email: string; name: string; role?: string;
  session?: { issued_at: string | null; expires_at: string | null; ip: string; user_agent: string };
  mfa?: { enabled: boolean; required: boolean; aal: string };
};
const fdt = (s?: string | null) => (s ? fmtDate(s, true) : '–');

export default function Profile({ me }: { me: Me }) {
  return (<>
    <div className="ph-head"><div><h1>Keamanan &amp; Akses</h1><p className="dim">Login admin dikelola oleh Cloudflare Access.</p></div></div>
    <section className="card2"><h2>Identitas administrator</h2>
      <ul className="plain">
        <li><span><b>{me.email}</b><small className="dim block">Identitas terverifikasi oleh Cloudflare Access</small></span><span className="pill published">Terverifikasi</span></li>
        <li><span>Peran aplikasi</span><small className="dim">Administrator</small></li>
        <li><span>Login / sesi diterbitkan</span><small className="dim">{fdt(me.session?.issued_at)}</small></li>
        <li><span>Sesi berakhir</span><small className="dim">{fdt(me.session?.expires_at)}</small></li>
        <li><span>IP / perangkat</span><small className="dim wrapt" title={me.session?.user_agent}>{me.session?.ip || '–'} · {(me.session?.user_agent || '–').slice(0, 70)}</small></li>
      </ul>
      <p className="dim" style={{ marginTop: 12 }}>Login, verifikasi dua langkah (MFA), masa sesi, dan pencabutan sesi dikelola melalui Cloudflare Zero Trust. Perubahan email yang diizinkan dilakukan pada policy aplikasi Access, bukan dari panel ini.</p>
      <p className="dim">Untuk mengakhiri sesi, gunakan tombol Keluar di kanan atas.</p>
    </section>
  </>);
}

import { useState } from 'react';
import { api, errMsg } from './api';
import { Status, fmtBytes, fmtNum, useLoad } from './ui';
import { Bars } from './Charts';
import { Icon } from './icons';

interface Sum {
  totals: { count: number; bytes: number; avg: number; max: number }; quota_bytes: number;
  by_type: { mime: string; count: number; bytes: number }[]; unused: { count: number; bytes: number };
  optimizable: { count: number; bytes: number; images_binding: boolean };
  largest: { id: string; object_key: string; mime_type: string; size_bytes: number; width: number | null; height: number | null; alt_text: string; used: number }[];
  monthly: { month: string; count: number; bytes: number }[]; last_30d: { count: number; bytes: number };
  r2: { objects: number; bytes: number; orphans: { count: number; bytes: number } } | null;
  policy: { max_edge: number; quality: number; max_upload: number; max_gif: number };
}
const TYPE: Record<string, string> = { 'image/webp': 'WebP', 'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/gif': 'GIF' };
const monthLabel = (m: string) => new Date(m + '-01T00:00:00Z').toLocaleDateString('id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Analitik penggunaan storage R2 untuk Dashboard & Media Library: kuota, jenis berkas, file terbesar, potensi hemat, file tak terpakai, sinkron R2. */
export default function StorageCard({ onChange }: { onChange?: () => void }) {
  const [scan, setScan] = useState(0), [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), [bad, setBad] = useState('');
  const { data: d, err, loading, reload } = useLoad(() => api<Sum>('storage' + (scan ? '?scan=1' : '')), [scan]);
  const done = (m: string) => { setMsg(m); setBad(''); reload(); onChange?.(); };
  const fail = (e: unknown) => { setBad(errMsg(e)); setMsg(''); };

  const optimizeAll = async () => {
    if (!window.confirm('Optimalkan gambar lama? Gambar besar diubah ke WebP ≤ 1920 px, alamat berkas berganti dan referensi di artikel diperbarui otomatis. Proses bertahap, jangan tutup halaman.')) return;
    setBusy('opt'); setBad(''); let after = '', n = 0, saved = 0;
    try {
      for (let i = 0; i < 300; i++) {
        const r = await api<{ processed: number; saved_bytes: number; next: string; done: boolean }>('media/optimize?after=' + encodeURIComponent(after), { method: 'POST' });
        n += r.processed; saved += r.saved_bytes; setMsg(`Mengoptimalkan… ${n} gambar selesai, hemat ${fmtBytes(saved)}`);
        if (r.done) break; after = r.next;
      }
      done(`Selesai: ${n} gambar dioptimalkan, hemat ${fmtBytes(saved)}.`);
    } catch (e) { fail(e); reload(); } finally { setBusy(''); }
  };
  const cleanup = async (r2: boolean) => {
    if (!window.confirm(r2 ? 'Hapus objek R2 yatim (tidak tercatat di database)?' : 'Hapus SEMUA media yang tidak dipakai artikel mana pun?')) return;
    setBusy('clean');
    try { const r = await api<{ removed: number; bytes: number; r2_orphans_removed: number }>('media/cleanup' + (r2 ? '?r2=1' : ''), { method: 'POST' }); done(`${r.removed} media tak terpakai (${fmtBytes(r.bytes)}) dan ${r.r2_orphans_removed} objek yatim dihapus.`); }
    catch (e) { fail(e); } finally { setBusy(''); }
  };

  if (!d) return <section className="card2 stor"><h2><Icon n="image" />Penggunaan Storage</h2><Status err={err} loading={loading} /></section>;
  const used = d.r2 ? d.r2.bytes : d.totals.bytes, pct = Math.min(100, (used / d.quota_bytes) * 100), lvl = pct >= 90 ? ' crit' : pct >= 70 ? ' warn' : '';
  const est = Math.round(d.optimizable.bytes * 0.5);
  return (
    <section className="card2 stor">
      <h2><Icon n="image" />Penggunaan Storage (Cloudflare R2)</h2>
      <div className="bl"><span>{fmtBytes(used)} dari {fmtBytes(d.quota_bytes)} kuota gratis</span><b>{pct < 0.1 && used > 0 ? '<0,1' : pct.toFixed(1).replace('.', ',')}%</b></div>
      <div className={'pbar' + lvl} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Pemakaian storage"><i style={{ width: `${Math.max(pct, used > 0 ? 1 : 0)}%` }} /></div>
      <small className="dim">{d.r2 ? 'Ukuran nyata dari isi bucket R2 (hasil pindai).' : 'Dihitung dari catatan database (cepat). Klik “Cek sinkron R2” untuk ukuran nyata.'}</small>
      <div className="mini">
        <div><small>Jumlah gambar</small><b>{fmtNum(d.totals.count)}</b></div>
        <div><small>Rata-rata / gambar</small><b>{fmtBytes(d.totals.avg)}</b></div>
        <div><small>Terbesar</small><b>{fmtBytes(d.totals.max)}</b></div>
        <div><small>Unggahan 30 hari</small><b>{fmtBytes(d.last_30d.bytes)}</b><small>{d.last_30d.count} gambar</small></div>
      </div>
      {msg && <p className="ok" role="status">{msg}</p>}{bad && <p className="err" role="alert">{bad}</p>}
      <div className="tip"><span><b>{d.optimizable.count}</b> gambar bisa dioptimalkan ({fmtBytes(d.optimizable.bytes)}){d.optimizable.count > 0 && <> · perkiraan hemat ±{fmtBytes(est)}</>}</span>
        <button className="g" disabled={!!busy || !d.optimizable.count || !d.optimizable.images_binding} onClick={optimizeAll}>{busy === 'opt' ? 'Memproses…' : 'Optimalkan gambar lama'}</button></div>
      {!d.optimizable.images_binding && <p className="note2">Binding <code>IMAGES</code> belum aktif; optimasi gambar lama dan resize di server tidak tersedia (unggahan baru tetap dikompres di browser).</p>}
      <div className="tip"><span><b>{d.unused.count}</b> gambar tidak dipakai artikel ({fmtBytes(d.unused.bytes)})</span>
        <button className="g" disabled={!!busy || !d.unused.count} onClick={() => cleanup(false)}>Bersihkan</button></div>
      <div className="tip"><span>{d.r2 ? <>Bucket: <b>{fmtNum(d.r2.objects)}</b> objek · {d.r2.orphans.count} yatim ({fmtBytes(d.r2.orphans.bytes)})</> : 'Bandingkan catatan database dengan isi bucket R2 sebenarnya.'}</span>
        <span className="row">{d.r2 && d.r2.orphans.count > 0 && <button className="g danger" disabled={!!busy} onClick={() => cleanup(true)}>Hapus yatim</button>}<button className="g" disabled={!!busy || loading} onClick={() => setScan(x => x + 1)}>{loading ? 'Memindai…' : 'Cek sinkron R2'}</button></span></div>
      <div className="cols">
        <div><h3>Per jenis berkas</h3><Bars unit="byte" rows={d.by_type.map(t => ({ label: `${TYPE[t.mime] || t.mime} · ${t.count} file · ${fmtBytes(t.bytes)}`, value: t.bytes, pct: d.totals.bytes ? Math.round((t.bytes / d.totals.bytes) * 1000) / 10 : 0 }))} /></div>
        <div><h3>Penambahan per bulan</h3>{d.monthly.length ? <ul className="plain">{d.monthly.map(m => <li key={m.month}><span>{monthLabel(m.month)}</span><b>{fmtBytes(m.bytes)}</b><small className="dim">{m.count} gambar</small></li>)}</ul> : <p className="dim">Belum ada data.</p>}</div>
      </div>
      <h3>5 gambar terbesar</h3>
      {d.largest.length ? <ul className="plain">{d.largest.map(m => <li key={m.id}><span>{m.alt_text || m.object_key.replace('uploads/', '')}<small className="dim block">{TYPE[m.mime_type] || m.mime_type}{m.width && m.height ? ` · ${m.width}×${m.height}` : ''}{m.used ? '' : ' · tidak dipakai'}</small></span><b>{fmtBytes(m.size_bytes)}</b></li>)}</ul> : <p className="dim">Belum ada media.</p>}
      <details className="defs"><summary>Kebijakan hemat yang berlaku</summary><ul>
        <li>Browser admin mengecilkan gambar ke sisi terpanjang {d.policy.max_edge} px dan WebP sebelum diunggah; EXIF/GPS ikut terbuang.</li>
        <li>Worker menjadi jaring pengaman: berkas &gt; 300 KB atau &gt; {d.policy.max_edge} px dikonversi ke WebP (kualitas {d.policy.quality}) bila hasilnya lebih kecil.</li>
        <li>Batas unggah {fmtBytes(d.policy.max_upload)}; GIF maks {fmtBytes(d.policy.max_gif)}.</li>
        <li>Penyajian publik: WebP responsif 320/640/960/1280 px, di-cache 30 hari di edge dan browser.</li></ul></details>
    </section>
  );
}

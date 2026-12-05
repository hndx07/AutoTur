import { useState } from 'react';
import { api } from './api';
import { Bars, LineChart } from './Charts';
import { Status, delta, fmtNum, useLoad } from './ui';
import { wibDay, fmtDate } from '../../../shared/text';
import type { Category } from '../../../shared/types';

type T = { pageviews: number; visitors: number; sessions: number };
interface S { range: { from: string; to: string; days: number }; previous: { from: string; to: string } | null; filtered: boolean; totals: T; previousTotals: T | null; series: { day: string; pageviews: number; visitors: number; sessions: number }[]; previousSeries: S['series'] | null;
  sources: { source: string; sessions: number; pct: number }[]; referrers: { host: string; sessions: number }[]; pages: { path: string; title: string; pageviews: number }[]; devices: { device: string; visitors: number; pct: number }[];
  countries: { country: string; visitors: number }[] | null; countriesMin: number; updated_at: string | null; definitions: Record<string, string> }
const addDays = (d: string, n: number) => new Date(+new Date(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const PRESETS: [string, number][] = [['Hari ini', 0], ['7 hari', 6], ['30 hari', 29], ['90 hari', 89]];
const DEV: Record<string, string> = { mobile: 'Mobile', desktop: 'Desktop', tablet: 'Tablet' };
const CTY = (c: string) => { try { return new Intl.DisplayNames(['id'], { type: 'region' }).of(c) || c; } catch { return c; } };
type M = 'visitors' | 'pageviews' | 'sessions';
const ML: Record<M, string> = { visitors: 'Pengunjung', pageviews: 'Pageviews', sessions: 'Sesi' };

export default function Stats() {
  const today = wibDay();
  const [from, setFrom] = useState(addDays(today, -6)), [to, setTo] = useState(today), [cmp, setCmp] = useState(true), [cat, setCat] = useState(''), [path, setPath] = useState(''), [pathQ, setPathQ] = useState(''), [metric, setMetric] = useState<M>('visitors'), [preset, setPreset] = useState(6);
  const cats = useLoad(() => api<{ rows: Category[] }>('categories'), []);
  const { data: d, err, loading } = useLoad(() => api<S>(`analytics/summary?from=${from}&to=${to}&compare=${cmp ? 1 : 0}&category=${cat}&path=${encodeURIComponent(pathQ)}`), [from, to, cmp, cat, pathQ]);
  const kpi = (m: M) => { const cur = d!.totals[m], dl = cmp && d!.previousTotals ? delta(cur, d!.previousTotals[m]) : null; const na = d!.filtered && m !== 'pageviews';
    return <button className={'kpi btn-k' + (metric === m ? ' on' : '')} onClick={() => !na && setMetric(m)} disabled={na} aria-pressed={metric === m}><span>{ML[m]}{m === 'visitors' ? ' (estimasi)' : ''}</span><b>{na ? '–' : fmtNum(cur)}</b>{dl && !na ? <small className={dl.up ? 'up' : 'down'}>{dl.t} vs periode sebelumnya</small> : <small>{na ? 'Tidak tersedia saat difilter' : ' '}</small>}</button>; };
  const m = d?.filtered && metric !== 'pageviews' ? 'pageviews' : metric;
  const empty = d && d.totals.pageviews === 0;
  return (
    <>
      <div className="ph-head"><div><h1>Statistik Pengunjung</h1><p className="dim">Data first-party, agregat, tanpa cookie dan tanpa IP mentah. Zona waktu Asia/Jakarta.</p></div>
        {d && <small className="dim">{d.updated_at ? `Data diperbarui: ${fmtDate(d.updated_at, true)}` : 'Belum ada data'}</small>}</div>
      <div className="filters stat-f">
        <div className="seg" role="group" aria-label="Rentang cepat">{PRESETS.map(([l, n]) => <button key={l} className={preset === n ? 'on' : 'g'} onClick={() => { setPreset(n); setFrom(addDays(today, -n)); setTo(today); }}>{l}</button>)}</div>
        <label className="inl">Dari<input type="date" value={from} max={to} onChange={e => { setPreset(-1); setFrom(e.target.value); }} /></label><label className="inl">Sampai<input type="date" value={to} min={from} max={today} onChange={e => { setPreset(-1); setTo(e.target.value); }} /></label>
        <select value={cat} onChange={e => { setCat(e.target.value); if (e.target.value) { setPath(''); setPathQ(''); } }} aria-label="Kategori"><option value="">Semua kategori</option>{cats.data?.rows.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}</select>
        <form onSubmit={e => { e.preventDefault(); setPathQ(path); if (path) setCat(''); }} className="row"><input placeholder="Filter path, mis. /tutorial/" value={path} onChange={e => setPath(e.target.value)} aria-label="Filter path" /><button className="g">Terapkan</button></form>
        <label className="chk"><input type="checkbox" checked={cmp} onChange={e => setCmp(e.target.checked)} />Bandingkan periode sebelumnya</label></div>
      <Status err={err} loading={loading && !d} />
      {d && <>
        {d.filtered && <p className="note2">Filter aktif: hanya pageviews yang dapat dihitung per halaman/kategori; pengunjung dan sesi tidak tersedia.</p>}
        <div className="kpis">{kpi('visitors')}{kpi('pageviews')}{kpi('sessions')}</div>
        {empty ? <p className="empty">Belum ada kunjungan terukur pada rentang ini. Statistik akan terisi setelah halaman publik dikunjungi (bot dan pengunjung dengan DNT/GPC tidak dihitung). Tidak ada angka contoh yang ditampilkan.</p> : <>
          <section className="card2"><h2>Tren harian — {ML[m]}</h2><LineChart label={ML[m]} data={d.series.map(s => ({ day: s.day, value: s[m] }))} prev={cmp && d.previousSeries ? d.previousSeries.map(s => ({ day: s.day, value: s[m] })) : null} />
            {cmp && d.previous && <small className="dim">Garis putus-putus: {d.previous.from} s.d. {d.previous.to}</small>}</section>
          <div className="cols">
            <section className="card2"><h2>Sumber trafik</h2><Bars unit="sesi" rows={d.sources.map(s => ({ label: s.source, value: s.sessions, pct: s.pct }))} />{d.referrers.length > 0 && <><h3>Perujuk teratas</h3><ul className="plain">{d.referrers.map(r => <li key={r.host}><span>{r.host}</span><b>{fmtNum(r.sessions)}</b></li>)}</ul></>}</section>
            <section className="card2"><h2>Perangkat</h2><Bars unit="pengunjung" rows={d.devices.map(x => ({ label: DEV[x.device] || x.device, value: x.visitors, pct: x.pct }))} />
              <h3>Negara/wilayah</h3>{d.countries ? <ul className="plain">{d.countries.map(c => <li key={c.country}><span>{CTY(c.country)}</span><b>{fmtNum(c.visitors)}</b></li>)}</ul> : <p className="dim">Ditampilkan setelah ≥ {d.countriesMin} pengunjung agar tidak menyingkap individu.</p>}</section></div>
          <section className="card2"><h2>Halaman &amp; konten teratas</h2><div className="tbl-w"><table><thead><tr><th>Halaman</th><th>Pageviews</th><th>Kontribusi</th></tr></thead><tbody>{d.pages.map(p => <tr key={p.path}><td><b>{p.title}</b><small className="dim block">{p.path}</small></td><td>{fmtNum(p.pageviews)}</td><td>{d.totals.pageviews ? ((p.pageviews / d.totals.pageviews) * 100).toFixed(1).replace('.', ',') + '%' : '–'}</td></tr>)}</tbody></table></div></section></>}
        <details className="defs"><summary>Definisi metrik</summary><ul><li><b>Pengunjung:</b> {d.definitions.visitors}</li><li><b>Sesi:</b> {d.definitions.sessions}</li><li><b>Pageviews:</b> {d.definitions.pageviews}</li></ul><p className="dim">Cloudflare Web Analytics (bila diaktifkan) adalah pengukuran terpisah; angkanya dapat berbeda karena metode dan penyaringan bot yang berbeda.</p></details></>}
    </>
  );
}

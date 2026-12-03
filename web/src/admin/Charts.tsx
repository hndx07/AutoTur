import { fmtNum } from './ui';

type Pt = { day: string; value: number };
const dayShort = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function LineChart({ data, prev, label, h = 200 }: { data: Pt[]; prev?: Pt[] | null; label: string; h?: number }) {
  const W = 720, pad = { l: 40, r: 12, t: 12, b: 26 }, iw = W - pad.l - pad.r, ih = h - pad.t - pad.b;
  const max = Math.max(1, ...data.map(d => d.value), ...(prev || []).map(d => d.value)), n = Math.max(1, data.length - 1);
  const x = (i: number) => pad.l + (i / n) * iw, y = (v: number) => pad.t + ih - (v / max) * ih;
  const path = (a: Pt[]) => a.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
  const ticks = [0, 0.5, 1].map(f => Math.round(max * f)), step = Math.max(1, Math.ceil(data.length / 6));
  const empty = data.every(d => d.value === 0);
  return (
    <figure className="chart"><svg viewBox={`0 0 ${W} ${h}`} role="img" aria-label={`Grafik ${label} per hari`}>
      {ticks.map(t => <g key={t}><line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="gl" /><text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="ax">{fmtNum(t)}</text></g>)}
      {data.map((d, i) => i % step === 0 && <text key={d.day} x={x(i)} y={h - 6} textAnchor="middle" className="ax">{dayShort(d.day)}</text>)}
      {prev && prev.length > 0 && <path d={path(prev)} className="ln prev" />}
      <path d={path(data)} className="ln" />
      {data.length <= 45 && data.map((d, i) => <circle key={d.day} cx={x(i)} cy={y(d.value)} r="3" className="dot"><title>{`${dayShort(d.day)}: ${fmtNum(d.value)}`}</title></circle>)}
    </svg>{empty && <figcaption className="dim">Belum ada data pada rentang ini.</figcaption>}</figure>
  );
}
export function Bars({ rows, unit }: { rows: { label: string; value: number; pct?: number }[]; unit: string }) {
  const max = Math.max(1, ...rows.map(r => r.value));
  if (!rows.length) return <p className="dim">Belum ada data.</p>;
  return <ul className="bars">{rows.map(r => <li key={r.label}><div className="bl"><span>{r.label}</span><b>{r.pct != null ? `${String(r.pct).replace('.', ',')}%` : fmtNum(r.value)}</b></div><div className="bt"><i style={{ width: `${(r.value / max) * 100}%` }} /></div><span className="sr" >{fmtNum(r.value)} {unit}</span></li>)}</ul>;
}

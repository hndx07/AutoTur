import { api } from './api';
import { Status, useLoad, fmtNum, delta } from './ui';
import { LineChart } from './Charts';
import { STATUS_LABEL, type ArticleStatus } from '../../../shared/types';
import { fmtDateShort } from '../../../shared/text';
import { Icon } from './icons';
import StorageCard from './Storage';

interface Sum { status: Record<string, number>; published_30d: number; categories: number; media: number;
  recent: { id: string; title: string; status: ArticleStatus; updated_at: string; category_name: string }[];
  traffic: { current: { pageviews: number; visitors: number; sessions: number }; previous: { pageviews: number; visitors: number; sessions: number }; series: { day: string; visitors: number; pageviews: number }[]; from: string; to: string; error?: string } }

export default function Dashboard({ onNav, onEdit }: { onNav: (k: string) => void; onEdit: (id: string) => void }) {
  const { data: d, err, loading } = useLoad(() => api<Sum>('summary'), []);
  if (!d) return <Status err={err} loading={loading} />;
  const t = d.traffic, none = t.current.pageviews === 0 && t.previous.pageviews === 0;
  const kpi = (label: string, cur: number, prev: number | null, ic: string) => { const dl = delta(cur, prev); return <div className="kpi"><div className="kh"><small>{label}</small><span className="chip"><Icon n={ic} /></span></div><b>{fmtNum(cur)}</b>{dl ? <small className={dl.up ? 'up' : 'down'}>{dl.t} vs 7 hari sebelumnya</small> : <small />}</div>; };
  const published = d.status.published || 0, pending = (d.status.draft || 0) + (d.status.scheduled || 0);
  return (
    <>
      <div className="ph"><div><h1>Dashboard Ototechpedia</h1><p className="dim">Ringkasan konten dan jangkauan situs (7 hari terakhir, WIB). Angka statistik berasal dari kunjungan nyata (bukan contoh).</p></div>
        <div className="qa"><button onClick={() => onNav('artikel-baru')}><Icon n="plus" s={14} />Artikel baru</button><button className="dk" onClick={() => onNav('statistik')}><Icon n="chart" s={14} />Statistik</button></div></div>
      {t.error && <p className="note2" role="status">{t.error}</p>}
      <div className="kpis">
        {kpi('Pengunjung (estimasi)', t.current.visitors, t.previous.visitors, 'user')}
        {kpi('Pageviews', t.current.pageviews, t.previous.pageviews, 'trend')}
        {kpi('Sesi', t.current.sessions, t.previous.sessions, 'clock')}
        <button className="kpi btn-k" onClick={() => onNav('artikel')}><div className="kh"><small>Artikel terbit</small><span className="chip"><Icon n="doc" /></span></div><b>{fmtNum(published)}</b><small>{d.published_30d} dalam 30 hari · {d.status.draft || 0} draft · {d.status.scheduled || 0} terjadwal</small></button>
      </div>
      <div className="cols">
        <section className="card2"><h2><Icon n="chart" />Tren pengunjung</h2>{none ? <p className="empty">Belum ada kunjungan terukur. Data akan muncul setelah halaman publik dikunjungi; tidak ada angka contoh yang ditampilkan.</p> : <LineChart label="pengunjung" data={t.series.map(s => ({ day: s.day, value: s.visitors }))} />}
          <button className="g" onClick={() => onNav('statistik')}>Buka statistik lengkap</button></section>
        <section className="card2"><h2><Icon n="alert" />Aktivitas artikel {pending ? `(${pending} belum terbit)` : ''}</h2>
          {d.recent.length ? <ul className="plain">{d.recent.map(r => <li key={r.id}><button className="lnk" onClick={() => onEdit(r.id)}>{r.title}</button><small className="dim">{r.category_name} · {fmtDateShort(r.updated_at)}</small><span className={`pill ${r.status}`}>{STATUS_LABEL[r.status]}</span></li>)}</ul> : <p className="empty">Belum ada artikel. Mulai dengan artikel pertama.</p>}</section>
      </div>
      <StorageCard />
    </>
  );
}

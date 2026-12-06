import { useCallback, useEffect, useState } from 'react';
import { api, errMsg, setOnExpire, signOut } from './api';
import Dashboard from './Dashboard';
import Articles from './Articles';
import Editor from './Editor';
import Taxonomy from './Taxonomy';
import MediaLibrary from './MediaLib';
import Seo from './Seo';
import Stats from './Stats';
import Logs from './Logs';
import Settings from './Settings';
import Profile from './Profile';
import PromptTool from './PromptTool';
import History from './History';
import { Icon, Mark, NAV_GROUPS, TAB_ICON } from './icons';
import { LogoLoader } from './Loader';
import type { Me } from './Profile';

const LABEL: Record<string, string> = { ringkasan: 'Ringkasan', artikel: 'Artikel', taksonomi: 'Kategori & Tag', sejarah: 'Sejarah Otomotif', media: 'Media Library', prompt: 'Pembuat Prompt', seo: 'SEO & Sitemap', statistik: 'Statistik Pengunjung', log: 'Log Aktivitas', pengaturan: 'Pengaturan', keamanan: 'Keamanan & Akses' };
// Rute berbasis hash (#artikel, #artikel/<id>, #artikel-baru) agar SPA tetap satu halaman tanpa router. #profil = nama lama untuk #keamanan.
const parse = () => { const h = location.hash.replace(/^#/, ''), [a, b] = h.split('/'); return { tab: a === 'profil' ? 'keamanan' : a || 'ringkasan', id: b || null }; };

export default function App() {
  const [me, setMe] = useState<Me | null>(null), [err, setErr] = useState(''), [loading, setLoading] = useState(true), [route, setRoute] = useState(parse()), [drawer, setDrawer] = useState(false);
  useEffect(() => { setOnExpire(() => { setMe(null); setErr('Sesi Cloudflare Access tidak aktif. Muat ulang halaman untuk autentikasi ulang.'); }); }, []);
  // Identitas berasal dari JWT Cloudflare Access yang diverifikasi Worker; tidak ada form login di aplikasi.
  const load = useCallback(async () => {
    setLoading(true);
    try { setMe(await api<Me>('me')); setErr(''); } catch (e) { setMe(null); setErr(errMsg(e)); } finally { setLoading(false); }
  }, []);
  const [siteName, setSiteName] = useState('Autotechpedia');
  useEffect(() => { if (!me) return; api<Record<string, string>>('settings').then(d => { if (d?.site_name) setSiteName(d.site_name); }).catch(() => { /* pakai nama bawaan */ }); }, [me]);
  useEffect(() => { const h = (e: Event) => { const n = (e as CustomEvent<string>).detail; if (n) setSiteName(n); }; window.addEventListener('sitename', h); return () => window.removeEventListener('sitename', h); }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const h = () => setRoute(parse()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  const go = useCallback((k: string) => { location.hash = k; setDrawer(false); window.scrollTo(0, 0); }, []);

  if (!me) return <main className="solo">{loading ? <LogoLoader mode="screen" size={120} /> : <div className="gate"><Mark h={34} /><p className="err" role="alert">{err || 'Akses admin belum terverifikasi.'}</p><div className="row"><button className="g" onClick={() => location.reload()}>Coba lagi / Login ulang</button><button className="g" onClick={signOut}>Keluar dari Cloudflare Access</button></div></div>}</main>;

  const { tab, id } = route, editing = tab === 'artikel-baru' || (tab === 'artikel' && !!id), active = editing ? 'artikel' : tab;
  const initials = (me.name || me.email || 'A').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  const menu = NAV_GROUPS.map(([label, keys]) => (
    <div key={label} className="ng"><div className="cap">{label}</div>
      {keys.map(k => <button key={k} className={'ni' + (k === active ? ' on' : '')} onClick={() => go(k)} aria-current={k === active ? 'page' : undefined}><Icon n={TAB_ICON[k]} /><span>{LABEL[k]}</span></button>)}
    </div>));
  let view;
  if (tab === 'artikel-baru') view = <Editor key="new" id={null} onClose={() => go('artikel')} />;
  else if (tab === 'artikel' && id) view = <Editor key={id} id={id} onClose={() => go('artikel')} />;
  else if (tab === 'artikel') view = <Articles onNew={() => go('artikel-baru')} onEdit={i => go('artikel/' + i)} />;
  else if (tab === 'taksonomi') view = <Taxonomy />;
  else if (tab === 'sejarah') view = <History />;
  else if (tab === 'media') view = <MediaLibrary />;
  else if (tab === 'prompt') view = <PromptTool />;
  else if (tab === 'seo') view = <Seo />;
  else if (tab === 'statistik') view = <Stats />;
  else if (tab === 'log') view = <Logs />;
  else if (tab === 'pengaturan') view = <Settings />;
  else if (tab === 'keamanan') view = <Profile me={me} />;
  else view = <Dashboard onNav={go} onEdit={i => go('artikel/' + i)} />;
  return (
    <div id="app">
      <header className="top">
        <div className="tl">
          <button className="ib menu" onClick={() => setDrawer(!drawer)} aria-label="Menu"><Icon n={drawer ? 'x' : 'menu'} s={20} /></button>
          <div className="brand"><Mark h={30} /><b className="brand-t">{siteName}</b></div>
          <span className="sub">Dashboard Administrator</span>
        </div>
        <div className="tr">
          <a className="soft" href="/" target="_blank" rel="noopener noreferrer"><span>Lihat Situs</span><Icon n="ext" s={14} /></a>
          <div className="who"><span className="av">{initials}</span><div><b>{me.name || me.email}</b><small><Icon n="shield" s={12} />Administrator</small></div></div>
          <button className="ib out" onClick={signOut} title="Keluar dari akun" aria-label="Keluar"><Icon n="out" s={18} /></button>
        </div>
      </header>
      <div className="body">
        <aside className="side"><nav>{menu}</nav>
          <div className="foot"><b>Autotechpedia CMS</b><span>Artikel, media, SEO &amp; statistik pengunjung dalam satu panel.</span></div>
        </aside>
        {drawer && <div className="drawer"><div className="shade" onClick={() => setDrawer(false)} /><div className="sheet2"><nav>{menu}</nav><button className="g wide" onClick={signOut}>Keluar Akun</button></div></div>}
        <main><div className="wrap">{view}</div></main>
      </div>
    </div>
  );
}

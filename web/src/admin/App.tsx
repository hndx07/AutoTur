import { useCallback, useEffect, useState } from 'react';
import { authApi, setOnExpire } from './api';
import Login from './Login';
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
import { Icon, Mark } from './icons';

const NAV: [string, string, string][] = [['ringkasan', 'Ringkasan', 'dash'], ['artikel', 'Artikel', 'doc'], ['taksonomi', 'Kategori & Tag', 'tag'], ['media', 'Media Library', 'image'], ['seo', 'SEO & Sitemap', 'globe'], ['statistik', 'Statistik Pengunjung', 'chart'], ['log', 'Log Aktivitas', 'clock'], ['pengaturan', 'Pengaturan', 'gear'], ['profil', 'Profil Admin', 'user']];
// Rute berbasis hash (#artikel, #artikel/<id>, #artikel-baru) agar SPA tetap satu halaman tanpa router.
const parse = () => { const h = location.hash.replace(/^#/, ''), [a, b] = h.split('/'); return { tab: a || 'ringkasan', id: b || null }; };

export default function App() {
  const [me, setMe] = useState<{ id: string; email: string; name: string } | null | undefined>(undefined), [route, setRoute] = useState(parse()), [drawer, setDrawer] = useState(false);
  useEffect(() => { setOnExpire(() => setMe(null)); authApi.session().then(u => setMe(u)).catch(() => setMe(null)); }, []);
  useEffect(() => { const h = () => setRoute(parse()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  const go = useCallback((k: string) => { location.hash = k; setDrawer(false); window.scrollTo(0, 0); }, []);
  const logout = useCallback(async () => { await authApi.logout(); setMe(null); }, []);
  if (me === undefined) return <main className="solo"><p className="dim">Memuat…</p></main>;
  if (!me) return <Login onDone={() => authApi.session().then(setMe)} />;

  const { tab, id } = route, editing = tab === 'artikel-baru' || (tab === 'artikel' && !!id), active = editing ? 'artikel' : tab;
  const nav = <nav>{NAV.map(([k, l, i]) => <button key={k} className={'ni' + (k === active ? ' on' : '')} onClick={() => go(k)} aria-current={k === active ? 'page' : undefined}><Icon n={i} /><span>{l}</span></button>)}</nav>;
  let view;
  if (tab === 'artikel-baru') view = <Editor key="new" id={null} onClose={() => go('artikel')} />;
  else if (tab === 'artikel' && id) view = <Editor key={id} id={id} onClose={() => go('artikel')} />;
  else if (tab === 'artikel') view = <Articles onNew={() => go('artikel-baru')} onEdit={i => go('artikel/' + i)} />;
  else if (tab === 'taksonomi') view = <Taxonomy />;
  else if (tab === 'media') view = <MediaLibrary />;
  else if (tab === 'seo') view = <Seo />;
  else if (tab === 'statistik') view = <Stats />;
  else if (tab === 'log') view = <Logs />;
  else if (tab === 'pengaturan') view = <Settings />;
  else if (tab === 'profil') view = <Profile me={me} onLogout={logout} />;
  else view = <Dashboard onNav={go} onEdit={i => go('artikel/' + i)} />;
  return (
    <div id="app">
      <header className="top"><button className="ib menu" onClick={() => setDrawer(!drawer)} aria-label="Menu"><Icon n={drawer ? 'x' : 'menu'} s={20} /></button><div className="brand"><Mark /><b>ototech<span>pedia</span></b></div>
        <div className="tr"><a className="soft" href="/" target="_blank" rel="noopener noreferrer">Lihat situs <Icon n="ext" s={14} /></a><button className="ib" onClick={logout} aria-label="Keluar" title="Keluar"><Icon n="out" /></button></div></header>
      <div className="body"><aside className="side"><div className="cap">Workspace</div>{nav}</aside>
        {drawer && <div className="drawer"><div className="shade" onClick={() => setDrawer(false)} /><div className="sheet2"><div className="cap">Workspace</div>{nav}</div></div>}
        <main><div className="wrap">{view}</div></main></div>
    </div>
  );
}

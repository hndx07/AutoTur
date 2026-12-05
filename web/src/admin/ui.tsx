import { useEffect, useState, type ReactNode } from 'react';
import { errMsg } from './api';
import { LogoLoader } from './Loader';

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | null; err: string; loading: boolean; reload: () => void } {
  const [data, setData] = useState<T | null>(null), [err, setErr] = useState(''), [n, setN] = useState(0), [loading, setLoading] = useState(true);
  useEffect(() => {
    let off = false; setErr(''); setLoading(true);
    fn().then(d => { if (!off) { setData(d); setLoading(false); } }).catch(e => { if (!off) { setErr(errMsg(e)); setLoading(false); } });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, err, loading, reload: () => setN(x => x + 1) };
}
export const Status = ({ err, loading }: { err: string; loading: boolean }): ReactNode => err ? <p className="err" role="alert">{err}</p> : loading ? <LogoLoader /> : null;

export function Pager({ page, total, per, onPage }: { page: number; total: number; per: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / per));
  if (pages <= 1) return null;
  return <div className="pager"><button className="g" disabled={page <= 1} onClick={() => onPage(page - 1)}>Sebelumnya</button><span className="dim">Halaman {page} dari {pages} · {total} data</span><button className="g" disabled={page >= pages} onClick={() => onPage(page + 1)}>Berikutnya</button></div>;
}
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return <div className="modal" role="dialog" aria-modal="true" aria-label={title}><div className="shade" onClick={onClose} /><div className={'sheet' + (wide ? ' wide' : '')}><div className="sh-h"><h3>{title}</h3><button className="g" onClick={onClose} aria-label="Tutup">✕</button></div>{children}</div></div>;
}
export const fmtBytes = (n: number) => (n >= 1073741824 ? (n / 1073741824).toFixed(2) + ' GB' : n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' KB' : n + ' B').replace('.', ',');
export const fmtNum = (n: number) => new Intl.NumberFormat('id-ID').format(n);
export const delta = (cur: number, prev: number | null | undefined) => {
  if (prev == null) return null; if (prev === 0) return cur === 0 ? { t: '0%', up: true } : { t: 'baru', up: true };
  const p = ((cur - prev) / prev) * 100; return { t: `${p >= 0 ? '+' : ''}${p.toFixed(1).replace('.', ',')}%`, up: p >= 0 };
};
export const ACTION: Record<string, string> = { create: 'Membuat', update: 'Mengubah', delete: 'Menghapus', publish: 'Menerbitkan', unpublish: 'Menarik dari terbit', schedule: 'Menjadwalkan', archive: 'Mengarsipkan', upload: 'Mengunggah', cleanup: 'Membersihkan', optimize: 'Mengoptimalkan', login: 'Login', logout: 'Logout', setup_admin: 'Membuat akun admin', access: 'Akses Cloudflare Access' };
export const ENTITY: Record<string, string> = { article: 'Artikel', category: 'Kategori', tag: 'Tag', media: 'Media', settings: 'Pengaturan', history: 'Sejarah', redirect: 'Redirect', auth: 'Autentikasi' };

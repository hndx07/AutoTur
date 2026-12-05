import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, errMsg } from './api';
import { MediaPicker } from './MediaLib';
import { Status, useLoad } from './ui';
import MdImport, { type ImportResult } from './MdImport';
import { LABEL, type FieldKey, type Parsed } from '../../../shared/promptFields';
import { renderMarkdown } from '../../../shared/markdown';
import { isoToWibLocal, slugify, wibLocalToIso, fmtDate } from '../../../shared/text';
import { STATUS_LABEL, type ArticleDetail, type ArticleStatus, type Category, type MediaRow } from '../../../shared/types';

interface Form { title: string; slug: string; excerpt: string; content: string; category_id: string; cover: MediaRow | null; og: MediaRow | null; status: ArticleStatus; published_at: string;
  is_featured: boolean; author_name: string; sources: string; seo_title: string; seo_description: string; canonical_url: string; tags: string }
const EMPTY: Form = { title: '', slug: '', excerpt: '', content: '', category_id: '', cover: null, og: null, status: 'draft', published_at: '', is_featured: false, author_name: '', sources: '', seo_title: '', seo_description: '', canonical_url: '', tags: '' };

export default function Editor({ id: initialId, onClose }: { id: string | null; onClose: () => void }) {
  const [id, setId] = useState<string | null>(initialId), [f, setF] = useState<Form>(EMPTY), [loaded, setLoaded] = useState(!initialId);
  const [slugTouched, setSlugTouched] = useState(!!initialId), [dirty, setDirty] = useState(false), [saving, setSaving] = useState(false), [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [picker, setPicker] = useState<null | 'content' | 'cover' | 'og'>(null), [view, setView] = useState<'tulis' | 'pratinjau'>('tulis'), [savedStatus, setSavedStatus] = useState<ArticleStatus>('draft'), [auto, setAuto] = useState(''), [pendingAlt, setPendingAlt] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);
  const cats = useLoad(() => api<{ rows: Category[] }>('categories'), []);
  const settings = useLoad(() => api<Record<string, string>>('settings'), []);

  const set = useCallback(<K extends keyof Form>(k: K, v: Form[K]) => { setF(p => ({ ...p, [k]: v })); setDirty(true); }, []);

  // Impor dari AI: isi kolom dari penanda `@@ Label` (nama penanda = label di shared/promptFields.ts, sama dengan Pembuat Prompt).
  // Hanya kolom yang ada di teks yang diubah; batas karakter server diterapkan di sini agar tidak ditolak saat simpan.
  const importFields = (p: Parsed): ImportResult => {
    const m = p.fields, warnings: string[] = [], filled: string[] = [], patch: Partial<Form> = {};
    const over = (['title', 'excerpt', 'content'] as const).filter(k => m[k] && f[k].trim() && f[k].trim() !== m[k]);
    if (over.length && !window.confirm(`Kolom yang sudah terisi akan ditimpa: ${over.map(k => LABEL[k]).join(', ')}. Lanjutkan?`)) return { filled, warnings, cancelled: true };
    const clip = (k: FieldKey, max: number, v: string) => { if (v.length <= max) return v; warnings.push(`${LABEL[k]} dipotong dari ${v.length} ke ${max} karakter.`); return v.slice(0, max).trim(); };
    const mark = (k: FieldKey) => filled.push(LABEL[k]);
    if (m.title) { patch.title = clip('title', 160, m.title); mark('title'); }
    if (m.slug) {
      const sl = slugify(m.slug, 100);
      if (sl) { patch.slug = sl; setSlugTouched(true); mark('slug'); if (sl !== f.slug && (savedStatus === 'published' || savedStatus === 'scheduled')) warnings.push('Slug berubah pada artikel yang sudah tayang: redirect 301 dari URL lama dibuat saat disimpan.'); }
    } else if (patch.title && !slugTouched) patch.slug = slugify(patch.title);
    if (m.category) {
      const nk = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ''), c = cats.data?.rows.find(r => nk(r.name) === nk(m.category!) || r.slug === slugify(m.category!));
      if (c) { patch.category_id = c.id; mark('category'); } else warnings.push(`Kategori “${m.category}” tidak ditemukan; kategori tidak diubah. Pilih manual di panel kanan.`);
    }
    if (m.excerpt) { patch.excerpt = clip('excerpt', 400, m.excerpt); mark('excerpt'); }
    if (m.content) { patch.content = clip('content', 200_000, m.content); mark('content'); }
    if (m.tags) {
      const tg = m.tags.split(',').map(t => t.trim().slice(0, 40)).filter(Boolean);
      if (tg.length > 10) warnings.push(`Tag dibatasi 10 dari ${tg.length}.`);
      patch.tags = tg.slice(0, 10).join(', '); mark('tags');
    }
    if (m.author) { patch.author_name = clip('author', 80, m.author); mark('author'); }
    if (m.seo_title) { patch.seo_title = clip('seo_title', 70, m.seo_title); mark('seo_title'); }
    if (m.seo_description) { patch.seo_description = clip('seo_description', 170, m.seo_description); mark('seo_description'); }
    if (m.sources) { patch.sources = clip('sources', 3000, m.sources); mark('sources'); }
    if (m.cover_alt) { setPendingAlt(clip('cover_alt', 200, m.cover_alt)); mark('cover_alt'); }
    setF(prev => ({ ...prev, ...patch })); setDirty(true); setView('tulis');
    return { filled, warnings };
  };
  const saveCredit = async () => {
    if (!f.cover) return;
    try {
      await api('media/' + f.cover.id, { method: 'PUT', json: { alt_text: f.cover.alt_text || '', caption: f.cover.caption || '', credit: f.cover.credit || '', is_public: f.cover.is_public } });
      setMsg({ t: 'Atribusi gambar sampul disimpan di Media Library.' });
    } catch (e) { setMsg({ t: errMsg(e), bad: true }); }
  };
  const applyAlt = async () => {
    if (!f.cover || !pendingAlt) return;
    try {
      await api('media/' + f.cover.id, { method: 'PUT', json: { alt_text: pendingAlt, caption: f.cover.caption || '', credit: f.cover.credit || '', is_public: f.cover.is_public } });
      setF(p => ({ ...p, cover: p.cover ? { ...p.cover, alt_text: pendingAlt } : p.cover })); setPendingAlt(''); setMsg({ t: 'Teks alternatif gambar sampul diperbarui di Media Library.' });
    } catch (e) { setMsg({ t: errMsg(e), bad: true }); }
  };

  useEffect(() => { // muat artikel yang diedit
    if (!initialId) return;
    (async () => {
      try {
        const a = await api<ArticleDetail & { cover: MediaRow | null; og: MediaRow | null }>('articles/' + initialId);
        setF({ title: a.title, slug: a.slug, excerpt: a.excerpt, content: a.content, category_id: a.category_id, cover: a.cover, og: a.og,
          status: a.status, published_at: isoToWibLocal(a.published_at), is_featured: !!a.is_featured, author_name: a.author_name, sources: a.sources, seo_title: a.seo_title || '', seo_description: a.seo_description || '', canonical_url: a.canonical_url || '', tags: a.tags.map(t => t.name).join(', ') });
        setSavedStatus(a.status); setLoaded(true);
      } catch (e) { setMsg({ t: errMsg(e), bad: true }); }
    })();
  }, [initialId]);
  useEffect(() => { if (!f.category_id && cats.data?.rows[0] && !initialId) setF(p => ({ ...p, category_id: cats.data!.rows[0].id })); }, [cats.data, f.category_id, initialId]);
  useEffect(() => { if (!f.author_name && settings.data?.editor_name && !initialId) setF(p => ({ ...p, author_name: settings.data!.editor_name })); }, [settings.data, f.author_name, initialId]);
  useEffect(() => { const h = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } }; window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h); }, [dirty]);

  const cat = cats.data?.rows.find(c => c.id === f.category_id);
  const payload = (status: ArticleStatus, when?: string | null) => ({
    title: f.title, slug: f.slug || slugify(f.title), excerpt: f.excerpt, content: f.content, category_id: f.category_id, cover_media_id: f.cover?.id ?? null, og_media_id: f.og?.id ?? null,
    status, published_at: when !== undefined ? when : f.published_at ? wibLocalToIso(f.published_at) : null, is_featured: f.is_featured, author_name: f.author_name, sources: f.sources,
    seo_title: f.seo_title, seo_description: f.seo_description, canonical_url: f.canonical_url, tags: f.tags.split(',').map(s => s.trim()).filter(Boolean),
  });
  const save = async (status: ArticleStatus, o: { quiet?: boolean; when?: string | null } = {}) => {
    if (!f.title.trim()) { setMsg({ t: 'Judul wajib diisi.', bad: true }); return; }
    setSaving(true); if (!o.quiet) setMsg(null);
    try {
      const r = await api<{ id: string; status: ArticleStatus; slug: string; published_at: string | null; redirected?: boolean }>(id ? 'articles/' + id : 'articles', { method: id ? 'PUT' : 'POST', json: payload(status, o.when) });
      setId(r.id); setSavedStatus(r.status); setDirty(false);
      setF(p => ({ ...p, slug: r.slug, status: r.status, published_at: isoToWibLocal(r.published_at) }));
      if (o.quiet) setAuto(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }));
      else setMsg({ t: `Tersimpan sebagai “${STATUS_LABEL[r.status]}”.${r.redirected ? ' Redirect 301 dari URL lama dibuat.' : ''}` });
      if (!initialId && !window.location.hash.includes(r.id)) window.history.replaceState(null, '', `#artikel/${r.id}`);
    } catch (e) { setMsg({ t: errMsg(e), bad: true }); } finally { setSaving(false); }
  };
  // Autosave hanya untuk draft (tidak pernah mengubah artikel yang sedang tayang).
  const latest = useRef({ save, dirty, savedStatus, title: f.title, saving });
  latest.current = { save, dirty, savedStatus, title: f.title, saving };
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => { const l = latest.current; if (l.dirty && !l.saving && l.title.trim() && (l.savedStatus === 'draft')) void l.save('draft', { quiet: true, when: null }); }, 6000);
    return () => clearTimeout(t);
  }, [f, dirty]);

  const wrap = (a: string, b = a, ph = 'teks') => {
    const el = ta.current; if (!el) return; const s = el.selectionStart, e = el.selectionEnd, v = f.content, sel = v.slice(s, e) || ph;
    set('content', v.slice(0, s) + a + sel + b + v.slice(e));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + a.length, s + a.length + sel.length); });
  };
  const line = (prefix: string, ph = 'teks') => {
    const el = ta.current; if (!el) return; const s = el.selectionStart, v = f.content, ls = v.lastIndexOf('\n', s - 1) + 1;
    set('content', v.slice(0, ls) + prefix + (v.slice(ls, el.selectionEnd) || ph) + v.slice(el.selectionEnd));
    requestAnimationFrame(() => el.focus());
  };
  const insertImage = (m: MediaRow) => {
    const el = ta.current, snippet = `\n\n![${m.alt_text || ''}](/media/${m.object_key}${(m.caption || m.credit) ? ` "${[m.caption, m.credit ? 'Foto: ' + m.credit : ''].filter(Boolean).join(' · ').replace(/"/g, '')}"` : ''})\n\n`, p = el ? el.selectionStart : f.content.length;
    set('content', f.content.slice(0, p) + snippet + f.content.slice(p));
  };
  const preview = useMemo(() => renderMarkdown(f.content).html, [f.content]);
  const publish = () => save('published');
  const del = async () => {
    if (!id || !window.confirm('Hapus artikel ini secara permanen? Tindakan tidak dapat dibatalkan.')) return;
    try { await api('articles/' + id, { method: 'DELETE' }); setDirty(false); onClose(); } catch (e) { setMsg({ t: errMsg(e), bad: true }); }
  };
  const back = () => { if (!dirty || window.confirm('Ada perubahan yang belum disimpan. Tinggalkan halaman ini?')) onClose(); };
  if (!loaded) return <Status err={msg?.bad ? msg.t : ''} loading />;

  const seoTitle = (f.seo_title || f.title).slice(0, 70), seoDesc = f.seo_description || f.excerpt || '';
  const future = f.published_at && wibLocalToIso(f.published_at) && +new Date(wibLocalToIso(f.published_at)!) > Date.now();
  const isLive = savedStatus === 'published' || savedStatus === 'scheduled';
  return (
    <>
      <div className="ph-head"><div><button className="lnk" onClick={back}>← Semua artikel</button><h1>{id ? 'Edit artikel' : 'Artikel baru'}</h1></div>
        <div className="row">{auto && <small className="dim">Draf tersimpan otomatis {auto} WIB</small>}{dirty && <small className="dim">Belum disimpan</small>}</div></div>
      {msg && <p className={msg.bad ? 'err' : 'ok'} role={msg.bad ? 'alert' : 'status'}>{msg.t}</p>}
      <MdImport onApply={importFields} />
      <div className="ed">
        <div className="ed-main">
          <label>Judul<input className="ttl" value={f.title} maxLength={160} onChange={e => { set('title', e.target.value); if (!slugTouched) setF(p => ({ ...p, slug: slugify(e.target.value) })); }} placeholder="Judul artikel" /></label>
          <label>Slug<input value={f.slug} maxLength={100} onChange={e => { setSlugTouched(true); set('slug', slugify(e.target.value)); }} /><small className="dim">URL: autotur.ototechpedia.workers.dev/{cat?.slug || 'kategori'}/{f.slug || 'slug'}/{isLive && ' — mengubah slug pada artikel tayang membuat redirect 301 otomatis.'}</small></label>
          <label>Ringkasan (excerpt)<textarea rows={2} maxLength={400} value={f.excerpt} onChange={e => set('excerpt', e.target.value)} /><small className="dim">{f.excerpt.length}/400 · tampil di kartu dan pembuka artikel</small></label>
          <div className="tabs2" role="tablist"><button role="tab" aria-selected={view === 'tulis'} className={view === 'tulis' ? 'on' : ''} onClick={() => setView('tulis')}>Tulis</button><button role="tab" aria-selected={view === 'pratinjau'} className={view === 'pratinjau' ? 'on' : ''} onClick={() => setView('pratinjau')}>Pratinjau isi</button></div>
          {view === 'tulis' ? <>
            <div className="tb" role="toolbar" aria-label="Format">
              <button className="g" onClick={() => line('## ', 'Judul bagian')} title="Heading H2">H2</button><button className="g" onClick={() => line('### ', 'Subjudul')} title="Heading H3">H3</button>
              <button className="g" onClick={() => wrap('**')} title="Tebal"><b>B</b></button><button className="g" onClick={() => wrap('*')} title="Miring"><i>I</i></button>
              <button className="g" onClick={() => line('- ', 'butir')} title="Daftar">• Daftar</button><button className="g" onClick={() => line('1. ', 'langkah')} title="Daftar bernomor">1. Daftar</button>
              <button className="g" onClick={() => line('> ', 'kutipan')} title="Kutipan">❝</button><button className="g" onClick={() => wrap('[', '](https://)', 'teks tautan')} title="Tautan">Tautan</button>
              <button className="g" onClick={() => set('content', f.content + '\n\n| Kolom 1 | Kolom 2 |\n| --- | --- |\n| Isi | Isi |\n')} title="Tabel">Tabel</button>
              <button className="g" onClick={() => setPicker('content')} title="Sisipkan gambar">Gambar</button></div>
            <textarea ref={ta} className="md" rows={22} value={f.content} onChange={e => set('content', e.target.value)} placeholder="Tulis dengan Markdown. Gunakan ## untuk heading bagian (judul artikel otomatis H1)." spellCheck />
            <small className="dim">{f.content.trim() ? f.content.trim().split(/\s+/).length : 0} kata · Markdown aman: HTML mentah tidak dirender.</small></>
            : <div className="prose pv" dangerouslySetInnerHTML={{ __html: preview || '<p>Belum ada isi.</p>' }} />}
          <label>Sumber &amp; referensi (satu per baris)<textarea rows={3} maxLength={3000} value={f.sources} onChange={e => set('sources', e.target.value)} placeholder="Nama sumber — https://…" /></label>
        </div>
        <aside className="ed-side">
          <section className="card2"><h2>Terbitkan</h2>
            <p className="dim">Status tersimpan: <span className={`pill ${savedStatus}`}>{STATUS_LABEL[savedStatus]}</span>{id && f.published_at && <small className="block">{future ? 'Jadwal' : 'Terbit'}: {fmtDate(wibLocalToIso(f.published_at), true)}</small>}</p>
            <label>Tanggal terbit / jadwal (WIB)<input type="datetime-local" value={f.published_at} onChange={e => set('published_at', e.target.value)} /><small className="dim">Kosong = sekarang. Tanggal masa depan = terjadwal (diterbitkan otomatis tiap 5 menit).</small></label>
            <div className="stack">
              <button disabled={saving} onClick={publish}>{future ? 'Jadwalkan' : savedStatus === 'published' ? 'Perbarui' : 'Terbitkan'}</button>
              <button className="g" disabled={saving} onClick={() => save('draft', { when: null })}>{isLive ? 'Tarik jadi draft' : 'Simpan draft'}</button>
              {id && <button className="g" disabled={saving} onClick={() => save('archived')}>Arsipkan</button>}
              {id && <a className="g btn-s" href={`/pratinjau/${id}`} target="_blank" rel="noopener noreferrer">Pratinjau halaman publik</a>}
              {id && <button className="g danger" onClick={del}>Hapus</button>}
            </div>{id && dirty && <small className="dim">Simpan dulu agar pratinjau memuat perubahan terbaru.</small>}</section>
          <section className="card2"><h2>Pengelompokan</h2>
            <label>Kategori<select value={f.category_id} onChange={e => set('category_id', e.target.value)}>{cats.data?.rows.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Tag (pisahkan koma)<input value={f.tags} onChange={e => set('tags', e.target.value)} placeholder="cvt, motor matic, servis" /></label>
            <label>Penulis<input value={f.author_name} maxLength={80} onChange={e => set('author_name', e.target.value)} /></label>
            <label className="chk"><input type="checkbox" checked={f.is_featured} onChange={e => set('is_featured', e.target.checked)} />Pilihan editor: tampil di hero beranda (maks. 5 tampil, terbaru lebih dulu)</label></section>
          <section className="card2"><h2>Gambar sampul</h2>
            {f.cover?.object_key ? <img className="mprev" src={`/media/${f.cover.object_key}?w=640`} alt={f.cover.alt_text} /> : f.cover ? <p className="dim">Sampul terpasang.</p> : <p className="dim">Belum ada sampul.</p>}
            {pendingAlt && <div className="note2"><b>Alt dari AI:</b> “{pendingAlt}”{f.cover ? <div className="row"><button className="g" onClick={applyAlt}>Terapkan ke gambar sampul</button></div> : <small className="block">Pilih gambar sampul dulu, lalu terapkan.</small>}</div>}
            {f.cover && !f.cover.alt_text && f.cover.object_key && <small className="warn-t">Gambar ini belum punya teks alternatif (isi di Media Library).</small>}
            {f.cover?.object_key && <><label>Atribusi gambar (fotografer / sumber / lisensi)<input value={f.cover.credit || ''} maxLength={200} placeholder="mis. Toyota Indonesia / CC BY 2.0" onChange={e => setF(p => ({ ...p, cover: p.cover ? { ...p.cover, credit: e.target.value } : p.cover }))} /></label>
              <div className="row"><button className="g" onClick={saveCredit}>Simpan atribusi</button></div>
              {!f.cover.credit && <small className="warn-t">Atribusi kosong. Isi bila gambar bukan milik sendiri (tampil sebagai “Foto: …” di bawah gambar).</small>}</>}
            <div className="row"><button className="g" onClick={() => setPicker('cover')}>{f.cover ? 'Ganti' : 'Pilih gambar'}</button>{f.cover && <button className="g" onClick={() => set('cover', null)}>Lepas</button>}</div>
            <label>Gambar Open Graph (opsional)<small className="dim">{f.og ? 'Terpasang' : 'Kosong = pakai sampul'}</small></label>
            <div className="row"><button className="g" onClick={() => setPicker('og')}>{f.og ? 'Ganti' : 'Pilih'}</button>{f.og && <button className="g" onClick={() => set('og', null)}>Lepas</button>}</div></section>
          <section className="card2"><h2>SEO</h2>
            <label>Judul SEO<input value={f.seo_title} maxLength={70} onChange={e => set('seo_title', e.target.value)} placeholder={f.title} /><small className={f.seo_title.length > 60 ? 'warn-t' : 'dim'}>{f.seo_title.length}/70 · ideal ≤ 60</small></label>
            <label>Meta description<textarea rows={3} maxLength={170} value={f.seo_description} onChange={e => set('seo_description', e.target.value)} placeholder={f.excerpt} /><small className={f.seo_description.length > 160 ? 'warn-t' : 'dim'}>{f.seo_description.length}/170 · ideal 120–160</small></label>
            <label>Canonical URL (opsional)<input value={f.canonical_url} onChange={e => set('canonical_url', e.target.value)} placeholder="https://…" /></label>
            <div className="snip" aria-label="Pratinjau hasil pencarian"><small>autotur.ototechpedia.workers.dev › {cat?.slug || 'kategori'} › {f.slug || 'slug'}</small><b>{seoTitle || 'Judul artikel'} | Ototechpedia</b><span>{seoDesc.slice(0, 160) || 'Deskripsi akan diambil dari awal isi artikel bila kosong.'}</span></div></section>
        </aside>
      </div>
      {picker && <MediaPicker onClose={() => setPicker(null)} onPick={m => { if (picker === 'content') insertImage(m); else if (picker === 'cover') set('cover', m); else set('og', m); setPicker(null); }} />}
    </>
  );
}

import { useState } from 'react';
import { api, errMsg } from './api';
import { Modal, Status, useLoad } from './ui';
import { slugify } from '../../../shared/text';
import MdImport, { type ImportResult } from './MdImport';
import { LABEL, type FieldKey, type Parsed } from '../../../shared/promptFields';

interface Cat { id: string; name: string; slug: string; description: string; seo_title: string | null; seo_description: string | null; sort_order: number; article_count: number }
interface Tg { id: string; name: string; slug: string; article_count: number }
const BLANK: Cat = { id: '', name: '', slug: '', description: '', seo_title: '', seo_description: '', sort_order: 0, article_count: 0 };

export default function Taxonomy() {
  const cats = useLoad(() => api<{ rows: Cat[] }>('categories'), []), tags = useLoad(() => api<{ rows: Tg[] }>('tags'), []);
  const [edit, setEdit] = useState<Cat | null>(null), [touched, setTouched] = useState(false), [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const save = async () => {
    if (!edit) return;
    try {
      await api(edit.id ? 'categories/' + edit.id : 'categories', { method: edit.id ? 'PUT' : 'POST', json: { ...edit, slug: edit.slug || slugify(edit.name) } });
      setMsg({ t: 'Kategori tersimpan.' }); setEdit(null); cats.reload();
    } catch (e) { setMsg({ t: errMsg(e), bad: true }); }
  };
  // Impor dari AI untuk kategori (penanda sama dengan Pembuat Prompt → mode Kategori).
  const importCat = (p: Parsed): ImportResult => {
    const m = p.fields, warnings: string[] = [], filled: string[] = [];
    if (!edit) return { filled, warnings };
    const next = { ...edit };
    const clip = (k: FieldKey, max: number, v: string) => { if (v.length <= max) return v; warnings.push(`${LABEL[k]} dipotong dari ${v.length} ke ${max} karakter.`); return v.slice(0, max).trim(); };
    if (m.name) { next.name = clip('name', 60, m.name); filled.push(LABEL.name); }
    if (m.slug) {
      const sl = slugify(m.slug, 60);
      if (sl) { next.slug = sl; setTouched(true); filled.push(LABEL.slug); if (edit.id && sl !== edit.slug) warnings.push('Slug kategori berubah: URL semua artikelnya ikut berubah (redirect 301 dibuat saat disimpan).'); }
    } else if (m.name && !touched && !edit.id) next.slug = slugify(next.name, 60);
    if (m.description) { next.description = clip('description', 400, m.description); filled.push(LABEL.description); }
    if (m.seo_title) { next.seo_title = clip('seo_title', 70, m.seo_title); filled.push(LABEL.seo_title); }
    if (m.seo_description) { next.seo_description = clip('seo_description', 170, m.seo_description); filled.push(LABEL.seo_description); }
    setEdit(next);
    return { filled, warnings };
  };
  const delCat = async (c: Cat) => { if (!window.confirm(`Hapus kategori “${c.name}”?`)) return; try { await api('categories/' + c.id, { method: 'DELETE' }); cats.reload(); setMsg({ t: 'Kategori dihapus.' }); } catch (e) { setMsg({ t: errMsg(e), bad: true }); } };
  const delTag = async (t: Tg) => { if (!window.confirm(`Hapus tag “${t.name}”?`)) return; try { await api('tags/' + t.id, { method: 'DELETE' }); tags.reload(); } catch (e) { setMsg({ t: errMsg(e), bad: true }); } };
  return (
    <>
      <div className="ph-head"><div><h1>Kategori &amp; Tag</h1><p className="dim">Slug kategori menjadi bagian URL. Mengubahnya membuat redirect 301 untuk semua artikel di dalamnya.</p></div><button onClick={() => { setEdit({ ...BLANK }); setTouched(false); }}>+ Kategori</button></div>
      {msg && <p className={msg.bad ? 'err' : 'ok'} role={msg.bad ? 'alert' : 'status'}>{msg.t}</p>}
      <Status err={cats.err} loading={cats.loading && !cats.data} />
      {cats.data && <div className="tbl-w"><table><thead><tr><th>Nama</th><th>URL</th><th>Artikel</th><th>Urutan</th><th /></tr></thead><tbody>{cats.data.rows.map(c => <tr key={c.id}><td><b>{c.name}</b><small className="dim block">{c.description}</small></td><td>/{c.slug}/</td><td>{c.article_count}</td><td>{c.sort_order}</td><td className="act"><button className="g" onClick={() => { setEdit({ ...c, seo_title: c.seo_title || '', seo_description: c.seo_description || '' }); setTouched(true); }}>Edit</button><button className="g danger" onClick={() => delCat(c)}>Hapus</button></td></tr>)}</tbody></table></div>}
      <h2 className="h2">Tag</h2><Status err={tags.err} loading={tags.loading && !tags.data} />
      {tags.data && (tags.data.rows.length ? <ul className="chipl">{tags.data.rows.map(t => <li key={t.id}>{t.name} <small>({t.article_count})</small><button className="x" aria-label={`Hapus tag ${t.name}`} onClick={() => delTag(t)}>✕</button></li>)}</ul> : <p className="empty">Belum ada tag. Tag dibuat saat menulis artikel.</p>)}
      {edit && <Modal title={edit.id ? 'Edit kategori' : 'Kategori baru'} onClose={() => setEdit(null)}>
        <MdImport onApply={importCat} />
        <label>Nama<input value={edit.name} maxLength={60} onChange={e => setEdit({ ...edit, name: e.target.value, slug: touched ? edit.slug : slugify(e.target.value) })} /></label>
        <label>Slug (URL)<input value={edit.slug} maxLength={60} onChange={e => { setTouched(true); setEdit({ ...edit, slug: slugify(e.target.value) }); }} /></label>
        <label>Deskripsi<textarea rows={3} maxLength={400} value={edit.description} onChange={e => setEdit({ ...edit, description: e.target.value })} /></label>
        <label>Judul SEO<input value={edit.seo_title || ''} maxLength={70} onChange={e => setEdit({ ...edit, seo_title: e.target.value })} /></label>
        <label>Meta description<textarea rows={2} maxLength={170} value={edit.seo_description || ''} onChange={e => setEdit({ ...edit, seo_description: e.target.value })} /></label>
        <label>Urutan<input type="number" min={0} max={999} value={edit.sort_order} onChange={e => setEdit({ ...edit, sort_order: Number(e.target.value) })} /></label>
        <div className="row"><button onClick={save}>Simpan</button><button className="g" onClick={() => setEdit(null)}>Batal</button></div></Modal>}
    </>
  );
}

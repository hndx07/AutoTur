import { useState } from 'react';
import { LABEL, parseFields, type Parsed } from '../../../shared/promptFields';

export interface ImportResult { filled: string[]; warnings: string[]; cancelled?: boolean }
type Res = { bad?: boolean; msg: string; warnings?: string[]; skipped?: string[]; notes?: string };

/** Kotak "Impor dari AI": tempel balasan Pembuat Prompt (blok `@@ Nama Kolom`) → semua kolom terisi. Menempel langsung memprosesnya. */
export default function MdImport({ onApply, hint }: { onApply: (p: Parsed) => ImportResult; hint?: string }) {
  const [text, setText] = useState(''), [res, setRes] = useState<Res | null>(null);
  const run = (src: string) => {
    const p = parseFields(src), n = Object.keys(p.fields).length;
    if (!n) {
      setRes({ bad: true, msg: p.unknown.length ? `Penanda tidak dikenali: ${p.unknown.join(', ')}. Pakai prompt dari menu Pembuat Prompt agar namanya cocok.` : 'Tidak ada penanda “@@ Nama Kolom”. Salin seluruh balasan AI, termasuk baris yang diawali @@.' });
      return;
    }
    const r = onApply(p);
    if (r.cancelled) { setRes({ bad: true, msg: 'Impor dibatalkan. Tidak ada kolom yang diubah.' }); return; }
    setRes({ msg: `${r.filled.length} kolom terisi: ${r.filled.join(', ')}.`, warnings: [...r.warnings, ...(p.unknown.length ? [`Penanda diabaikan (tidak dikenal): ${p.unknown.join(', ')}.`] : [])],
      skipped: p.skipped.filter(k => k !== 'notes').map(k => LABEL[k]), notes: p.fields.notes });
  };
  return (
    <section className="card2 mdi"><h2>Impor dari AI (Markdown)</h2>
      <textarea rows={4} value={text} spellCheck={false} aria-label="Tempel hasil AI"
        placeholder={'Tempel seluruh balasan AI di sini — kolom langsung terisi.\n@@ Judul\n…\n@@ Isi\n…'}
        onChange={e => setText(e.target.value)}
        onPaste={e => { const t = e.clipboardData.getData('text'); if (/^\s*@@/m.test(t)) { e.preventDefault(); setText(t); run(t); } }} />
      <div className="row"><button type="button" disabled={!text.trim()} onClick={() => run(text)}>Isi semua kolom</button>
        <button type="button" className="g" disabled={!text && !res} onClick={() => { setText(''); setRes(null); }}>Bersihkan</button>
        <small className="dim">{hint || 'Format dari menu Pembuat Prompt. Kolom bertanda “-” dilewati; kolom yang tidak ada di teks tidak diubah.'}</small></div>
      {res && <p className={res.bad ? 'err' : 'ok'} role={res.bad ? 'alert' : 'status'}>{res.msg}</p>}
      {res?.warnings?.map((w, i) => <p className="note2" key={i}>{w}</p>)}
      {!!res?.skipped?.length && <small className="dim block">Dilewati (kosong): {res.skipped.join(', ')}.</small>}
      {res?.notes && <div className="note2"><b>Catatan AI untuk editor</b> (tidak disalin ke kolom):<div style={{ whiteSpace: 'pre-wrap' }}>{res.notes}</div></div>}
    </section>
  );
}

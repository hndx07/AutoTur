import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, errMsg } from './api';
import { Status, useLoad } from './ui';
import { wibDay } from '../../../shared/text';
import { ARTICLE_FIELDS, CATEGORY_FIELDS, LABEL, SEO_FIELDS } from '../../../shared/promptFields';

// Pembuat prompt untuk AI agent (padanan "Pembuat Prompt" di Rutusmaps, disesuaikan dengan konten Ototechpedia).
// Murni sisi-klien: tidak menyimpan apa pun dan tidak memanggil AI. Panel ini ada di belakang Cloudflare Access.
// Hasil AI berupa satu blok Markdown berpenanda "@@ Nama Kolom". Nama penanda diambil dari shared/promptFields.ts — berkas yang sama dibaca
// oleh kotak "Impor dari AI" di Editor Artikel & modal Kategori, sehingga satu kali tempel mengisi semua kolom.

type Kind = 'article' | 'category' | 'seo';
const KINDS: [Kind, string, string][] = [
  ['article', 'Artikel baru', 'Berita, tutorial, review, panduan, teknologi, harga, aksesori'],
  ['seo', 'SEO artikel yang sudah ada', 'Ringkasan, judul SEO, meta description, tag'],
  ['category', 'Kategori', 'Deskripsi & SEO halaman kategori'],
];
const TONES = ['Informatif & netral (ala ensiklopedia otomotif)', 'Praktis & to-the-point (bengkel/teknisi)', 'Naratif & ramah (untuk pemilik awam)', 'Analitis & berbasis data (review/komparasi)'];
const LENGTHS = ['400–600 kata', '700–1.000 kata', '1.200–1.800 kata', '2.000–3.000 kata'];
const VEHICLES = ['Umum / lintas kendaraan', 'Mobil', 'Motor', 'Truk & bus', 'Kendaraan listrik / hybrid'];

// Jenis artikel → arahan struktur. Kunci selaras dengan slug kategori seed (db/seed.sql) agar kategori terpilih otomatis.
const TYPES: Record<string, { label: string; cat: string; guide: string }> = {
  berita: { label: 'Berita', cat: 'berita', guide: 'Piramida terbalik: paragraf pembuka menjawab apa, siapa, kapan, di mana, mengapa (hanya dari data) → ## Rincian → ## Latar & konteks → ## Dampak bagi pemilik/calon pembeli → ## Sumber & catatan. Cantumkan tanggal kejadian/pengumuman. Pisahkan fakta dari pernyataan pihak tertentu ("menurut ATPM…") dan dari spekulasi.' },
  tutorial: { label: 'Tutorial langkah demi langkah', cat: 'tutorial', guide: 'Pembuka singkat (hasil yang dicapai, tingkat kesulitan, estimasi waktu bila ada di data) → ## Alat & bahan (daftar) → ## Peringatan keselamatan → ## Langkah-langkah (daftar bernomor, satu tindakan per butir) → ## Tanda pekerjaan berhasil → ## Kesalahan umum → ## Kapan harus ke bengkel → ## Sumber & catatan.' },
  review: { label: 'Review & komparasi', cat: 'review', guide: 'Ringkasan penilaian → ## Spesifikasi utama (tabel, hanya dari data) → ## Kelebihan → ## Kekurangan → ## Cocok untuk siapa → ## Perbandingan (tabel bila ada lebih dari satu model) → ## Kesimpulan. Pengalaman uji hanya boleh ditulis bila saya cantumkan; jangan mengarang kesan berkendara.' },
  panduan: { label: 'Panduan / evergreen', cat: 'panduan', guide: 'Pembuka "apa & mengapa penting" → 3–6 bagian ## berurutan dari konsep dasar ke praktik → ## Pertanyaan yang sering muncul (tanya-jawab pendek) → ## Sumber & catatan.' },
  teknologi: { label: 'Penjelasan teknologi', cat: 'teknologi', guide: 'Pembuka dengan analogi sederhana → ## Cara kerja (bertahap) → ## Komponen utama (daftar/tabel) → ## Kelebihan & batasan → ## Perawatan atau hal yang perlu diperhatikan pemilik → ## Sumber & catatan. Istilah teknis dijelaskan saat pertama muncul.' },
  harga: { label: 'Informasi harga', cat: 'harga', guide: 'Pembuka berisi wilayah & tanggal berlaku harga → ## Daftar harga per varian (tabel) → ## Yang memengaruhi harga (pajak, wilayah, promo) → ## Biaya kepemilikan (hanya bila ada di data) → ## Catatan & sumber. Setiap angka wajib menyertakan wilayah dan tanggal data.' },
  aksesori: { label: 'Aksesori & perlengkapan', cat: 'aksesori', guide: 'Pembuka kebutuhan yang dijawab → ## Kriteria memilih → ## Pilihan produk (tabel; hanya produk yang saya sebut) → ## Tips pemasangan/pemakaian → ## Kesimpulan. Tanpa klaim "terbaik" bila tidak ada data uji.' },
};

// Aturan Markdown = dialek renderer situs (shared/markdown.ts). Tidak ada dukungan video; gambar hanya dari Media Library.
const MD_RULES = `ATURAN MARKDOWN (renderer situs hanya mendukung ini; jangan pakai yang lain):
- Judul bagian pakai "## " (H2) dan "### " (H3). JANGAN pakai "# " dan JANGAN menulis judul utama artikel di dalam Isi; judul sudah ada di kolom Judul (otomatis H1).
- Paragraf dipisah satu baris kosong. Tebal **teks**, miring *teks*, kode \`teks\`.
- Daftar poin "- item", daftar bernomor "1. item".
- Kutipan "> kalimat".
- Tabel gaya pipa: | Kolom | Kolom | lalu baris pemisah | --- | --- |.
- Garis pemisah "---". Tautan hanya [teks](https://…) untuk sumber luar atau [teks](/kategori/slug-artikel/) untuk tautan internal.
- Gambar HANYA bila saya berikan path /media/uploads/…; satu baris sendiri: ![teks alternatif deskriptif](/media/uploads/xxx.webp "keterangan singkat"). Jangan mengarang path gambar.
- Video TIDAK didukung: jangan menulis embed/tautan video sebagai blok.
- DILARANG: HTML, emoji dekoratif, heading "# ", catatan seperti "berikut hasilnya", dan penjelasan di luar blok keluaran.`;

const HONESTY = `ATURAN KEJUJURAN DATA (konten otomotif menyangkut biaya dan keselamatan pembaca):
- Gunakan HANYA fakta yang saya berikan di bagian DATA. Jangan mengarang spesifikasi, tenaga/torsi, kapasitas, dimensi, konsumsi BBM, harga, tahun, kode part/DTC, spesifikasi oli (SAE/API/JASO), interval servis, nilai torsi baut, atau hasil uji.
- Bila informasi penting belum ada, tulis penanda [PERLU VERIFIKASI: apa yang kurang] di tempat yang relevan; jangan ditebak. Untuk angka teknis/keselamatan, arahkan pembaca ke buku manual pemilik atau bengkel resmi.
- Harga dan promo selalu bersama wilayah dan tanggal berlaku; tanpa itu pakai penanda [PERLU VERIFIKASI].
- Bedakan fakta terverifikasi dari klaim pabrikan, pengalaman pengguna, dan opini ("menurut ATPM…", "pemilik melaporkan…").
- Jangan menyalin kalimat dari situs/artikel lain; tulis ulang dengan kata sendiri. Rujuk hanya sumber yang saya cantumkan.
- Bahasa Indonesia baku yang enak dibaca; hindari klise promosi ("wajib punya", "paling irit", "terbaik di kelasnya") dan judul clickbait kecuali ada data yang mendukung.`;

const FORMAT = (labels: string[]) => `FORMAT KELUARAN (WAJIB):
Balas dengan SATU blok kode Markdown saja (diawali \`\`\`markdown dan diakhiri \`\`\`), tanpa teks apa pun di luar blok. Di dalamnya tulis setiap kolom berurutan dengan penanda persis seperti di bawah, satu penanda per baris, isi di baris berikutnya, agar bisa langsung ditempel ke kotak "Impor dari AI" di Editor admin dan mengisi semua kolom sekaligus. Jangan menambah, mengganti nama, atau mengubah urutan penanda:

${labels.map(l => `@@ ${l}`).join('\n')}

Kolom yang tidak relevan/kosong tetap ditulis penandanya dengan isi "-".`;

type Cat = { id: string; name: string; slug: string; description?: string };
type Med = { id: string; object_key: string; alt_text: string; caption: string };
type Art = { id: string; title: string; slug: string; category_name: string; category_slug: string; status: string };
type Full = { id: string; title: string; slug: string; excerpt: string; content: string; seo_title: string | null; seo_description: string | null; category_name?: string; category_slug: string; tags: { name: string }[] };

const Lbl = ({ t, hint, children }: { t: string; hint?: string; children: ReactNode }) => <label>{t}{children}{hint && <small className="dim">{hint}</small>}</label>;
const trim = (x: unknown) => String(x ?? '').trim();
const one = (l: string, x: unknown) => (trim(x) ? `- ${l}: ${trim(x)}` : `- ${l}: (belum ada)`);

export default function PromptTool() {
  // Setiap sumber referensi dimuat terpisah: bila salah satu gagal (mis. media), alat tetap bisa dipakai.
  const refs = useLoad(async () => {
    const get = <T,>(p: string, d: T) => api<T>(p).catch(() => d);
    const [categories, media, published, settings] = await Promise.all([
      api<{ rows: Cat[] }>('categories'),
      get<{ rows: Med[] }>('media?page=1', { rows: [] }),
      get<{ rows: Art[] }>('articles?status=published', { rows: [] }),
      get<Record<string, string>>('settings', {}),
    ]);
    return { cats: categories.rows, media: media.rows, published: published.rows, settings };
  }, []);

  const [kind, setKind] = useState<Kind>('article'), [copied, setCopied] = useState(false);
  const [v, setV] = useState<Record<string, any>>({ tone: TONES[0], len: LENGTHS[1], type: 'tutorial', vehicle: VEHICLES[0], cat: '', imgs: [], links: [], seoQ: '', seoId: '', catId: '' });
  const [full, setFull] = useState<Full | null>(null), [fullErr, setFullErr] = useState('');
  const set = (k: string, x: unknown) => { setV(p => ({ ...p, [k]: x })); setCopied(false); };
  const toggle = (k: string, id: string, on: boolean) => set(k, on ? [...(v[k] as string[]), id] : (v[k] as string[]).filter(i => i !== id));

  const text = (k: string, ph = '') => <input value={v[k] ?? ''} placeholder={ph} onChange={e => set(k, e.target.value)} />;
  const area = (k: string, ph = '', rows = 5) => <textarea rows={rows} value={v[k] ?? ''} placeholder={ph} onChange={e => set(k, e.target.value)} />;
  const sel = (k: string, opts: (string | [string, string])[]) => <select value={v[k]} onChange={e => set(k, e.target.value)}>{opts.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return <option key={a} value={a}>{b}</option>; })}</select>;

  const cats = refs.data?.cats || [];
  const author = v.author ?? refs.data?.settings.editor_name ?? '';
  // Kategori otomatis mengikuti jenis artikel bila slug-nya ada; pengguna tetap bisa menggantinya.
  const autoCat = cats.find(c => c.slug === TYPES[v.type]?.cat)?.id || cats[0]?.id || '';
  const catId = v.cat || autoCat;

  // Muat isi artikel yang dipilih untuk mode SEO.
  useEffect(() => {
    if (kind !== 'seo' || !v.seoId) { setFull(null); return; }
    let off = false; setFullErr('');
    api<Full>('articles/' + v.seoId).then(a => { if (!off) setFull(a); }).catch(e => { if (!off) { setFull(null); setFullErr(errMsg(e)); } });
    return () => { off = true; };
  }, [kind, v.seoId]);

  const prompt = useMemo(() => {
    const R = refs.data, today = wibDay();
    const head = 'Kamu adalah penulis & editor otomotif untuk Ototechpedia, portal pengetahuan dan berita otomotif berbahasa Indonesia (tutorial, perawatan, berita, teknologi, review, panduan kendaraan). Hasil tulisanmu akan langsung disalin ke CMS tanpa disunting, jadi patuhi format dengan teliti.';
    const facts = `DATA / FAKTA MENTAH DARI SAYA (satu-satunya bahan fakta):\n${trim(v.facts) || '(belum diisi)'}`;
    const extra = trim(v.extra) ? `\nARAHAN TAMBAHAN: ${trim(v.extra)}` : '';
    const srcLines = trim(v.srcs).split('\n').map(s => s.trim()).filter(Boolean);
    const srcBlock = `- Sumber/referensi yang boleh dirujuk:\n${srcLines.length ? srcLines.map(s => `  • ${s}`).join('\n') : '  (belum ada; jangan menyebut sumber yang tidak tercantum)'}`;

    if (kind === 'article') {
      const T = TYPES[v.type], c = cats.find(x => x.id === catId);
      const imgs = (R?.media || []).filter(m => (v.imgs as string[]).includes(m.id));
      const links = (R?.published || []).filter(a => (v.links as string[]).includes(a.id));
      const labels = ARTICLE_FIELDS.map(k => LABEL[k]);
      return `${head}

TUGAS: Tulis ARTIKEL jenis "${T.label}" untuk kategori "${c?.name || '-'}". Nada: ${v.tone}. Panjang kolom Isi: ${v.len}. Tanggal hari ini: ${today} (WIB).

BATAS KARAKTER PER KOLOM:
- Judul ≤ 160 (menarik tapi akurat; sebut merek/model/topik utama di awal) · Slug ≤ 100 (huruf kecil-dan-minus, tanpa spasi/aksen/tahun yang cepat usang)
- Kategori: tulis persis "${c?.name || '-'}" (nama kategori yang saya pilih; satu baris)
- Ringkasan (excerpt) ≤ 400, teks biasa, 1–2 kalimat pembuka yang tampil di kartu dan awal artikel
- Isi = Markdown (aturan di bawah), ≥ 300 kata agar layak tayang; tanpa judul utama di dalam isi
- Tag = 3–8 tag, dipisah koma, huruf kecil, masing-masing ≤ 40 karakter (mis. cvt, motor matic, servis berkala)
- Penulis: tulis persis "${trim(author) || '-'}" (satu baris; "-" bila kosong)
- Judul SEO ≤ 70 (ideal ≤ 60; jangan menulis nama situs, sudah ditambahkan otomatis) · Meta description ≤ 170 (ideal 120–160)
- Sumber & referensi ≤ 3000, satu per baris, format "Nama sumber — https://…", hanya dari daftar sumber saya
- Teks alternatif sampul: satu kalimat deskriptif gambar sampul (≤ 140 karakter; diterapkan ke gambar sampul di Media Library)
- Catatan untuk editor ≤ 5 butir "- …": semua penanda [PERLU VERIFIKASI] dan hal yang perlu dicek sebelum terbit (kolom ini tidak masuk ke artikel)

STRUKTUR ANJURAN Isi (${T.label}): ${T.guide}

KONTEKS ARTIKEL:
${one('Topik / sudut pandang (calon judul)', v.title)}
${one('Jenis kendaraan', v.vehicle === VEHICLES[0] ? '' : v.vehicle)}
${one('Merek', v.brand)}
${one('Model & varian', v.model)}
${one('Tahun / generasi', v.year)}
${one('Mesin / transmisi', v.engine)}
${one('Wilayah & tanggal data (untuk harga/berita)', v.region)}
${one('Penulis', author)}
- Gambar yang boleh disisipkan (hanya ini):
${imgs.length ? imgs.map(m => `  • /media/${m.object_key}${m.alt_text ? ` — alt: ${m.alt_text}` : ''}${m.caption ? ` — keterangan: ${m.caption}` : ''}`).join('\n') : '  (tidak ada; jangan menyisipkan gambar)'}
- Artikel Ototechpedia yang boleh ditautkan secara wajar di teks (tautan internal):
${links.length ? links.map(a => `  • ${a.title} → /${a.category_slug}/${a.slug}/`).join('\n') : '  (tidak ada; jangan membuat tautan internal)'}
${srcBlock}

${facts}${extra}

${HONESTY}

${MD_RULES}

${FORMAT(labels)}`;
    }

    if (kind === 'seo') {
      const labels = SEO_FIELDS.map(k => LABEL[k]);
      const body = full ? full.content.slice(0, 8000) + (full.content.length > 8000 ? '\n[…isi dipotong untuk prompt…]' : '') : '';
      return `${head}

TUGAS: Lengkapi metadata SEO untuk ARTIKEL YANG SUDAH ADA di bawah. JANGAN mengubah isi artikel dan jangan menambah fakta baru; semua metadata harus bisa dibuktikan dari isi artikel. Tanggal hari ini: ${today} (WIB).

BATAS KARAKTER PER KOLOM (teks biasa, tanpa Markdown):
- Ringkasan (excerpt) ≤ 400 · 1–2 kalimat yang menjawab inti artikel
- Judul SEO ≤ 70 (ideal ≤ 60; kata kunci utama di awal; tanpa nama situs) · Meta description ≤ 170 (ideal 120–160; mengajak klik tanpa clickbait)
- Tag = 3–8 tag, dipisah koma, huruf kecil, masing-masing ≤ 40 karakter
- Teks alternatif sampul: satu kalimat deskriptif (≤ 140 karakter)
- Catatan untuk editor ≤ 5 butir "- …": kekurangan isi (klaim tanpa sumber, angka tanpa tanggal/wilayah, bagian yang kurang). Kolom ini tidak masuk ke artikel.
Hasilnya nanti ditempel ke Editor artikel yang SAMA; hanya kolom di atas yang akan diubah.

ARTIKEL SAAT INI:
${one('Judul', full?.title)}
${one('Kategori', full?.category_name || full?.category_slug)}
${one('URL', full ? `/${full.category_slug}/${full.slug}/` : '')}
${one('Ringkasan saat ini', full?.excerpt)}
${one('Judul SEO saat ini', full?.seo_title)}
${one('Meta description saat ini', full?.seo_description)}
${one('Tag saat ini', full?.tags.map(t => t.name).join(', '))}

ISI ARTIKEL (Markdown):
${body || '(pilih artikel di langkah 2)'}${extra}

${HONESTY.split('\n').filter(l => !l.startsWith('- Jangan menyalin')).join('\n')}

${FORMAT(labels)}`;
    }

    const c = cats.find(x => x.id === v.catId);
    const labels = CATEGORY_FIELDS.map(k => LABEL[k]);
    return `${head}

TUGAS: Tulis teks HALAMAN KATEGORI (deskripsi + metadata SEO) untuk portal otomotif. Nada: ${v.tone}. Tanggal hari ini: ${today} (WIB).

BATAS KARAKTER PER KOLOM (teks biasa, tanpa Markdown):
- Nama ≤ 60 · Slug ≤ 60 (huruf kecil-dan-minus; bukan kata cadangan: ruang-editor, api, media, cari, tag, feed, pratinjau, tentang, kontak, assets, sitemap, admin, login)
- Deskripsi ≤ 400: 2–3 kalimat tentang cakupan kategori dan siapa yang cocok membacanya
- Judul SEO ≤ 70 (ideal ≤ 60) · Meta description ≤ 170 (ideal 120–160)
Bila kategori sudah ada, pertahankan Nama dan Slug yang ada (tulis ulang persis) kecuali saya minta mengubahnya di ARAHAN TAMBAHAN: mengubah slug kategori mengubah URL semua artikelnya.

KATEGORI:
${one('Kategori yang sudah ada', c ? `${c.name} (/${c.slug}/)` : '')}
${one('Nama (untuk kategori baru)', v.catName)}
${one('Deskripsi saat ini', c?.description)}
- Contoh artikel Ototechpedia di kategori ini:
${(R?.published || []).filter(a => c && a.category_slug === c.slug).slice(0, 8).map(a => `  • ${a.title}`).join('\n') || '  (belum ada)'}

DATA / CAKUPAN KATEGORI DARI SAYA:
${trim(v.facts) || '(belum diisi)'}${extra}

${HONESTY.split('\n').filter(l => !l.startsWith('- Jangan menyalin') && !l.startsWith('- Harga dan promo')).join('\n')}

${FORMAT(labels)}`;
  }, [kind, v, refs.data, cats, catId, author, full]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(prompt); }
    catch { const t = document.getElementById('pt-out') as HTMLTextAreaElement | null; t?.select(); document.execCommand('copy'); }
    setCopied(true);
  };
  const words = (prompt.match(/[\p{L}\p{N}]+/gu) || []).length;

  const seoMatches = (refs.data?.published || []).filter(a => !trim(v.seoQ) || a.title.toLowerCase().includes(trim(v.seoQ).toLowerCase()));

  return (
    <div className="pt">
      <div className="ph-head"><div><h1>Pembuat Prompt</h1><p className="dim">Pilih jenis konten, isi data, lalu salin prompt ke AI agent. Hasilnya berupa blok Markdown berpenanda <code>@@ Nama Kolom</code>. Tempel seluruh hasil ke kotak <b>Impor dari AI</b> di paling atas Editor artikel (atau di jendela Kategori) dan semua kolom terisi sekaligus. Alat ini tidak menyimpan data dan tidak memanggil AI.</p></div></div>
      <Status err={refs.err} loading={refs.loading && !refs.data} />
      {refs.data && <>
        <section className="card2"><h2>1. Jenis konten</h2>
          <div className="row">{KINDS.map(([k, l, d]) => <button key={k} type="button" className={k === kind ? '' : 'g'} title={d} aria-pressed={k === kind} onClick={() => { setKind(k); setCopied(false); }}>{l}</button>)}</div>
          <small className="dim block" style={{ marginTop: 8 }}>{KINDS.find(x => x[0] === kind)![2]}</small></section>

        <section className="card2"><h2>2. Data sesuai kolom isian</h2>
          {kind === 'article' && <>
            <Lbl t="Topik / sudut pandang (calon judul)">{text('title', 'mis. Cara mengganti oli CVT Honda Vario 125')}</Lbl>
            <div className="pt-g">
              <Lbl t="Jenis artikel">{sel('type', Object.entries(TYPES).map(([k, t]) => [k, t.label] as [string, string]))}</Lbl>
              <Lbl t="Kategori" hint={v.cat ? '' : 'Otomatis mengikuti jenis artikel'}><select value={catId} onChange={e => set('cat', e.target.value)}>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Lbl>
              <Lbl t="Jenis kendaraan">{sel('vehicle', VEHICLES)}</Lbl>
            </div>
            <div className="pt-g">
              <Lbl t="Merek">{text('brand', 'Honda')}</Lbl>
              <Lbl t="Model & varian">{text('model', 'Vario 125 CBS')}</Lbl>
              <Lbl t="Tahun / generasi">{text('year', '2018–2022')}</Lbl>
              <Lbl t="Mesin / transmisi">{text('engine', '125 cc, CVT')}</Lbl>
            </div>
            <Lbl t="Wilayah & tanggal data" hint="Wajib untuk artikel harga/berita, mis. “Jabodetabek, per 1 Des 2026”.">{text('region')}</Lbl>
            <Lbl t="Penulis">{<input value={author} onChange={e => set('author', e.target.value)} />}</Lbl>
            <fieldset><legend>Gambar dari Media Library (24 terbaru)</legend>
              {refs.data.media.map(m => <label className="chk" key={m.id}><input type="checkbox" checked={(v.imgs as string[]).includes(m.id)} onChange={e => toggle('imgs', m.id, e.target.checked)} />{m.alt_text || m.caption || m.object_key}</label>)}
              {!refs.data.media.length && <small className="dim">Belum ada media. Unggah di Media Library bila artikel perlu gambar.</small>}</fieldset>
            <fieldset><legend>Artikel terbit untuk tautan internal</legend>
              {refs.data.published.map(a => <label className="chk" key={a.id}><input type="checkbox" checked={(v.links as string[]).includes(a.id)} onChange={e => toggle('links', a.id, e.target.checked)} />{a.title}<small className="dim">/{a.category_slug}/</small></label>)}
              {!refs.data.published.length && <small className="dim">Belum ada artikel terbit.</small>}</fieldset>
          </>}
          {kind === 'seo' && <>
            <Lbl t="Cari artikel terbit (judul)">{text('seoQ', 'ketik sebagian judul')}</Lbl>
            <Lbl t="Artikel"><select value={v.seoId} onChange={e => set('seoId', e.target.value)}><option value="">— pilih artikel —</option>{seoMatches.map(a => <option key={a.id} value={a.id}>{a.title} · {a.category_name}</option>)}</select></Lbl>
            {fullErr && <p className="err" role="alert">{fullErr}</p>}
            {v.seoId && !full && !fullErr && <p className="dim">Memuat isi artikel…</p>}
            {!refs.data.published.length && <p className="empty">Belum ada artikel terbit. Gunakan mode “Artikel baru”.</p>}
          </>}
          {kind === 'category' && <>
            <Lbl t="Kategori"><select value={v.catId} onChange={e => set('catId', e.target.value)}><option value="">— kategori baru —</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Lbl>
            {!v.catId && <Lbl t="Nama kategori baru">{text('catName', 'mis. Kendaraan Listrik')}</Lbl>}
          </>}

          {kind !== 'seo' && <Lbl t={kind === 'category' ? 'Cakupan & catatan kategori' : 'Fakta mentah / catatan lapangan'} hint={kind === 'category' ? 'Topik apa yang masuk, siapa pembacanya.' : 'Tempel semua yang kamu tahu: spesifikasi, langkah dari buku manual, harga, tanggal, hasil uji. AI dilarang menambah fakta di luar ini.'}>{area('facts', kind === 'category' ? 'mis. Hybrid, EV, baterai, charging…' : 'mis. Kapasitas oli CVT 0,8 L (buku manual hal. 94). Interval ganti 8.000 km…', kind === 'category' ? 4 : 9)}</Lbl>}
          {kind === 'article' && <Lbl t="Sumber & referensi (satu per baris)" hint="Format: Nama sumber — https://… AI hanya boleh merujuk yang tercantum.">{area('srcs', 'Buku manual pemilik Honda Vario 125 — (tanpa tautan)\nAHM — https://…', 3)}</Lbl>}
          {kind !== 'seo' && <div className="pt-g"><Lbl t="Nada tulisan">{sel('tone', TONES)}</Lbl>{kind === 'article' && <Lbl t="Panjang">{sel('len', LENGTHS)}</Lbl>}</div>}
          <Lbl t="Arahan tambahan (opsional)">{area('extra', 'mis. sebut perbandingan dengan model sejenis; tekankan aspek keselamatan.', 3)}</Lbl>
        </section>

        <section className="card2"><h2>3. Prompt siap salin <small className="dim" style={{ fontWeight: 400 }}>· {words.toLocaleString('id-ID')} kata</small></h2>
          <textarea id="pt-out" readOnly rows={18} value={prompt} onFocus={e => e.currentTarget.select()} style={{ fontFamily: 'ui-monospace,Menlo,Consolas,monospace', fontSize: 12.5, lineHeight: 1.5 }} />
          <div className="row" style={{ marginTop: 10 }}><button type="button" onClick={copy}>{copied ? 'Tersalin ✓' : 'Salin prompt'}</button></div>
          <p className="dim">Tempel ke AI agent, lalu salin <b>seluruh balasannya</b> ke kotak <b>Impor dari AI</b> di Editor (Artikel baru / artikel yang diedit untuk mode SEO / Kategori). Periksa semua penanda [PERLU VERIFIKASI] dan angka teknis/harga sebelum status diubah ke Terbit.</p>
        </section>
      </>}
    </div>
  );
}

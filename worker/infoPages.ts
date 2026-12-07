// Halaman informasi (SSR, statis): Tentang, Kontak, Kebijakan Privasi, Pedoman Redaksi, Sanggahan.
// Isi adalah draf standar redaksi dari rencana Ototechpedia — TINJAU ulang (terutama aspek hukum) sebelum rilis publik.
import { CONTACT_EMAIL, esc } from '../shared/text';
import { adsOn, type Ctx, type Page } from './render';

export const INFO_PATHS = ['/tentang/', '/kontak/', '/kebijakan-privasi/', '/pedoman-redaksi/', '/sanggahan/'];

export function infoPage(path: string, c: Ctx): Page | null {
  const s = c.settings, name = esc(s.site_name || 'Ototechpedia'), mail = CONTACT_EMAIL;
  const wrap = (h1: string, inner: string) => `<div class="wrap-n sect"><nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Beranda</a></li><li><span aria-current="page">${h1}</span></li></ol></nav><h1 class="h-page">${h1}</h1><div class="prose">${inner}</div></div>`;
  const base = { path, ogType: 'website' as const };
  const org = { '@context': 'https://schema.org', '@type': 'Organization', name: s.site_name || 'Ototechpedia', url: c.origin + '/', email: CONTACT_EMAIL };
  switch (path) {
    case '/tentang/': return { ...base, title: `Tentang ${s.site_name || 'Ototechpedia'}`, desc: `Mengenal ${s.site_name || 'Ototechpedia'}: portal pengetahuan dan media otomotif berbahasa Indonesia.`,
      ld: [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: `Tentang ${s.site_name || 'Ototechpedia'}`, url: c.origin + path, about: org }],
      body: wrap('Tentang', `<p>${name} adalah portal pengetahuan dan media otomotif berbahasa Indonesia. Kami menulis tutorial perawatan, panduan diagnosis masalah, berita industri, teknologi kendaraan, review, perbandingan, informasi harga, serta ulasan aksesori.</p>
<p>Tujuan kami sederhana: membantu pemilik dan calon pembeli kendaraan lebih paham apa yang mereka kendarai, sehingga keputusan merawat, memperbaiki, dan membeli kendaraan lebih tepat.</p>
<h2>Hubungi kami</h2><p>Email redaksi: <a href="mailto:${esc(mail)}">${esc(mail)}</a>.</p>
<h2>Cara kami bekerja</h2><p>Kami memadukan konten evergreen yang tetap berguna dalam jangka panjang dengan berita aktual. Aturan penulisan, sumber, dan koreksi kami jelaskan di <a href="/pedoman-redaksi/">Pedoman Redaksi</a>.</p>`) };
    case '/kontak/': return { ...base, title: `Kontak | ${s.site_name || 'Ototechpedia'}`, desc: `Hubungi redaksi ${s.site_name || 'Ototechpedia'} untuk saran, koreksi, atau kerja sama.`,
      body: wrap('Kontak', `<p>Punya saran topik, menemukan kekeliruan, atau ingin bekerja sama? Hubungi redaksi ${name}.</p><p class="mail-box"><b>Email redaksi:</b> <a href="mailto:${esc(mail)}">${esc(mail)}</a></p>
<p>Untuk koreksi artikel, sebutkan alamat halaman dan bagian yang perlu diperbaiki beserta sumber pembanding bila ada. Lihat juga <a href="/pedoman-redaksi/">kebijakan koreksi kami</a>.</p>`) };
    case '/kebijakan-privasi/': return { ...base, title: `Kebijakan Privasi | ${s.site_name || 'Ototechpedia'}`, desc: `Bagaimana ${s.site_name || 'Ototechpedia'} mengumpulkan statistik kunjungan secara minimal dan menjaga privasi pembaca.`,
      body: wrap('Kebijakan Privasi', `<p>Kami menghormati privasi pembaca. Situs ini tidak meminta pendaftaran, tidak memiliki kolom komentar, ${adsOn(s) ? 'dan menampilkan iklan Google AdSense (lihat bagian Iklan di bawah).' : 'dan tidak memasang cookie pelacak iklan.'}</p>
<h2>Statistik kunjungan</h2><p>Untuk memahami artikel mana yang berguna, kami menghitung kunjungan secara agregat:</p>
<ul><li>Yang dicatat: halaman yang dibuka, asal kunjungan (hanya nama situs perujuk, misalnya mesin pencari), jenis perangkat (ponsel/desktop/tablet), dan negara.</li>
<li>Yang <b>tidak</b> disimpan: alamat IP, user-agent mentah, atau cookie.</li>
<li>Untuk memperkirakan jumlah pengunjung unik, server membuat kode hash sementara dari IP dan jenis peramban dengan garam rahasia yang berubah tiap hari. Kode ini tidak dapat dibalik, tidak dapat dihubungkan antarhari, dan dihapus otomatis setelah 2 hari.</li>
<li>Angka agregat harian disimpan maksimal sekitar 13 bulan.</li>
<li>Sinyal Do Not Track dan Global Privacy Control dihormati: kunjungan tidak dihitung.</li></ul>
<p>Selain itu, situs dapat memakai Cloudflare Web Analytics, layanan pengukuran tanpa cookie dari penyedia infrastruktur kami, sebagai pembanding.</p>
${adsOn(s) ? '<h2 id="iklan">Iklan, cookie, dan pihak ketiga</h2><p>Kami menayangkan iklan melalui Google AdSense. Google bertindak sebagai vendor pihak ketiga dan memakai cookie (termasuk cookie DoubleClick/DART) atau pengenal perangkat untuk menayangkan, membatasi frekuensi, serta mengukur iklan berdasarkan kunjungan Anda ke situs ini dan situs lain. Iklan dapat dipersonalisasi bila Anda mengizinkannya.</p><ul><li>Atur atau matikan personalisasi iklan di <a href="https://adssettings.google.com" target="_blank" rel="noopener">Setelan Iklan Google</a>.</li><li>Lihat <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener">bagaimana Google memakai data dari situs mitranya</a> dan <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener">cara Google memakai cookie untuk iklan</a>.</li><li>Anda juga dapat menolak cookie vendor pihak ketiga lewat <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener">aboutads.info</a> atau <a href="https://www.youronlinechoices.eu/" target="_blank" rel="noopener">youronlinechoices.eu</a>, atau lewat pengaturan peramban Anda.</li><li>Bagi pengunjung di Wilayah Ekonomi Eropa, Inggris, dan Swiss, iklan hanya ditayangkan sesuai pilihan persetujuan yang Anda berikan lewat pesan persetujuan Google (bila ditampilkan).</li></ul><p>Iklan ditandai jelas dan tidak memengaruhi isi redaksi kami. Cookie iklan ditetapkan oleh Google, bukan oleh statistik kunjungan kami di atas.</p>' : ''}<h2>Pihak ketiga</h2><p>Halaman memuat font dari Google Fonts, sehingga peramban Anda dapat terhubung ke server Google untuk mengunduh font tersebut. Tautan keluar membawa Anda ke situs lain dengan kebijakan privasinya sendiri.</p>
<h2>Pertanyaan</h2><p>Hubungi kami di <a href="mailto:${esc(mail)}">${esc(mail)}</a> atau lewat halaman <a href="/kontak/">Kontak</a>.</p>`) };
    case '/pedoman-redaksi/': return { ...base, title: `Pedoman Redaksi | ${s.site_name || 'Ototechpedia'}`, desc: `Standar penulisan, sumber, koreksi, dan penggunaan AI di ${s.site_name || 'Ototechpedia'}.`,
      ld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Pedoman Redaksi', url: c.origin + path, publisher: org }],
      body: wrap('Pedoman Redaksi', `<h2>Berita</h2><p>Berita mencantumkan sumber, waktu kejadian, dan waktu publikasi. Kami tidak menyalin artikel media lain; kutipan dibatasi dan disebutkan sumbernya.</p>
<h2>Tutorial teknis</h2><p>Tutorial memuat langkah, alat dan bahan bila relevan, risiko keselamatan, dan batas pekerjaan yang aman dilakukan sendiri.</p>
<h2>Harga</h2><p>Informasi harga selalu menyertakan wilayah dan tanggal pembaruan karena harga dapat berubah.</p>
<h2>Review dan perbandingan</h2><p>Review menyebutkan metode, varian, konteks penggunaan, dan keterbatasan data.</p>
<h2>Penggunaan AI</h2><p>Bila alat AI dipakai membantu penulisan, seluruh isi diperiksa dan disunting editor sebelum terbit. Kami menghindari produksi massal artikel tipis dan berulang.</p>
<h2>Koreksi</h2><p>Kesalahan fakta diperbaiki secepatnya. Perubahan penting ditandai dengan tanggal pembaruan artikel. Kirim laporan ke <a href="mailto:${esc(mail)}">${esc(mail)}</a> atau lewat halaman <a href="/kontak/">Kontak</a>.</p>
<h2>Foto</h2><p>Kami hanya memakai foto berlisensi atau berizin dan mencatat sumbernya.</p>`) };
    case '/sanggahan/': return { ...base, title: `Sanggahan | ${s.site_name || 'Ototechpedia'}`, desc: `Batasan tanggung jawab informasi di ${s.site_name || 'Ototechpedia'}.`,
      body: wrap('Sanggahan', `<p>Informasi di ${name} disediakan untuk tujuan edukasi dan informasi umum. Kami berusaha akurat, tetapi spesifikasi, harga, dan regulasi dapat berubah dan kondisi tiap kendaraan berbeda.</p>
<p>Tutorial bukan pengganti buku manual kendaraan atau nasihat mekanik profesional. Pekerjaan pada kendaraan mengandung risiko; Anda bertanggung jawab atas keputusan dan tindakan Anda. Bila ragu, bawa kendaraan ke bengkel resmi.</p>
<p>Tautan ke situs lain disediakan sebagai referensi; kami tidak mengendalikan isinya.</p>
<p>Pertanyaan atau koreksi: <a href="mailto:${esc(mail)}">${esc(mail)}</a>.</p>`) };
  }
  return null;
}

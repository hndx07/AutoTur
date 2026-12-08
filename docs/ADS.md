# Iklan Google AdSense

Iklan **mati secara bawaan**. Aktifkan lewat panel admin → **Pengaturan** (tanpa deploy ulang):

| Kolom | Isi |
|---|---|
| Tampilkan iklan Google AdSense | centang |
| ID penerbit | `ca-pub-XXXXXXXXXXXXXXXX` (AdSense → Akun → Informasi akun) |
| ID unit iklan: beranda & kategori | angka `data-ad-slot` dari unit **Display responsif** |
| ID unit iklan: artikel | angka `data-ad-slot` dari unit **Display responsif** (dipakai 2×: tengah isi & sebelum "Baca juga") |

## Penempatan
- **Beranda**: 1 slot antara "Terbaru" dan "Panduan perawatan" (hanya halaman 1).
- **Kategori**: 1 slot setelah daftar artikel bila ≥ 6 artikel.
- **Artikel**: 1 slot sebelum subjudul (H2) kedua (artikel tanpa 2 subjudul tidak disisipi) dan 1 slot sebelum "Baca juga".
- **Tanpa iklan**: pencarian, tag, 404, pratinjau, Tentang/Kontak/Privasi/Pedoman/Sanggahan, admin.

## Teknis
- Skrip AdSense dimuat **hanya pada halaman yang memuat slot** (`worker/render.ts`).
- CSP halaman beriklan berbeda: strict CSP dengan **nonce per respons** + `strict-dynamic` (satu-satunya pola yang didukung Google). Halaman tanpa iklan tetap memakai CSP ketat bawaan. Lihat `worker/security.ts`. Uji dulu dengan `CSP_REPORT_ONLY=1`.
- `/ads.txt` dibuat otomatis dari ID penerbit.
- Slot ber-`min-height` (tanpa CLS) dan otomatis disembunyikan bila iklan tidak terisi.
- Kebijakan Privasi otomatis memuat bagian "Iklan, cookie, dan pihak ketiga" saat iklan aktif: cookie/pengenal Google & vendor, iklan personalized vs non-personalized, Setelan Iklan Google, penarikan persetujuan, CMP untuk EEA/Inggris/Swiss, daftar vendor, tanggal pembaruan (`PRIVACY_UPDATED` di `worker/infoPages.ts` — ubah tiap isi kebijakan berubah), dan jalur permintaan privasi.
- Saat iklan aktif, setiap halaman publik memuat `<meta name="google-adsense-account">` (verifikasi akun AdSense lewat meta tag, tanpa menunggu slot terisi).
- Halaman Kebijakan Privasi memuat skrip CMP Google (Funding Choices) **tanpa** skrip iklan, sehingga tautan "Cookie & Iklan" di footer membuka kembali pesan persetujuan.
- Artikel memuat catatan koreksi (email + tautan Pedoman Redaksi). JSON-LD penulis memakai Person hanya bila nama penulis/editor terisi (Pengaturan → Nama editor); bila kosong, memakai Organization.

## Sebelum mengajukan ke AdSense
1. Pakai **domain sendiri** (bukan `*.workers.dev`); ubah `SITE_URL`. `ads.txt` hanya dibaca di domain utama.
2. Isi artikel orisinal dalam jumlah memadai; halaman Tentang/Kontak/Privasi sudah ada.
3. Tambahkan ID penerbit lalu tunggu `ads.txt` terbaca (status "Ditemukan" di AdSense).
4. **Wajib bila ada pengunjung EEA/Inggris/Swiss**: di AdSense → Privasi & pesan, buat dan **publikasikan** pesan persetujuan GDPR (IAB TCF). Kode situs sudah memuat skripnya; tanpa pesan yang dipublikasikan, CMP tidak tampil.
5. Isi **Nama editor** di Pengaturan dan isi kolom **Penulis** serta **Sumber** pada artikel (terutama berita, harga, review).
6. Skrip pihak ketiga non-Google (selain Cloudflare Web Analytics yang tanpa cookie) jangan ditambahkan tanpa memperbarui Kebijakan Privasi.

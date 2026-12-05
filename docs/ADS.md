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
- Kebijakan Privasi otomatis memuat bagian "Iklan" saat iklan aktif.

## Sebelum mengajukan ke AdSense
1. Pakai **domain sendiri** (bukan `*.workers.dev`); ubah `SITE_URL`. `ads.txt` hanya dibaca di domain utama.
2. Isi artikel orisinal dalam jumlah memadai; halaman Tentang/Kontak/Privasi sudah ada.
3. Tambahkan ID penerbit lalu tunggu `ads.txt` terbaca (status "Ditemukan" di AdSense).
4. Opsional: aktifkan pesan persetujuan (Privacy & messaging) di AdSense bila melayani pengunjung EEA/UK.

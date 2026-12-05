# Efisiensi media & storage R2

## Alur hemat
1. **Browser admin** (`web/src/admin/api.ts → compressImage`): PNG/JPEG/WebP dikecilkan ke sisi terpanjang ≤ 1920 px dan dikodekan WebP q0,8 sebelum diunggah. EXIF/GPS ikut terbuang. GIF & WebP animasi tidak diubah.
2. **Worker** (`worker/media.ts → optimize`): jaring pengaman. Berkas > 300 KB atau > 1920 px dikonversi ke WebP q80 bila hasilnya lebih kecil. Batas unggah 8 MB, GIF 3 MB.
3. **Penyajian** (`serveMedia`): hanya WebP, lebar baku 320/640/960/1280 (= 4 transformasi unik per gambar, bukan 14), tanpa transformasi bila asli sudah WebP dan tidak lebih lebar, cache 30 hari. Kunci berkas acak dan tidak pernah ditimpa.

## Dashboard → “Penggunaan Storage”
Juga tampil di Media Library. Menampilkan pemakaian vs kuota gratis 10 GB, jumlah/rata-rata/terbesar, unggahan 30 hari, per jenis berkas, penambahan per bulan, 5 gambar terbesar, gambar tak terpakai, potensi hemat, dan **Cek sinkron R2** (membandingkan D1 dengan isi bucket, mendeteksi objek yatim).

## Gambar lama
Tombol **Optimalkan gambar lama** memproses 3 gambar per permintaan: konversi ke WebP ≤ 1920 px dengan kunci baru, referensi di artikel diganti otomatis (`REPLACE` pada `articles.content`), objek lama dihapus. Gambar dengan penghematan < 15% dilewati. Butuh binding `IMAGES`. Tidak ada migrasi D1 baru.

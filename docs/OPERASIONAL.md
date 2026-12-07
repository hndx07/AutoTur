# Operasional Ototechpedia

## 1. Penyiapan pertama
```bash
npx wrangler d1 create ototechpedia            # salin database_id ke wrangler.jsonc
npx wrangler r2 bucket create ototechpedia-media
npm run db:migrate:remote && npm run db:seed:remote
npx wrangler secret put ANALYTICS_SALT
npm run deploy
```
Buat Access application dan isi `ADMIN_EMAILS`, `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD` sesuai `docs/CLOUDFLARE-ACCESS.md`. Setelah itu: isi **Pengaturan** (sosial; email publik tetap `info@autotechpedia.com`, diatur di `shared/text.ts`), unggah media, tulis artikel, kirim `https://autotur.ototechpedia.workers.dev/sitemap.xml` ke Google Search Console.

## 2. Model keamanan admin
- Login dikelola **Cloudflare Access** (path `/ruang-editor*`, `/api/admin*`, `/pratinjau*`), termasuk MFA, masa sesi, dan pencabutan sesi. Tidak ada password atau signup di aplikasi; `/api/auth/*` dan `/api/setup/admin` menjawab 410.
- Worker tetap memverifikasi JWT Access secara kriptografis di setiap `/api/admin/*` (issuer, audience, expiry, allowlist `ADMIN_EMAILS`) + Origin pada operasi tulis. Konfigurasi kosong = ditolak.
- `/ruang-editor/` tidak ditautkan dari halaman publik, `noindex`, `no-store`.
- Aktivitas dicatat di `activity_logs` (percobaan akses dengan JWT tidak valid, publikasi, perubahan, penghapusan, pengaturan).

## 3. Analytics
`beacon.js` → `POST /api/analytics/collect` (cek Origin, rate limit, bot/DNT/GPC diabaikan) → agregat harian (hari WIB). Tidak ada IP/UA mentah. Hash harian (IP+UA+`ANALYTICS_SALT`+tanggal) hanya untuk dedup dan dihapus cron setelah 2 hari; agregat disimpan 400 hari. "Pengunjung unik" = jumlah unik per hari yang dijumlahkan (estimasi, definisi tampil di dashboard). Cloudflare Web Analytics bersifat terpisah; sinkronisasi API belum dijanjikan.

## 4. Backup & restore
```bash
npm run db:backup                                  # ekspor SQL D1 ke backup/
npx wrangler d1 time-travel info ototechpedia          # D1 Time Travel (restore ≤ 30 hari)
npx wrangler d1 execute ototechpedia-restore --remote --file=backup/ototechpedia-YYYY-MM-DD.sql   # uji restore di DB terpisah
npx wrangler r2 object …  # atau rclone sync untuk bucket ototechpedia-media
```
Jadwalkan uji restore ke environment terpisah sebelum launch (kriteria penerimaan).

## 5. Checklist pra-rilis
- [ ] `npm run typecheck && npm run build && npm run check:release`
- [ ] Semua `/api/admin/*` → 401 tanpa JWT Access; `/api/auth/*` dan `/api/setup/admin` → 410
- [ ] Email di luar `ADMIN_EMAILS` ditolak oleh Access dan oleh Worker
- [ ] Draft tidak tampil publik & tidak di sitemap; `/pratinjau/:id` tidak dapat dibuka tanpa sesi Access
- [ ] Publikasi: halaman baru tampil ≤ 1 menit (versi cache naik); jadwal terbit via cron
- [ ] Ubah slug artikel tayang → redirect 301 benar; 404 benar untuk URL hilang
- [ ] Kunjungi halaman → muncul 1 pageview di Statistik; muat ulang cepat tidak menggandakan
- [ ] `robots.txt`, `sitemap*.xml`, `feed.xml`, JSON-LD (Rich Results Test), mobile & Core Web Vitals
- [ ] Backup D1/R2 + restore terpisah berhasil
- [ ] Tinjau teks halaman informasi (`worker/infoPages.ts`) — terutama kebijakan privasi — secara hukum

## 6. Migrasi data Supabase lama
Skema lama diarsipkan di `archive/supabase/`. Konten RUtusDev (layanan/leads/billing) tidak relevan untuk portal media dan tidak dimigrasikan.

## Pemecahan masalah: Dashboard / Statistik Galat 500
Penyebab paling umum: migrasi D1 belum dijalankan di database produksi (`wrangler deploy` tidak menjalankan migrasi), sehingga tabel `analytics_*` tidak ada.
- Worker kini membuat tabel analytics yang hilang secara otomatis (idempoten) dan Dashboard tetap tampil dengan pesan bila statistik belum terbaca.
- Tetap jalankan `npm run db:migrate:remote` (sudah menjadi bagian `npm run deploy`) agar skema D1 resmi dan tercatat.
- Bila Galat 500 muncul lagi, pesannya kini menyebut tabel/kolom yang hilang atau meminta `wrangler tail` untuk melihat log.

## Pembuat Prompt (admin)
Menu **Konten → Pembuat Prompt** membuat prompt untuk AI agent (artikel baru, SEO artikel yang sudah ada, kategori). Murni sisi-klien: tidak menyimpan data dan tidak memanggil AI. Hasil AI berupa blok Markdown berpenanda `@@ Nama Kolom`. Tempel seluruh hasil ke kotak **Impor dari AI** di paling atas Editor artikel (atau jendela Kategori): semua kolom (judul, slug, kategori, ringkasan, isi, tag, penulis, SEO, sumber) terisi sekaligus, batas karakter diterapkan otomatis. Nama penanda didefinisikan sekali di `shared/promptFields.ts` dan dipakai bersama oleh Pembuat Prompt dan importer.

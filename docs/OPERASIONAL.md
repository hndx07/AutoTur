# Operasional Ototechpedia

## 1. Penyiapan pertama
```bash
npx wrangler d1 create ototechpedia            # salin database_id ke wrangler.jsonc
npx wrangler r2 bucket create ototechpedia-media
npm run db:migrate:remote && npm run db:seed:remote
npx wrangler secret put BETTER_AUTH_SECRET && npx wrangler secret put ANALYTICS_SALT && npx wrangler secret put SETUP_TOKEN
npm run deploy
curl -X POST https://autotur.ototechpedia.workers.dev/api/setup/admin -H "X-Setup-Token: …" -H "Content-Type: application/json" -d '{"email":"…","password":"…(≥12)","name":"…"}'
npx wrangler secret delete SETUP_TOKEN     # tutup jalur provisioning
```
Setelah itu: isi **Pengaturan** (email kontak, sosial), unggah media, tulis artikel, kirim `https://autotur.ototechpedia.workers.dev/sitemap.xml` ke Google Search Console.

## 2. Model keamanan admin
- Tidak ada signup publik: rute Better Auth di luar allowlist (`worker/auth.ts`) dijawab 404; trigger D1 `single_admin_guard` menolak baris `user` kedua.
- `/ruang-editor/` tidak ditautkan dari mana pun, `noindex`, `no-store`. **Itu bukan kontrol keamanan** — setiap `/api/admin/*` memeriksa session server-side + Origin pada operasi tulis.
- Cookie: `HttpOnly`, `Secure` (HTTPS), `SameSite=Strict`. Login dibatasi 5×/menit/IP. Session 7 hari, dapat dicabut di *Profil Admin*.
- Aktivitas dicatat di `activity_logs` (login berhasil/gagal, publikasi, perubahan, penghapusan, pengaturan).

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
- [ ] Semua `/api/admin/*` → 401 tanpa session; `/api/auth/sign-up/email` → 404
- [ ] Akun kedua ditolak (coba `/api/setup/admin` lagi → 409/404)
- [ ] Draft tidak tampil publik & tidak di sitemap; `/pratinjau/:id` 404 tanpa login
- [ ] Publikasi: halaman baru tampil ≤ 1 menit (versi cache naik); jadwal terbit via cron
- [ ] Ubah slug artikel tayang → redirect 301 benar; 404 benar untuk URL hilang
- [ ] Kunjungi halaman → muncul 1 pageview di Statistik; muat ulang cepat tidak menggandakan
- [ ] `robots.txt`, `sitemap*.xml`, `feed.xml`, JSON-LD (Rich Results Test), mobile & Core Web Vitals
- [ ] Backup D1/R2 + restore terpisah berhasil
- [ ] Tinjau teks halaman informasi (`worker/infoPages.ts`) — terutama kebijakan privasi — secara hukum

## 6. Migrasi data Supabase lama
Skema lama diarsipkan di `archive/supabase/`. Konten RUtusDev (layanan/leads/billing) tidak relevan untuk portal media dan tidak dimigrasikan.

# Konfigurasi

## Binding (`wrangler.jsonc`)
| Nama | Fungsi |
|---|---|
| `DB` (D1) | Konten, log, analytics. Isi `database_id` setelah `wrangler d1 create ototechpedia`. |
| `MEDIA` (R2) | Bucket `ototechpedia-media` (buat: `wrangler r2 bucket create ototechpedia-media`). |
| `IMAGES` | Cloudflare Images binding: resize WebP responsif, kompresi sisi server, dan tombol “Optimalkan gambar lama”. Tanpa ini gambar disajikan apa adanya (unggahan baru tetap dikompres di browser). |
| `RATE_LIMITER_*` | Admin, upload, collect analytics, pencarian. |

## Variabel (tidak rahasia)
`SITE_URL` (wajib, domain utama; **jangan** diisi host `*.workers.dev`. Nilainya ada di `wrangler.jsonc` sehingga deploy tidak mengubahnya, `https://autotechpedia.com`; lokal `.dev.vars`: `http://localhost:8787`), `CSP_REPORT_ONLY` (`1` untuk uji CSP), `EXTRA_ORIGINS` (opsional, koma), `CF_BEACON_TOKEN` (opsional, token Cloudflare Web Analytics 32 hex).

## Login admin (Cloudflare Access) — lihat `docs/CLOUDFLARE-ACCESS.md`
Diisi di dashboard Worker (Variables and Secrets), bukan di `wrangler.jsonc`:

| Nama | Keterangan |
|---|---|
| `ADMIN_EMAILS` | Email admin yang diizinkan, pisahkan koma. |
| `CF_ACCESS_TEAM_DOMAIN` | `NAMA_TIM.cloudflareaccess.com` (tanpa `https://`). |
| `CF_ACCESS_AUD` | AUD tag aplikasi Access, pisahkan koma bila lebih dari satu. |

## Secret (`wrangler secret put NAMA`)
| Nama | Keterangan |
|---|---|
| `ANALYTICS_SALT` | ≥ 32 karakter acak; dasar hash harian pengunjung. |
| `CF_API_TOKEN`, `CF_ZONE_ID` | Opsional: purge cache edge setelah publikasi (izin Cache Purge). |

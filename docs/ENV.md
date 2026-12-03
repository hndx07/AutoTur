# Konfigurasi

## Binding (`wrangler.jsonc`)
| Nama | Fungsi |
|---|---|
| `DB` (D1) | Konten, Better Auth, log, analytics. Isi `database_id` setelah `wrangler d1 create ototechpedia`. |
| `MEDIA` (R2) | Bucket `ototechpedia-media` (buat: `wrangler r2 bucket create ototechpedia-media`). |
| `IMAGES` | Cloudflare Images binding; tanpa ini gambar disajikan apa adanya. |
| `RATE_LIMITER_*` | Login, admin, upload, collect analytics, pencarian. |

## Variabel (tidak rahasia)
`SITE_URL` (wajib, `https://autotur.ototechpedia.workers.dev`; lokal `.dev.vars`: `http://localhost:8787`), `CSP_REPORT_ONLY` (`1` untuk uji CSP), `EXTRA_ORIGINS` (opsional, koma), `CF_BEACON_TOKEN` (opsional, token Cloudflare Web Analytics 32 hex).

## Secret (`wrangler secret put NAMA`)
| Nama | Keterangan |
|---|---|
| `BETTER_AUTH_SECRET` | ≥ 32 karakter acak (`openssl rand -base64 32`). |
| `ANALYTICS_SALT` | ≥ 32 karakter acak; dasar hash harian pengunjung. |
| `SETUP_TOKEN` | Hanya untuk membuat admin; **hapus setelah dipakai**. |
| `CF_API_TOKEN`, `CF_ZONE_ID` | Opsional: purge cache edge setelah publikasi (izin Cache Purge). |

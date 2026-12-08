# Ototechpedia — portal pengetahuan & berita otomotif

Hasil transformasi repository RUtusDev menjadi CMS editorial sesuai dokumen *Rencana Implementasi Ototechpedia CMS* (v1.0, 2 Des 2026).

| Lapisan | Teknologi |
|---|---|
| Halaman publik | **SSR di Cloudflare Worker** (HTML + JSON-LD + sitemap + RSS), CSS `web/public/ototechpedia.css` |
| Panel admin `/ruang-editor/` | React 18 + Vite + TypeScript (tidak ditautkan dari halaman publik) |
| Database | Cloudflare **D1** (`db/migrations`) |
| Autentikasi admin | **Cloudflare Access** (JWT diverifikasi di Worker, allowlist email, MFA lewat policy Access) |
| Media | Cloudflare **R2** + Images binding (WebP responsif, kompresi saat unggah, analitik storage di Dashboard) |
| Analytics | First-party agregat di D1 (`/api/analytics/collect`) + Cloudflare Web Analytics opsional |

## Struktur
```
worker/   index.ts (router, cron) access.ts auth.ts admin.ts content.ts media.ts analytics.ts
          pages.ts queries.ts render.ts infoPages.ts sitemap.ts security.ts util.ts env.ts
shared/   types.ts text.ts markdown.ts   (dipakai Worker & admin: hasil pratinjau = hasil publik)
web/      ruang-editor/index.html, src/admin/* (termasuk PromptTool.tsx = Pembuat Prompt), public/ (css, beacon.js, ikon)
db/       migrations/0001..0005, seed.sql, seed-sample.sql (khusus dev)
archive/  supabase/ (arsip skema lama — tidak dipakai runtime)
docs/     ENV.md, OPERASIONAL.md, CLOUDFLARE-ACCESS.md
```

## Mulai cepat (lokal)
```bash
npm install
cp .dev.vars.example .dev.vars        # isi ANALYTICS_SALT; tambahkan SITE_URL=http://localhost:8787
npm run db:migrate:local && npm run db:seed:local
npm run build && npx wrangler dev
# panel admin memakai Cloudflare Access: aktifkan di deployment (docs/CLOUDFLARE-ACCESS.md); lokal tidak ada login admin
```
Produksi & checklist rilis: lihat `docs/OPERASIONAL.md`. Iklan AdSense: `docs/ADS.md`.

## Aset statis & cache
CSS/JS/logo publik dirujuk dengan `?v=<hash isi>` (`worker/assetVersion.ts`, dihasilkan oleh `scripts/asset-version.mjs` saat `npm run build`) dan disajikan `immutable` selama 1 tahun (`web/public/_headers`). Setelah mengubah berkas di `web/public/` (CSS, JS, logo WebP), jalankan `npm run build` dan commit `worker/assetVersion.ts`; `npm run check:release` gagal bila berkas ini usang.

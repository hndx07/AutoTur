# Ototechpedia — portal pengetahuan & berita otomotif

Hasil transformasi repository RUtusDev menjadi CMS editorial sesuai dokumen *Rencana Implementasi Ototechpedia CMS* (v1.0, 2 Des 2026).

| Lapisan | Teknologi |
|---|---|
| Halaman publik | **SSR di Cloudflare Worker** (HTML + JSON-LD + sitemap + RSS), CSS `web/public/ototechpedia.css` |
| Panel admin `/ruang-editor/` | React 18 + Vite + TypeScript (tidak ditautkan dari halaman publik) |
| Database | Cloudflare **D1** (`db/migrations`) |
| Autentikasi | **Better Auth** (email+password, satu admin, signup mati, trigger D1 menolak user ke-2) |
| Media | Cloudflare **R2** + Images binding (AVIF/WebP responsif) |
| Analytics | First-party agregat di D1 (`/api/analytics/collect`) + Cloudflare Web Analytics opsional |

## Struktur
```
worker/   index.ts (router, cron) auth.ts admin.ts content.ts media.ts analytics.ts
          pages.ts queries.ts render.ts infoPages.ts sitemap.ts security.ts util.ts env.ts
shared/   types.ts text.ts markdown.ts   (dipakai Worker & admin: hasil pratinjau = hasil publik)
web/      ruang-editor/index.html, src/admin/*, public/ (css, beacon.js, ikon)
db/       migrations/0001..0003, seed.sql, seed-sample.sql (khusus dev)
archive/  supabase/ (arsip skema lama — tidak dipakai runtime)
docs/     ENV.md, OPERASIONAL.md
```

## Mulai cepat (lokal)
```bash
npm install
cp .dev.vars.example .dev.vars        # isi secret; tambahkan SITE_URL=http://localhost:8787
npm run db:migrate:local && npm run db:seed:local
npm run build && npx wrangler dev
# buat admin (sekali):
curl -X POST localhost:8787/api/setup/admin -H "X-Setup-Token: <SETUP_TOKEN>" -H "Content-Type: application/json" \
  -d '{"email":"anda@contoh.id","password":"minimal-12-karakter","name":"Admin"}'
# lalu buka http://localhost:8787/ruang-editor/
```
Produksi & checklist rilis: lihat `docs/OPERASIONAL.md`.

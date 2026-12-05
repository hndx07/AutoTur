# Login admin Ototechpedia — Cloudflare Access

Panel admin (`/ruang-editor/`) memakai **Cloudflare Access**, sama seperti Rutusmaps. Tidak ada form login, password, atau sesi di aplikasi. Worker memverifikasi JWT Access pada setiap permintaan `/api/admin/*` dan `/pratinjau/*`: tanda tangan (JWKS Cloudflare), issuer, audience, masa berlaku, dan allowlist email. Konfigurasi kosong atau salah = akses ditolak (401 / 404 untuk pratinjau).

## 1. Buat Access application
Zero Trust → Access → Applications → **Add an application → Self-hosted**. Gunakan hostname Worker yang sama dengan `SITE_URL` (boleh `*.workers.dev`; custom domain lebih disarankan untuk produksi).

Lindungi **hanya** tiga path berikut (jangan aktifkan *Protect this Worker*, karena halaman publik harus tetap terbuka):

| Path | Fungsi |
|---|---|
| `/ruang-editor*` | halaman panel admin |
| `/api/admin*` | API admin |
| `/pratinjau*` | pratinjau draft (hanya dapat dibuka admin) |

Boleh satu aplikasi dengan tiga path, atau tiga aplikasi terpisah. Pada aplikasi:

- Policy **Allow**, Include → **Emails** = email admin. Jangan membuat policy untuk `Everyone`.
- Aktifkan **Independent MFA** (authenticator app/TOTP) dan wajibkan di policy. One-time PIN email saja bukan MFA.
- Catat **Application Audience (AUD) Tag** tiap aplikasi.

## 2. Isi variabel Worker
Dashboard Worker → **Settings → Variables and Secrets** (tidak ikut `wrangler.jsonc`; `keep_vars` sudah aktif sehingga tidak hilang saat deploy):

```
ADMIN_EMAILS          = email-admin@contoh.com            (pisahkan koma bila lebih dari satu)
CF_ACCESS_TEAM_DOMAIN = NAMA_TIM.cloudflareaccess.com     (tanpa https://)
CF_ACCESS_AUD         = AUD_1,AUD_2,AUD_3                 (satu AUD bila memakai satu aplikasi)
```

## 3. Deploy
```bash
npm ci && npm run typecheck && npm run build && npm run check:release
npx wrangler deploy
```

## 4. Pengujian wajib
1. Buka `…/ruang-editor/` di jendela incognito → diarahkan ke login Cloudflare Access. Email di luar allowlist harus ditolak.
2. Setelah login, dashboard tampil dan baca/tulis artikel serta unggah media berfungsi.
3. `…/api/admin/me` tanpa sesi → ditolak. Permintaan langsung tanpa header `Cf-Access-Jwt-Assertion` → 401.
4. `…/pratinjau/<id>` tanpa sesi → tidak menampilkan draft.
5. Halaman publik, sitemap, RSS, dan media tetap terbuka tanpa login.
6. Tombol **Keluar** mengakhiri sesi; membuka panel lagi meminta autentikasi ulang.
7. `/api/auth/*` dan `/api/setup/admin` menjawab 410 (login lama sudah dipensiunkan).

## Catatan
- Menambah admin: tambahkan email ke `ADMIN_EMAILS` **dan** ke policy Allow Access.
- Pengembangan lokal (`wrangler dev`) tidak punya JWT Access, jadi panel admin tertutup secara sengaja. Uji panel admin pada deployment yang dilindungi Access.
- Dependensi `better-auth`, `kysely`, `kysely-d1` tidak lagi dipakai kode. Opsional dibersihkan: `npm uninstall better-auth kysely kysely-d1`. Tabel `user/session/account/verification` di D1 dibiarkan (tidak berbahaya).

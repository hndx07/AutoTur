// Gerbang rilis sederhana (dijalankan oleh `npm run deploy` dan CI). Gagal = ada hal yang melanggar rencana implementasi.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const fails = [], walk = (d, out = []) => { for (const f of readdirSync(d)) { const p = join(d, f); if (f === 'node_modules' || f === 'dist') continue; statSync(p).isDirectory() ? walk(p, out) : out.push(p); } return out; };
const src = [...walk('worker'), ...walk('web/src'), ...walk('shared')].filter(f => /\.(ts|tsx)$/.test(f));
for (const f of src) if (/supabase/i.test(readFileSync(f, 'utf8'))) fails.push(`Sisa referensi Supabase di runtime: ${f}`);

const wr = readFileSync('wrangler.jsonc', 'utf8');
if (!/"d1_databases"/.test(wr)) fails.push('wrangler.jsonc: binding D1 tidak ada');
if (/GANTI_DENGAN_DATABASE_ID/.test(wr)) fails.push('wrangler.jsonc: database_id D1 masih placeholder (jalankan `wrangler d1 create ototechpedia`)');
if (!/"MEDIA"/.test(wr)) fails.push('wrangler.jsonc: binding R2 MEDIA tidak ada');
if (/"SITE_URL"\s*:\s*"https?:\/\/[^"]*workers\.dev/i.test(wr)) fails.push('wrangler.jsonc: SITE_URL tidak boleh host *.workers.dev (harus domain utama autotechpedia.com)');
if (/SUPABASE|SERVICE_ROLE/i.test(wr)) fails.push('wrangler.jsonc: variabel Supabase masih ada');

// Tidak boleh ada tautan login/admin di halaman publik.
for (const f of ['worker/render.ts', 'worker/pages.ts', 'worker/infoPages.ts']) if (/ruang-editor|\/login|\/admin/i.test(readFileSync(f, 'utf8'))) fails.push(`${f}: menautkan area admin dari halaman publik`);
// Login admin = Cloudflare Access (verifikasi JWT di Worker). Tidak boleh ada sisa autentikasi password/Better Auth.
const auth = readFileSync('worker/auth.ts', 'utf8'), access = readFileSync('worker/access.ts', 'utf8');
if (!/verifyAccessRequest/.test(auth)) fails.push('auth.ts: tidak memakai verifyAccessRequest (Cloudflare Access)');
for (const [re, what] of [[/RS256/, 'algoritma RS256'], [/claims\.iss/, 'issuer'], [/audExpected/, 'audience'], [/claims\.exp/, 'masa berlaku'], [/allow\.has\(email\)/, 'allowlist email'], [/crypto\.subtle\.verify/, 'verifikasi tanda tangan']]) if (!re.test(access)) fails.push(`access.ts: pemeriksaan ${what} hilang`);
for (const f of src) if (/better-auth|kysely|sign-in\/email/i.test(readFileSync(f, 'utf8'))) fails.push(`Sisa Better Auth di runtime: ${f}`);
// Semua rute /api/admin harus lewat requireAdmin.
if (!/requireAdmin\(req, env\)[\s\S]*unauthorized/.test(readFileSync('worker/admin.ts', 'utf8'))) fails.push('admin.ts: guard session tidak ditemukan');
if (!existsSync('web/ruang-editor/index.html')) fails.push('web/ruang-editor/index.html hilang');

// Versi aset (hash isi) harus mutakhir: aset statis di-cache 1 tahun (immutable) dan hanya diperbarui lewat ?v=<hash>.
if (spawnSync(process.execPath, ['scripts/asset-version.mjs', '--check'], { stdio: 'inherit' }).status !== 0) fails.push('worker/assetVersion.ts usang (jalankan npm run build)');

if (fails.length) { console.error('✗ check-release gagal:\n - ' + fails.join('\n - ')); process.exit(1); }
console.log('✓ check-release lulus');

// Gerbang rilis sederhana (dijalankan oleh `npm run deploy` dan CI). Gagal = ada hal yang melanggar rencana implementasi.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const fails = [], walk = (d, out = []) => { for (const f of readdirSync(d)) { const p = join(d, f); if (f === 'node_modules' || f === 'dist') continue; statSync(p).isDirectory() ? walk(p, out) : out.push(p); } return out; };
const src = [...walk('worker'), ...walk('web/src'), ...walk('shared')].filter(f => /\.(ts|tsx)$/.test(f));
for (const f of src) if (/supabase/i.test(readFileSync(f, 'utf8'))) fails.push(`Sisa referensi Supabase di runtime: ${f}`);

const wr = readFileSync('wrangler.jsonc', 'utf8');
if (!/"d1_databases"/.test(wr)) fails.push('wrangler.jsonc: binding D1 tidak ada');
if (/GANTI_DENGAN_DATABASE_ID/.test(wr)) fails.push('wrangler.jsonc: database_id D1 masih placeholder (jalankan `wrangler d1 create ototechpedia`)');
if (!/"MEDIA"/.test(wr)) fails.push('wrangler.jsonc: binding R2 MEDIA tidak ada');
if (/SUPABASE|SERVICE_ROLE/i.test(wr)) fails.push('wrangler.jsonc: variabel Supabase masih ada');

// Tidak boleh ada tautan login/admin di halaman publik.
for (const f of ['worker/render.ts', 'worker/pages.ts', 'worker/infoPages.ts']) if (/ruang-editor|\/login|\/admin/i.test(readFileSync(f, 'utf8'))) fails.push(`${f}: menautkan area admin dari halaman publik`);
// Registrasi publik harus tetap mati.
const auth = readFileSync('worker/auth.ts', 'utf8');
if (!/disableSignUp: !opts\.allowSignUp/.test(auth)) fails.push('auth.ts: disableSignUp tidak terkunci');
if (/'sign-up/.test(auth.split('AUTH_ALLOW')[1]?.split('\n')[0] ?? '')) fails.push('auth.ts: rute sign-up masuk allowlist');
if (!/single_admin_guard/.test(readFileSync('db/migrations/0001_auth_better_auth.sql', 'utf8'))) fails.push('migrasi: trigger single_admin_guard hilang');
// Semua rute /api/admin harus lewat requireAdmin.
if (!/requireAdmin\(req, env\)[\s\S]*unauthorized/.test(readFileSync('worker/admin.ts', 'utf8'))) fails.push('admin.ts: guard session tidak ditemukan');
if (!existsSync('web/ruang-editor/index.html')) fails.push('web/ruang-editor/index.html hilang');

if (fails.length) { console.error('✗ check-release gagal:\n - ' + fails.join('\n - ')); process.exit(1); }
console.log('✓ check-release lulus');

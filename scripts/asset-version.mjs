// Menghitung versi aset statis publik dari ISI berkas (hash), lalu menulis worker/assetVersion.ts.
// Dengan begini ?v=… di HTML otomatis berubah setiap CSS/JS/logo berubah, sehingga aset boleh di-cache 1 tahun (immutable) tanpa risiko versi basi.
// Dijalankan oleh `npm run build`. `--check` hanya memeriksa (dipakai check-release & CI): gagal bila berkas belum diperbarui.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

export const FILES = ['ototechpedia.css', 'beacon.js', 'hero-slider.js', 'history-slider.js', 'ads-init.js', 'logo-mark.webp', 'logo-mark-sm.webp'];
const OUT = 'worker/assetVersion.ts';
export const compute = () => {
  const h = createHash('sha256');
  for (const f of FILES) { h.update(f); h.update(readFileSync(`web/public/${f}`)); }
  return h.digest('hex').slice(0, 10);
};
const content = (v) => `// DIHASILKAN oleh scripts/asset-version.mjs (npm run build). Jangan disunting manual.\n/** Hash isi aset statis publik (CSS, JS, logo): memutus cache browser & cache halaman di edge hanya bila aset benar-benar berubah. */\nexport const ASSET_V = '${v}';\n`;

if (process.argv[1] && process.argv[1].endsWith('asset-version.mjs')) {
  const v = compute(), want = content(v), have = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
  if (process.argv.includes('--check')) {
    if (have !== want) { console.error(`✗ ${OUT} usang: aset statis berubah. Jalankan \`npm run build\` (atau \`node scripts/asset-version.mjs\`) lalu commit.`); process.exit(1); }
    console.log('✓ versi aset sesuai:', v);
  } else { if (have !== want) writeFileSync(OUT, want); console.log('versi aset:', v); }
}

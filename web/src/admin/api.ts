// Klien API admin. Autentikasi = Cloudflare Access (sama dengan Rutusmaps): cookie CF_Authorization dikirim same-origin,
// JWT diverifikasi ulang di Worker. Tidak ada form login, password, atau token di JavaScript.
let onExpire: () => void = () => {};
export const setOnExpire = (f: () => void) => { onExpire = f; };
export const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const signOut = () => {
  // Endpoint logout Cloudflare Access mencabut cookie pada hostname aplikasi.
  location.assign(`/cdn-cgi/access/logout?returnTo=${encodeURIComponent(location.origin + '/')}`);
};

const MSG: Record<string, string> = {
  title: 'Judul wajib diisi.', slug: 'Slug tidak valid (huruf kecil, angka, tanda hubung; bukan kata yang dicadangkan).', slug_taken: 'Slug sudah dipakai artikel/kategori lain.',
  category: 'Pilih kategori yang valid.', content_empty: 'Isi artikel masih kosong.', date: 'Tanggal tidak valid.', canonical: 'Canonical harus URL https://.',
  type: 'Hanya PNG, JPG, WebP, atau GIF.', size: 'Ukuran berkas maksimal 8 MB (setelah dikompres otomatis).', gif_size: 'GIF maksimal 3 MB. GIF animasi sangat boros storage: perkecil, atau pakai gambar statis/WebP.', rate: 'Terlalu banyak permintaan, coba lagi sebentar.', origin: 'Permintaan ditolak (origin tidak sah).',
  in_use: 'Masih dipakai.', conflict: 'Data bentrok dengan data yang sudah ada.', server: 'Terjadi kesalahan di server.', source: 'Path asal harus diawali / dan bukan /api atau /ruang-editor.', target: 'Tujuan harus path (/…) atau URL https://.', loop: 'Asal dan tujuan sama.',
};
async function authFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest'); // Access menjawab 401 (bukan redirect HTML) untuk sesi AJAX yang kedaluwarsa.
  const r = await fetch(url, { ...init, headers, credentials: 'same-origin', cache: 'no-store' });
  if (r.status === 401) { onExpire(); throw new Error('Akses Cloudflare Access tidak ditemukan atau sesi berakhir. Muat ulang dan login kembali.'); }
  return r;
}
async function fail(r: Response): Promise<never> {
  const d = (await r.json().catch(() => ({}))) as { error?: string; detail?: string };
  throw new Error(d.detail || (d.error && MSG[d.error]) || d.error || `Galat ${r.status}`);
}
const NOT_JSON = 'Respons bukan JSON. Periksa policy Cloudflare Access untuk /api/admin*.';
export async function api<T = any>(path: string, o: { method?: string; json?: unknown; body?: BodyInit } = {}): Promise<T> {
  const r = await authFetch('/api/admin/' + path, { method: o.method || 'GET', body: o.json !== undefined ? JSON.stringify(o.json) : o.body, headers: o.json !== undefined ? { 'Content-Type': 'application/json' } : {} });
  if (!r.ok) await fail(r);
  if (!(r.headers.get('content-type') || '').includes('application/json')) throw new Error(NOT_JSON);
  return (await r.json().catch(() => ({}))) as T;
}
// Kompresi di browser SEBELUM unggah: sisi terpanjang ≤ 1920 px, WebP kualitas 0,8 (EXIF/GPS ikut terbuang). GIF & WebP animasi dibiarkan.
// Hasil dipakai hanya bila lebih kecil; bila gagal (browser lama), berkas asli dikirim dan Worker tetap menjaga efisiensi.
const MAX_EDGE = 1920, SKIP_BYTES = 150 * 1024;
export async function compressImage(file: File): Promise<File> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return file;
  try {
    if (file.type === 'image/webp') { const h = new Uint8Array(await file.slice(0, 32).arrayBuffer()); if (h.length > 21 && h[12] === 0x56 && h[13] === 0x50 && h[14] === 0x38 && h[15] === 0x58 && (h[20] & 2)) return file; }
    const bmp = await createImageBitmap(file), scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size <= SKIP_BYTES) { bmp.close(); return file; }
    const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale)), c = document.createElement('canvas');
    c.width = w; c.height = h; const g = c.getContext('2d');
    if (!g) { bmp.close(); return file; }
    g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, w, h); bmp.close();
    const blob = await new Promise<Blob | null>(r => c.toBlob(r, 'image/webp', 0.8));
    if (!blob || blob.type !== 'image/webp' || (scale === 1 && blob.size >= file.size)) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' });
  } catch { return file; }
}
export async function upload(file: File, alt = '') {
  return api<import('../../../shared/types').MediaRow>('media?alt=' + encodeURIComponent(alt), { method: 'POST', body: await compressImage(file) });
}

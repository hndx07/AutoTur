// Klien API admin. Autentikasi memakai cookie session Better Auth (HttpOnly, SameSite=Strict) — tidak ada token di JavaScript.
let onExpire: () => void = () => {};
export const setOnExpire = (f: () => void) => { onExpire = f; };
export const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

const MSG: Record<string, string> = {
  title: 'Judul wajib diisi.', slug: 'Slug tidak valid (huruf kecil, angka, tanda hubung; bukan kata yang dicadangkan).', slug_taken: 'Slug sudah dipakai artikel/kategori lain.',
  category: 'Pilih kategori yang valid.', content_empty: 'Isi artikel masih kosong.', date: 'Tanggal tidak valid.', canonical: 'Canonical harus URL https://.',
  type: 'Hanya PNG, JPG, WebP, atau GIF.', size: 'Ukuran berkas maksimal 8 MB.', rate: 'Terlalu banyak permintaan, coba lagi sebentar.', origin: 'Permintaan ditolak (origin tidak sah).',
  in_use: 'Masih dipakai.', conflict: 'Data bentrok dengan data yang sudah ada.', server: 'Terjadi kesalahan di server.', source: 'Path asal harus diawali / dan bukan /api atau /ruang-editor.', target: 'Tujuan harus path (/…) atau URL https://.', loop: 'Asal dan tujuan sama.',
};
async function fail(r: Response): Promise<never> {
  const d = (await r.json().catch(() => ({}))) as { error?: string; detail?: string };
  throw new Error(d.detail || (d.error && MSG[d.error]) || d.error || `Galat ${r.status}`);
}
export async function api<T = any>(path: string, o: { method?: string; json?: unknown; body?: BodyInit } = {}): Promise<T> {
  const r = await fetch('/api/admin/' + path, { method: o.method || 'GET', credentials: 'same-origin', body: o.json !== undefined ? JSON.stringify(o.json) : o.body, headers: o.json !== undefined ? { 'Content-Type': 'application/json' } : {} });
  if (r.status === 401) { onExpire(); throw new Error('Sesi berakhir. Masuk lagi.'); }
  if (!r.ok) await fail(r);
  return (await r.json().catch(() => ({}))) as T;
}
export async function upload(file: File, alt = '') {
  return api<import('../../../shared/types').MediaRow>('media?alt=' + encodeURIComponent(alt), { method: 'POST', body: file });
}

// Better Auth (langsung, same-origin)
async function auth<T = any>(path: string, method = 'GET', body?: unknown): Promise<{ ok: boolean; status: number; data: T | null }> {
  const r = await fetch('/api/auth/' + path, { method, credentials: 'same-origin', headers: body !== undefined || method === 'POST' ? { 'Content-Type': 'application/json' } : {}, body: body !== undefined ? JSON.stringify(body) : method === 'POST' ? '{}' : undefined });
  return { ok: r.ok, status: r.status, data: (await r.json().catch(() => null)) as T | null };
}
export const authApi = {
  session: async () => { const r = await auth<{ user?: { id: string; email: string; name: string } } | null>('get-session'); return r.ok ? r.data?.user ?? null : null; },
  login: (email: string, password: string) => auth('sign-in/email', 'POST', { email, password }),
  logout: () => auth('sign-out', 'POST'),
  changePassword: (currentPassword: string, newPassword: string, revokeOtherSessions: boolean) => auth('change-password', 'POST', { currentPassword, newPassword, revokeOtherSessions }),
  sessions: () => auth<{ id: string; token: string; createdAt: string; expiresAt: string; ipAddress?: string; userAgent?: string }[]>('list-sessions'),
  revoke: (token: string) => auth('revoke-session', 'POST', { token }),
  revokeOthers: () => auth('revoke-other-sessions', 'POST'),
};

// Media: upload tervalidasi (magic bytes), kunci acak, R2, penyajian publik dengan Cloudflare Images.
import type { Env } from './env';
import { json, clean, uuid, nowIso, log, bumpContent } from './util';

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_GIF = 3 * 1024 * 1024; // GIF animasi sangat boros; tidak dapat dikompres di Worker.
const KEY_RE = /^uploads\/[0-9a-f-]{36}\.(png|jpg|webp|gif)$/;
// Hanya lebar yang benar-benar dipakai situs/admin (render.ts, markdown.ts, admin). Setiap lebar = 1 transformasi unik yang ditagih.
const IMG_WIDTHS = [320, 640, 960, 1280];
// Kebijakan hemat: sisi terpanjang ≤ 1920 px, WebP kualitas 80; berkas ≤ 300 KB dan ≤ 1920 px tidak disentuh.
const OPT_MAX_W = 1920, OPT_MIN_BYTES = 300 * 1024, OPT_QUALITY = 80;
export const R2_QUOTA_BYTES = 10 * 1024 ** 3; // kuota gratis R2 (10 GB-bulan)
type Sniffed = { mime: string; ext: string; w: number | null; h: number | null };

// Jenis & dimensi ditentukan dari ISI berkas, bukan dari header Content-Type klien.
function sniff(b: Uint8Array): Sniffed | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: 'image/png', ext: 'png', w: dv.getUint32(16), h: dv.getUint32(20) };
  if (b.length > 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return { mime: 'image/gif', ext: 'gif', w: dv.getUint16(6, true), h: dv.getUint16(8, true) };
  if (b.length > 30 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    let w: number | null = null, h: number | null = null;
    const t = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (t === 'VP8X') { w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16)); h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16)); }
    else if (t === 'VP8 ') { w = dv.getUint16(26, true) & 0x3fff; h = dv.getUint16(28, true) & 0x3fff; }
    else if (t === 'VP8L') { const x = dv.getUint32(21, true); w = (x & 0x3fff) + 1; h = ((x >> 14) & 0x3fff) + 1; }
    return { mime: 'image/webp', ext: 'webp', w, h };
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2, w: number | null = null, h: number | null = null;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { h = dv.getUint16(i + 5); w = dv.getUint16(i + 7); break; }
      i += 2 + dv.getUint16(i + 2);
    }
    return { mime: 'image/jpeg', ext: 'jpg', w, h };
  }
  return null;
}

const isAnimatedWebp = (b: Uint8Array) => b.length > 21 && String.fromCharCode(b[12], b[13], b[14], b[15]) === 'VP8X' && (b[20] & 0x02) !== 0;

/** Kecilkan & ubah ke WebP lewat binding Images. null = tidak perlu / tidak bisa (GIF, WebP animasi, tanpa binding, galat). */
async function optimize(env: Env, buf: Uint8Array, t: Sniffed, force: boolean): Promise<{ buf: Uint8Array; t: Sniffed } | null> {
  if (!env.IMAGES || t.ext === 'gif' || isAnimatedWebp(buf)) return null;
  if (!force && buf.length <= OPT_MIN_BYTES && (t.w ?? 0) <= OPT_MAX_W) return null;
  try {
    const out = (await env.IMAGES.input(new Blob([buf as unknown as BlobPart]).stream()).transform({ width: OPT_MAX_W, fit: 'scale-down' }).output({ format: 'image/webp', quality: OPT_QUALITY })).response();
    const nb = new Uint8Array(await out.arrayBuffer()), nt = sniff(nb);
    return nt && nt.ext === 'webp' ? { buf: nb, t: nt } : null;
  } catch (e) { console.error('optimize', e); return null; }
}

// Ekspresi SQL "media ini dipakai artikel" (dipakai bersama oleh daftar, statistik, dan pembersihan).
const USED = 'EXISTS (SELECT 1 FROM articles a WHERE a.cover_media_id = m.id OR a.og_media_id = m.id OR instr(a.content, m.object_key) > 0)';
// Kandidat optimasi: bukan GIF, dan (besar, atau lebih lebar dari 1920 px, atau PNG yang cukup besar).
const CANDIDATE = `m.mime_type != 'image/gif' AND (m.size_bytes > ${OPT_MIN_BYTES} OR COALESCE(m.width, 0) > ${OPT_MAX_W} OR (m.mime_type = 'image/png' AND m.size_bytes > 100000))`;

export async function mediaList(env: Env, url: URL) {
  const n = Math.floor(Number(url.searchParams.get('page'))), page = n >= 1 ? Math.min(n, 100000) : 1, per = 24;
  const [rows, total] = await Promise.all([
    env.DB.prepare(`SELECT m.*, (SELECT COUNT(*) FROM articles a WHERE a.cover_media_id = m.id OR a.og_media_id = m.id OR instr(a.content, m.object_key) > 0) AS used_in
      FROM media m ORDER BY m.created_at DESC LIMIT ? OFFSET ?`).bind(per, (page - 1) * per).all(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM media').first<{ n: number }>(),
  ]);
  return json({ rows: rows.results, total: total?.n ?? 0, page, per });
}

export async function mediaUpload(env: Env, req: Request, url: URL, me: { id: string }, ctx: ExecutionContext) {
  const len = Number(req.headers.get('Content-Length') || 0);
  if (len > MAX_BYTES) return json({ error: 'size' }, 413);
  const buf = new Uint8Array(await req.arrayBuffer());
  if (buf.length === 0 || buf.length > MAX_BYTES) return json({ error: 'size' }, 413);
  let t = sniff(buf); if (!t) return json({ error: 'type' }, 415);
  if (t.ext === 'gif' && buf.length > MAX_GIF) return json({ error: 'gif_size' }, 413);
  // Jaring pengaman sisi server (klien admin sudah mengompres lebih dulu): hanya disimpan bila hasilnya lebih kecil.
  const original = buf.length; let data: Uint8Array = buf;
  const o = await optimize(env, buf, t, false);
  if (o && o.buf.length < buf.length) { data = o.buf; t = o.t; }
  const id = uuid(), key = `uploads/${uuid()}.${t.ext}`;
  await env.MEDIA.put(key, data as unknown as ArrayBuffer, { httpMetadata: { contentType: t.mime, cacheControl: 'public, max-age=31536000, immutable' } });
  const alt = clean(url.searchParams.get('alt'), 200);
  try {
    await env.DB.prepare('INSERT INTO media (id, object_key, mime_type, size_bytes, width, height, alt_text, caption, is_public, created_at) VALUES (?,?,?,?,?,?,?,?,1,?)')
      .bind(id, key, t.mime, data.length, t.w, t.h, alt, '', nowIso()).run();
  } catch (e) { await env.MEDIA.delete(key); throw e; }
  await log(env, me.id, 'upload', 'media', id, 'success', { bytes: data.length, original_bytes: original });
  return json({ id, object_key: key, mime_type: t.mime, size_bytes: data.length, width: t.w, height: t.h, alt_text: alt, caption: '', credit: '', is_public: 1 }, 201);
}

export async function mediaUpdate(env: Env, req: Request, me: { id: string }, id: string, ctx: ExecutionContext) {
  const b = (await req.json().catch(() => null)) as any; if (!b) return json({ error: 'body' }, 400);
  const r = await env.DB.prepare('UPDATE media SET alt_text = ?, caption = ?, credit = ?, is_public = ? WHERE id = ?').bind(clean(b.alt_text, 200), clean(b.caption, 300), clean(b.credit, 200), b.is_public === 0 || b.is_public === false ? 0 : 1, id).run();
  if (!r.meta.changes) return json({ error: 'not_found' }, 404);
  await log(env, me.id, 'update', 'media', id); await bumpContent(env, ctx);
  return json({ ok: true });
}

async function usage(env: Env, id: string, key: string) {
  return (await env.DB.prepare('SELECT COUNT(*) AS n FROM articles WHERE cover_media_id = ?1 OR og_media_id = ?1 OR instr(content, ?2) > 0').bind(id, key).first<{ n: number }>())?.n ?? 0;
}
export async function mediaDelete(env: Env, me: { id: string }, id: string, ctx: ExecutionContext) {
  const m = await env.DB.prepare('SELECT object_key FROM media WHERE id = ?').bind(id).first<{ object_key: string }>();
  if (!m) return json({ error: 'not_found' }, 404);
  const n = await usage(env, id, m.object_key);
  if (n > 0) return json({ error: 'in_use', detail: `Media dipakai di ${n} artikel. Lepaskan dulu sebelum menghapus.` }, 409);
  await env.MEDIA.delete(m.object_key);
  await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id).run();
  await log(env, me.id, 'delete', 'media', id); await bumpContent(env, ctx);
  return json({ ok: true });
}
/** Hapus semua media yang tidak dipakai artikel. Dengan ?r2=1 juga hapus objek R2 yatim (ada di R2, tak ada di D1). */
export async function mediaCleanup(env: Env, me: { id: string }, ctx: ExecutionContext, url?: URL) {
  const all = await env.DB.prepare(`SELECT m.id, m.object_key, m.size_bytes FROM media m WHERE NOT ${USED}`).all<{ id: string; object_key: string; size_bytes: number }>();
  let bytes = 0;
  for (const m of all.results) { await env.MEDIA.delete(m.object_key); await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(m.id).run(); bytes += m.size_bytes; }
  let orphans = { count: 0, bytes: 0 };
  let r2Removed = 0;
  if (url?.searchParams.get('r2') === '1') { const s = await r2Scan(env, true); orphans = s.orphans; r2Removed = s.removed; }
  await log(env, me.id, 'cleanup', 'media', null, 'success', { removed: all.results.length, bytes, r2_orphans_removed: r2Removed });
  return json({ removed: all.results.length, bytes, r2_orphans_removed: r2Removed, r2_orphans_found: orphans.count });
}

/** Pindai bucket R2: total objek/byte nyata dan objek yatim. remove=true menghapus yatim yang berumur > 10 menit (upload yang sedang berjalan aman). */
async function r2Scan(env: Env, remove: boolean) {
  const known = new Set((await env.DB.prepare('SELECT object_key FROM media').all<{ object_key: string }>()).results.map(r => r.object_key));
  let cursor: string | undefined, objects = 0, bytes = 0; const orphans = { count: 0, bytes: 0 }, stale: string[] = [];
  for (let i = 0; i < 20; i++) { // maks 20.000 objek per pindaian
    const l = await env.MEDIA.list({ prefix: 'uploads/', cursor, limit: 1000 });
    for (const o of l.objects) {
      objects++; bytes += o.size;
      if (!known.has(o.key)) { orphans.count++; orphans.bytes += o.size; if (Date.now() - o.uploaded.getTime() > 600000) stale.push(o.key); }
    }
    if (!l.truncated) break; cursor = l.cursor;
  }
  if (remove) for (let i = 0; i < stale.length; i += 500) await env.MEDIA.delete(stale.slice(i, i + 500));
  return { objects, bytes, orphans, removed: remove ? stale.length : 0 };
}

/** Optimalkan media LAMA bertahap (3 per panggilan; klien mengulang dengan ?after=<id terakhir>). Kunci baru (.webp) + tulis ulang referensi di artikel. */
export async function mediaOptimize(env: Env, me: { id: string }, url: URL, ctx: ExecutionContext) {
  if (!env.IMAGES) return json({ error: 'no_images', detail: 'Binding IMAGES belum aktif di wrangler.jsonc, optimasi gambar lama tidak dapat dijalankan.' }, 400);
  const after = clean(url.searchParams.get('after'), 64);
  const rows = await env.DB.prepare(`SELECT m.id, m.object_key, m.size_bytes FROM media m WHERE m.id > ? AND ${CANDIDATE} ORDER BY m.id LIMIT 3`).bind(after).all<{ id: string; object_key: string; size_bytes: number }>();
  let processed = 0, skipped = 0, saved = 0, rewritten = false;
  for (const m of rows.results) {
    const src = await env.MEDIA.get(m.object_key); if (!src) { skipped++; continue; }
    const buf = new Uint8Array(await src.arrayBuffer()), t = sniff(buf); if (!t) { skipped++; continue; }
    const o = await optimize(env, buf, t, true);
    if (!o || o.buf.length > buf.length * 0.85) { skipped++; continue; } // hemat < 15% → biarkan
    const key = `uploads/${uuid()}.webp`;
    await env.MEDIA.put(key, o.buf, { httpMetadata: { contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' } });
    try {
      await env.DB.batch([
        env.DB.prepare('UPDATE media SET object_key = ?, mime_type = ?, size_bytes = ?, width = ?, height = ? WHERE id = ?').bind(key, 'image/webp', o.buf.length, o.t.w, o.t.h, m.id),
        env.DB.prepare('UPDATE articles SET content = REPLACE(content, ?1, ?2) WHERE instr(content, ?1) > 0').bind(m.object_key, key),
      ]);
    } catch (e) { await env.MEDIA.delete(key); console.error('optimize db', e); skipped++; continue; }
    await env.MEDIA.delete(m.object_key);
    processed++; saved += buf.length - o.buf.length; rewritten = true;
  }
  if (rewritten) await bumpContent(env, ctx);
  if (processed) await log(env, me.id, 'optimize', 'media', null, 'success', { processed, saved_bytes: saved });
  const last = rows.results.length ? rows.results[rows.results.length - 1].id : after;
  return json({ processed, skipped, saved_bytes: saved, next: last, done: rows.results.length < 3 });
}

/** Analitik penggunaan storage media: dari D1 (cepat) + opsional ?scan=1 untuk membandingkan dengan isi R2 sebenarnya. */
export async function storageSummary(env: Env, url: URL) {
  const one = <T>(sql: string) => env.DB.prepare(sql).first<T>();
  const [tot, byType, unused, cand, largest, monthly] = await Promise.all([
    one<{ n: number; b: number; mx: number }>('SELECT COUNT(*) AS n, COALESCE(SUM(size_bytes),0) AS b, COALESCE(MAX(size_bytes),0) AS mx FROM media'),
    env.DB.prepare('SELECT mime_type AS mime, COUNT(*) AS count, SUM(size_bytes) AS bytes FROM media GROUP BY mime_type ORDER BY bytes DESC').all<{ mime: string; count: number; bytes: number }>(),
    one<{ n: number; b: number }>(`SELECT COUNT(*) AS n, COALESCE(SUM(m.size_bytes),0) AS b FROM media m WHERE NOT ${USED}`),
    one<{ n: number; b: number }>(`SELECT COUNT(*) AS n, COALESCE(SUM(m.size_bytes),0) AS b FROM media m WHERE ${CANDIDATE}`),
    env.DB.prepare(`SELECT m.id, m.object_key, m.mime_type, m.size_bytes, m.width, m.height, m.alt_text, CASE WHEN ${USED} THEN 1 ELSE 0 END AS used FROM media m ORDER BY m.size_bytes DESC LIMIT 5`).all(),
    env.DB.prepare("SELECT substr(created_at,1,7) AS month, COUNT(*) AS count, SUM(size_bytes) AS bytes FROM media GROUP BY month ORDER BY month DESC LIMIT 6").all<{ month: string; count: number; bytes: number }>(),
  ]);
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(size_bytes),0) AS b FROM media WHERE created_at >= ?').bind(since).first<{ n: number; b: number }>();
  let r2: { objects: number; bytes: number; orphans: { count: number; bytes: number } } | null = null;
  if (url.searchParams.get('scan') === '1') { const s = await r2Scan(env, false); r2 = { objects: s.objects, bytes: s.bytes, orphans: s.orphans }; }
  const n = tot?.n ?? 0, b = tot?.b ?? 0;
  return json({
    totals: { count: n, bytes: b, avg: n ? Math.round(b / n) : 0, max: tot?.mx ?? 0 }, quota_bytes: R2_QUOTA_BYTES,
    by_type: byType.results, unused: { count: unused?.n ?? 0, bytes: unused?.b ?? 0 },
    optimizable: { count: cand?.n ?? 0, bytes: cand?.b ?? 0, images_binding: !!env.IMAGES },
    largest: largest.results, monthly: monthly.results.reverse(), last_30d: { count: recent?.n ?? 0, bytes: recent?.b ?? 0 }, r2,
    policy: { max_edge: OPT_MAX_W, quality: OPT_QUALITY, max_upload: MAX_BYTES, max_gif: MAX_GIF },
  });
}

// ---------- penyajian publik: /media/uploads/<uuid>.<ext>[?w=…] ----------
// Hemat biaya: satu format modern (WebP) saja, 4 lebar baku, dan tidak ada transformasi bila lebar diminta ≥ lebar asli yang sudah WebP.
// Kunci berkas acak & tak pernah ditimpa → aman di-cache lama (30 hari).
export async function serveMedia(req: Request, env: Env, ctx: ExecutionContext, key: string): Promise<Response> {
  if (!KEY_RE.test(key)) return new Response('Not found', { status: 404 });
  const url = new URL(req.url), w = Number(url.searchParams.get('w')), acc = req.headers.get('Accept') || '';
  const modern = /image\/(avif|webp)/.test(acc);
  const wanted = !!(env.IMAGES && modern && IMG_WIDTHS.includes(w) && !key.endsWith('.gif'));
  const ck = new Request(`${url.origin}/media/${key}?w=${wanted ? w : 0}&f=${wanted ? 'webp' : 'o'}`);
  const hit = await caches.default.match(ck); if (hit) return hit;
  // Hanya media yang ditandai publik yang disajikan (dicek saat cache kosong).
  const row = await env.DB.prepare('SELECT is_public, width, mime_type FROM media WHERE object_key = ?').bind(key).first<{ is_public: number; width: number | null; mime_type: string }>();
  if (!row || !row.is_public) return new Response('Not found', { status: 404 });
  const src = await env.MEDIA.get(key); if (!src) return new Response('Not found', { status: 404 });
  const hdr = (type: string) => ({ 'Content-Type': type, 'Cache-Control': 'public, max-age=31536000, immutable', Vary: 'Accept', 'X-Content-Type-Options': 'nosniff' });
  const transform = wanted && !(row.mime_type === 'image/webp' && row.width && w >= row.width); // asli sudah WebP & tidak lebih lebar dari w → sajikan apa adanya
  if (transform) {
    try {
      const out = (await env.IMAGES!.input(src.body).transform({ width: w, fit: 'scale-down' }).output({ format: 'image/webp', quality: OPT_QUALITY + 2 })).response();
      const res = new Response(out.body, { headers: hdr('image/webp') });
      ctx.waitUntil(caches.default.put(ck, res.clone())); return res;
    } catch (e) { console.error('images', e); }
    const again = await env.MEDIA.get(key); if (!again) return new Response('Not found', { status: 404 });
    return new Response(again.body, { headers: hdr(again.httpMetadata?.contentType || 'application/octet-stream') });
  }
  const res = new Response(src.body, { headers: hdr(src.httpMetadata?.contentType || 'application/octet-stream') });
  ctx.waitUntil(caches.default.put(ck, res.clone())); return res;
}

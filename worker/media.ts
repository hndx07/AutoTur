// Media: upload tervalidasi (magic bytes), kunci acak, R2, penyajian publik dengan Cloudflare Images.
import type { Env } from './env';
import { json, clean, uuid, nowIso, log, bumpContent } from './util';

const MAX_BYTES = 8 * 1024 * 1024;
const KEY_RE = /^uploads\/[0-9a-f-]{36}\.(png|jpg|webp|gif)$/;
const IMG_WIDTHS = [320, 480, 640, 960, 1280, 1600, 1920];

// Jenis & dimensi ditentukan dari ISI berkas, bukan dari header Content-Type klien.
function sniff(b: Uint8Array): { mime: string; ext: string; w: number | null; h: number | null } | null {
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
  const t = sniff(buf); if (!t) return json({ error: 'type' }, 415);
  const id = uuid(), key = `uploads/${uuid()}.${t.ext}`;
  await env.MEDIA.put(key, buf, { httpMetadata: { contentType: t.mime } });
  const alt = clean(url.searchParams.get('alt'), 200);
  try {
    await env.DB.prepare('INSERT INTO media (id, object_key, mime_type, size_bytes, width, height, alt_text, caption, is_public, created_at) VALUES (?,?,?,?,?,?,?,?,1,?)')
      .bind(id, key, t.mime, buf.length, t.w, t.h, alt, '', nowIso()).run();
  } catch (e) { await env.MEDIA.delete(key); throw e; }
  await log(env, me.id, 'upload', 'media', id, 'success', { bytes: buf.length });
  return json({ id, object_key: key, mime_type: t.mime, size_bytes: buf.length, width: t.w, height: t.h, alt_text: alt, caption: '', is_public: 1 }, 201);
}

export async function mediaUpdate(env: Env, req: Request, me: { id: string }, id: string, ctx: ExecutionContext) {
  const b = (await req.json().catch(() => null)) as any; if (!b) return json({ error: 'body' }, 400);
  const r = await env.DB.prepare('UPDATE media SET alt_text = ?, caption = ?, is_public = ? WHERE id = ?').bind(clean(b.alt_text, 200), clean(b.caption, 300), b.is_public === 0 || b.is_public === false ? 0 : 1, id).run();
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
/** Hapus semua media yang tidak dipakai (file orphan). */
export async function mediaCleanup(env: Env, me: { id: string }, ctx: ExecutionContext) {
  const all = await env.DB.prepare(`SELECT m.id, m.object_key FROM media m WHERE NOT EXISTS (SELECT 1 FROM articles a WHERE a.cover_media_id = m.id OR a.og_media_id = m.id OR instr(a.content, m.object_key) > 0)`).all<{ id: string; object_key: string }>();
  for (const m of all.results) { await env.MEDIA.delete(m.object_key); await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(m.id).run(); }
  await log(env, me.id, 'cleanup', 'media', null, 'success', { removed: all.results.length });
  return json({ removed: all.results.length });
}

// ---------- penyajian publik: /media/uploads/<uuid>.<ext>[?w=…] ----------
export async function serveMedia(req: Request, env: Env, ctx: ExecutionContext, key: string): Promise<Response> {
  if (!KEY_RE.test(key)) return new Response('Not found', { status: 404 });
  const url = new URL(req.url), w = Number(url.searchParams.get('w')), acc = req.headers.get('Accept') || '';
  const fmt = /image\/avif/.test(acc) ? 'avif' : /image\/webp/.test(acc) ? 'webp' : '';
  const transform = !!(env.IMAGES && fmt && IMG_WIDTHS.includes(w) && !key.endsWith('.gif'));
  const ck = new Request(`${url.origin}/media/${key}?w=${transform ? w : 0}&f=${transform ? fmt : 'o'}`);
  const hit = await caches.default.match(ck); if (hit) return hit;
  // Hanya media yang ditandai publik yang disajikan (dicek saat cache kosong).
  const row = await env.DB.prepare('SELECT is_public FROM media WHERE object_key = ?').bind(key).first<{ is_public: number }>();
  if (!row || !row.is_public) return new Response('Not found', { status: 404 });
  const src = await env.MEDIA.get(key); if (!src) return new Response('Not found', { status: 404 });
  const hdr = (type: string) => ({ 'Content-Type': type, 'Cache-Control': 'public, max-age=604800', Vary: 'Accept', 'X-Content-Type-Options': 'nosniff' });
  if (transform) {
    try {
      const out = (await env.IMAGES!.input(src.body).transform({ width: w, fit: 'scale-down' }).output({ format: `image/${fmt}`, quality: 82 })).response();
      const res = new Response(out.body, { headers: hdr(`image/${fmt}`) });
      ctx.waitUntil(caches.default.put(ck, res.clone())); return res;
    } catch (e) { console.error('images', e); }
    const again = await env.MEDIA.get(key); if (!again) return new Response('Not found', { status: 404 });
    return new Response(again.body, { headers: hdr(again.httpMetadata?.contentType || 'application/octet-stream') });
  }
  const res = new Response(src.body, { headers: hdr(src.httpMetadata?.contentType || 'application/octet-stream') });
  ctx.waitUntil(caches.default.put(ck, res.clone())); return res;
}

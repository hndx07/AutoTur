// Halaman Sejarah Otomotif: baca publik (linimasa + 10 artikel terpopuler) dan API admin (judul, pengantar, tonggak).
import type { Env } from './env';
import { json, clean, uuid, nowIso, log, bumpContent } from './util';
import { HISTORY_DEFAULTS, HISTORY_INTRO, HISTORY_TITLE, type HistoryEvent } from '../shared/history';
import { popularLive, type Card } from './queries';

type Ctx = { env: Env; req: Request; url: URL; me: { id: string }; ctx: ExecutionContext };
export const HISTORY_SLUG = 'sejarah';

const fallback = (): HistoryEvent[] => HISTORY_DEFAULTS.map((e, i) => ({ ...e, id: `default-${i}` }));

/** Linimasa + teks halaman. Bila tabel belum ada (migrasi 0004 belum dijalankan) atau kosong, pakai isi bawaan agar situs tidak error. */
export async function loadHistory(env: Env, settings: Record<string, string>): Promise<{ title: string; intro: string; events: HistoryEvent[] }> {
  let events: HistoryEvent[] = [];
  try { events = (await env.DB.prepare('SELECT id, year_label, title, body, sort_order FROM history_events ORDER BY sort_order, year_label').all<HistoryEvent>()).results; } catch (e) { console.error('history', e); }
  return { title: settings.history_title || HISTORY_TITLE, intro: settings.history_intro || HISTORY_INTRO, events: events.length ? events : fallback() };
}

export async function popularHistory(env: Env, n = 10): Promise<Card[]> {
  try { return await popularLive(env, HISTORY_SLUG, n); } catch (e) { console.error('popular', e); return []; }
}

// ---------- API admin ----------
export async function historyGet({ env }: Ctx) {
  const s = await env.DB.prepare("SELECT key, value FROM site_settings WHERE key IN ('history_title','history_intro')").all<{ key: string; value: string }>();
  const m: Record<string, string> = {}; for (const x of s.results) m[x.key] = x.value;
  const [events, popular] = await Promise.all([
    env.DB.prepare('SELECT id, year_label, title, body, sort_order FROM history_events ORDER BY sort_order, year_label').all<HistoryEvent>(),
    popularLive(env, HISTORY_SLUG, 10).catch(() => [] as Card[]),
  ]);
  return json({ title: m.history_title ?? HISTORY_TITLE, intro: m.history_intro ?? HISTORY_INTRO, events: events.results,
    popular: popular.map(a => ({ id: a.id, title: a.title, path: `/${a.category_slug}/${a.slug}/`, views: a.pv ?? 0 })) });
}

export async function historyIntroSave({ env, req, me, ctx }: Ctx) {
  const b = (await req.json().catch(() => null)) as { title?: unknown; intro?: unknown } | null; if (!b) return json({ error: 'body' }, 400);
  const title = clean(b.title, 80), intro = clean(b.intro, 400); if (!title) return json({ error: 'title' }, 400);
  const now = nowIso(), up = (k: string, v: string) => env.DB.prepare('INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at').bind(k, v, now);
  await env.DB.batch([up('history_title', title), up('history_intro', intro)]);
  await log(env, me.id, 'update', 'history', 'intro'); await bumpContent(env, ctx);
  return json({ ok: true });
}

export async function eventSave({ env, req, me, ctx }: Ctx, id: string | null) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const year = clean(b?.year_label, 20), title = clean(b?.title, 120), body = clean(b?.body, 600);
  if (!year) return json({ error: 'year' }, 400); if (!title) return json({ error: 'title' }, 400);
  const order = Math.max(0, Math.min(9999, Math.floor(Number(b?.sort_order) || 0)));
  const eid = id || uuid(), now = nowIso();
  if (id) {
    if (!(await env.DB.prepare('SELECT 1 FROM history_events WHERE id = ?').bind(id).first())) return json({ error: 'not_found' }, 404);
    await env.DB.prepare('UPDATE history_events SET year_label=?, title=?, body=?, sort_order=?, updated_at=? WHERE id=?').bind(year, title, body, order, now, id).run();
  } else await env.DB.prepare('INSERT INTO history_events (id, year_label, title, body, sort_order, updated_at) VALUES (?,?,?,?,?,?)').bind(eid, year, title, body, order, now).run();
  await log(env, me.id, id ? 'update' : 'create', 'history', eid, 'success', { title: title.slice(0, 80) }); await bumpContent(env, ctx);
  return json({ id: eid }, id ? 200 : 201);
}

export async function eventDelete({ env, me, ctx }: Ctx, id: string) {
  await env.DB.prepare('DELETE FROM history_events WHERE id = ?').bind(id).run();
  await log(env, me.id, 'delete', 'history', id); await bumpContent(env, ctx);
  return json({ ok: true });
}

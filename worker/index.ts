// North Pole Post API: rooms live in D1, photographs in Workers KV, everything expires after 30 days.
interface Env {
  DB: D1Database;
  PHOTOS: KVNamespace;
  ASSETS: Fetcher;
  LIMITER?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** Password for /admin.html. Set with `wrangler secret put ADMIN_TOKEN`; without it the admin API is off. */
  ADMIN_TOKEN?: string;
}

const TIERS = ["lovers", "bestie", "family"];
const DAY = 86_400_000;
const TTL = 30 * DAY;
const MAX_PHOTO = 3_000_000;

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// The front end may be hosted elsewhere (e.g. Vercel). Auth is a bearer token, never a cookie, so any origin is safe.
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, PUT, DELETE", "access-control-allow-headers": "authorization", "access-control-max-age": "86400" };

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...CORS },
  });

function randomId(length = 12) {
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let out = "";
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < 232 && out.length < length) out += alphabet[b % 58]; // 232 = 58*4, unbiased
    }
  }
  return out;
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function text(form: FormData, key: string, max: number) {
  const v = form.get(key);
  if (v === null) return "";
  if (typeof v !== "string") throw new HttpError(400, `Invalid ${key}.`);
  return v.trim().slice(0, max);
}

async function photos(form: FormData) {
  const out: ArrayBuffer[] = [];
  for (let i = 0; i < 4; i++) {
    const f = form.get("p" + i);
    if (!f || typeof f === "string") throw new HttpError(400, "Four photographs are required.");
    if (f.size > MAX_PHOTO) throw new HttpError(413, "A photograph is too large.");
    const buf = await f.arrayBuffer();
    const b = new Uint8Array(buf, 0, 3);
    if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) throw new HttpError(400, "Photographs must be JPEG.");
    out.push(buf);
  }
  return out;
}

async function store(env: Env, id: string, key: string, files: ArrayBuffer[]) {
  await Promise.all(
    files.map((f, i) =>
      // KV deletes each photo by itself after the room's life, with a day to spare.
      // ponytail: KV free tier allows 1,000 writes a day (~125 strips); move to R2 if that becomes the limit.
      env.PHOTOS.put(`rooms/${id}/${key}/${i}.jpg`, f, { expirationTtl: (TTL + DAY) / 1000 }),
    ),
  );
}

async function purge(env: Env, prefix: string) {
  let cursor: string | undefined;
  do {
    const list = await env.PHOTOS.list({ prefix, cursor });
    await Promise.all(list.keys.map((k) => env.PHOTOS.delete(k.name)));
    cursor = list.list_complete ? undefined : list.cursor;
  } while (cursor);
}

type Row = {
  id: string; tier: string; note: string; a_name: string; a_city: string; to_name: string;
  b_name: string; b_city: string; token_hash: string; a_key: string; b_key: string | null;
  status: string; created_at: number; b_started_at: number | null; completed_at: number | null; expires_at: number;
};

async function room(env: Env, id: string) {
  const row = await env.DB.prepare("SELECT * FROM rooms WHERE id = ?").bind(id).first<Row>();
  if (!row) throw new HttpError(404, "This dispatch could not be found.");
  if (row.expires_at < Date.now()) throw new HttpError(410, "This dispatch has expired.");
  return row;
}

/** Photo URLs are absolute, so a front end on another host loads them from here. */
function publicRoom(r: Row, origin: string) {
  const urls = (key: string | null) =>
    key ? [0, 1, 2, 3].map((i) => `${origin}/api/rooms/${r.id}/photo/${key}/${i}.jpg`) : null;
  return {
    id: r.id, tier: r.tier, note: r.note, aName: r.a_name, aCity: r.a_city, toName: r.to_name,
    bName: r.b_name, bCity: r.b_city, status: r.status, createdAt: r.created_at,
    completedAt: r.completed_at, expiresAt: r.expires_at, a: urls(r.a_key), b: urls(r.b_key),
  };
}

async function authorised(req: Request, r: Row) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (token.length < 20) return false;
  const enc = new TextEncoder();
  return (crypto.subtle as unknown as { timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean }).timingSafeEqual(enc.encode(await sha256(token)), enc.encode(r.token_hash));
}

async function api(req: Request, env: Env, url: URL): Promise<Response> {
  const parts = url.pathname.split("/").filter(Boolean); // api, rooms, id, ...
  if (parts[1] === "admin") return admin(req, env, url);
  // Where the visitor is, from their connection: a better first guess at their city than the time zone.
  if (parts[1] === "here") {
    const cf = (req as unknown as { cf?: { city?: string; latitude?: string; longitude?: string } }).cf;
    return json({ city: cf?.city ?? "", lat: Number(cf?.latitude) || null, lon: Number(cf?.longitude) || null });
  }
  if (parts[1] !== "rooms") throw new HttpError(404, "Not found.");
  const [, , id, action, key, file] = parts;

  if (req.method !== "GET" && env.LIMITER) {
    const ip = req.headers.get("cf-connecting-ip") ?? "local";
    if (!(await env.LIMITER.limit({ key: ip })).success) throw new HttpError(429, "Too many requests. Try again in a minute.");
  }

  // Create a dispatch with Person A's four photographs.
  if (!id && req.method === "POST") {
    const form = await req.formData();
    const tier = text(form, "tier", 10);
    if (!TIERS.includes(tier)) throw new HttpError(400, "Choose a dispatch tier.");
    const files = await photos(form);
    const newId = randomId(), token = randomToken(), aKey = "a-" + randomId(6), now = Date.now();
    await store(env, newId, aKey, files);
    await env.DB.prepare(
      `INSERT INTO rooms (id, tier, note, a_name, a_city, to_name, token_hash, a_key, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(newId, tier, text(form, "note", 140), text(form, "aName", 40), text(form, "aCity", 40),
        text(form, "toName", 40), await sha256(token), aKey, now, now + TTL)
      .run();
    return json({ id: newId, token }, 201);
  }

  if (!id || !/^[1-9A-HJ-NP-Za-km-z]{12}$/.test(id)) throw new HttpError(404, "This dispatch could not be found.");
  const r = await room(env, id);

  if (req.method === "GET" && !action) return json(publicRoom(r, url.origin));

  if (req.method === "GET" && action === "photo") {
    if (key !== r.a_key && key !== r.b_key) throw new HttpError(404, "Not found.");
    const obj = await env.PHOTOS.get(`rooms/${id}/${key}/${file}`, "stream");
    if (!obj || !/^[0-3]\.jpg$/.test(file ?? "")) throw new HttpError(404, "Not found.");
    return new Response(obj, {
      headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable", ...CORS },
    });
  }

  // Person A retakes their half before Person B has stepped into the booth.
  if (req.method === "PUT" && action === "a") {
    if (!(await authorised(req, r))) throw new HttpError(403, "Only the sender can retake this half.");
    const files = await photos(await req.formData());
    const aKey = "a-" + randomId(6);
    await store(env, id, aKey, files);
    const res = await env.DB.prepare("UPDATE rooms SET a_key = ? WHERE id = ? AND status = 'sent'").bind(aKey, id).run();
    if (!res.meta.changes) {
      await purge(env, `rooms/${id}/${aKey}/`);
      throw new HttpError(409, "Your person has already started their half.");
    }
    await purge(env, `rooms/${id}/${r.a_key}/`);
    return json(publicRoom({ ...r, a_key: aKey }, url.origin));
  }

  if (req.method === "POST" && action === "presence") {
    await env.DB.prepare("UPDATE rooms SET status = 'in_booth', b_started_at = ? WHERE id = ? AND status = 'sent'")
      .bind(Date.now(), id).run();
    return json({ ok: true });
  }

  // Person B completes the strip. The conditional update makes completion once-only.
  if (req.method === "POST" && action === "b") {
    if (r.status === "complete") throw new HttpError(409, "This strip is already complete.");
    const form = await req.formData();
    const files = await photos(form);
    const bKey = "b-" + randomId(6);
    await store(env, id, bKey, files);
    const now = Date.now();
    const res = await env.DB.prepare(
      `UPDATE rooms SET status = 'complete', b_key = ?, b_name = ?, b_city = ?, completed_at = ?
       WHERE id = ? AND status != 'complete'`,
    ).bind(bKey, text(form, "bName", 40), text(form, "bCity", 40), now, id).run();
    if (!res.meta.changes) {
      await purge(env, `rooms/${id}/${bKey}/`);
      throw new HttpError(409, "This strip is already complete.");
    }
    return json(publicRoom(await room(env, id), url.origin));
  }

  throw new HttpError(405, "Method not allowed.");
}

/** Every dispatch, newest first, for the owner's admin page. */
async function admin(req: Request, env: Env, url: URL) {
  if (env.LIMITER && !(await env.LIMITER.limit({ key: "admin:" + (req.headers.get("cf-connecting-ip") ?? "local") })).success)
    throw new HttpError(429, "Too many requests. Try again in a minute.");
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const enc = new TextEncoder();
  const ok = env.ADMIN_TOKEN && (crypto.subtle as unknown as { timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean })
    .timingSafeEqual(enc.encode(await sha256(token)), enc.encode(await sha256(env.ADMIN_TOKEN)));
  if (!ok) throw new HttpError(401, "Wrong password.");

  // DELETE /api/admin/rooms/:id removes the dispatch and its photographs for good.
  const id = url.pathname.split("/")[4];
  if (req.method === "DELETE" && id) {
    await purge(env, `rooms/${id}/`);
    await env.DB.prepare("DELETE FROM rooms WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }
  if (req.method !== "GET") throw new HttpError(405, "Method not allowed.");
  const before = Number(url.searchParams.get("before")) || Date.now() + 1;
  // ponytail: pages of 60 by created_at; add search if the list gets long.
  const { results } = await env.DB.prepare("SELECT * FROM rooms WHERE created_at < ? AND expires_at > ? ORDER BY created_at DESC LIMIT 60")
    .bind(before, Date.now()).all<Row>();
  return json(results.map((r) => publicRoom(r, url.origin)));
}

/**
 * Link previews: chat apps read the page's meta tags, not the app. For a dispatch link, name the sender
 * so the preview says who it's from, and make the image URL absolute (crawlers ignore relative ones).
 */
async function page(req: Request, env: Env, url: URL) {
  const res = await env.ASSETS.fetch(req);
  if (!res.headers.get("content-type")?.includes("text/html")) return res;
  let title = "", description = "";
  const id = url.searchParams.get("id");
  if (id && /^[1-9A-HJ-NP-Za-km-z]{12}$/.test(id)) {
    const r = await room(env, id).catch(() => null);
    if (r) {
      const from = r.a_name || "Someone";
      title = r.status === "complete" ? `${from} and ${r.b_name || "their person"}, in print` : `${from} posted you half a photo strip`;
      description = r.status === "complete"
        ? "The strip is postmarked and printed. Open it to keep your copy."
        : `${from}${r.a_city ? ` in ${r.a_city}` : ""} posed for four frames. Open the envelope and finish the strip beside them.`;
    }
  }
  const set = (content: string) => ({ element: (el: Element) => void (content && el.setAttribute("content", content)) });
  return new HTMLRewriter()
    .on('meta[property="og:image"]', set(`${url.origin}/og.jpg`))
    .on('meta[property="og:url"]', set(url.href))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(description))
    .transform(res);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/" || url.pathname === "/index.html") return page(req, env, url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    try {
      return await api(req, env, url);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  },
  async scheduled(_c, env) {
    const { results } = await env.DB.prepare("SELECT id FROM rooms WHERE expires_at < ? LIMIT 200")
      .bind(Date.now()).all<{ id: string }>();
    for (const { id } of results) {
      await purge(env, `rooms/${id}/`);
      await env.DB.prepare("DELETE FROM rooms WHERE id = ?").bind(id).run();
    }
  },
} satisfies ExportedHandler<Env>;

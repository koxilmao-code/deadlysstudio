import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { z } from "npm:zod@3.23.8";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, ...extra, "Content-Type": "application/json" } });

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha = async (s: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const mint = () => "outrun_live_" + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" }[c]!));

/** Calls the internal stats function anonymously (public data only). */
async function rbx(body: unknown) {
  const r = await fetch(`${URL_}/functions/v1/rbx`, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON, Authorization: `Bearer ${ANON}` }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
}

const ROUTES: [RegExp, string][] = [[/^\/v1\/games\/top$/, "top"], [/^\/v1\/games\/trending$/, "trending"], [/^\/v1\/games\/(\d{1,15})$/, "game"], [/^\/v1\/games\/(\d{1,15})\/stats$/, "stats"], [/^\/v1\/games\/(\d{1,15})\/history$/, "history"]];

async function serveApi(req: Request, key: string) {
  const t0 = Date.now();
  const path = new URL(req.url).pathname.replace(/^.*?\/devapi/, "") || "/";
  const route = ROUTES.map(([re, n]) => [path.match(re), n] as const).find(([m]) => m);
  const endpoint = route ? `/v1/games/${route[1] === "top" || route[1] === "trending" ? route[1] : "{id}" + (route[1] === "game" ? "" : "/" + route[1])}` : path.slice(0, 80);
  const { data: c } = await db.rpc("api_consume", { _hash: await sha(key) });
  const k = c?.[0];
  const log = async (status: number, bytes = 0) => { if (k?.key_id) await db.from("api_requests").insert({ key_id: k.key_id, user_id: k.owner, endpoint, status, ms: Date.now() - t0, bytes }); };
  const hdr = k ? { "X-RateLimit-Limit": String(k.quota), "X-RateLimit-Remaining": String(Math.max(0, k.quota - k.used)) } : {};
  if (!k || k.outcome === "invalid") return json({ error: { code: "invalid_key", message: "API key is missing, invalid or revoked." } }, 401);
  if (k.outcome === "suspended") { await log(403); return json({ error: { code: "suspended", message: "This API key has been suspended." } }, 403, hdr); }
  if (k.outcome === "rate") { await log(429); return json({ error: { code: "rate_limited", message: "Too many requests — limit is 60 per minute." } }, 429, { ...hdr, "Retry-After": "60" }); }
  if (k.outcome === "quota") { await log(429); return json({ error: { code: "quota_exceeded", message: "Monthly request quota reached." } }, 429, hdr); }
  if (req.method !== "GET") { await log(405); return json({ error: { code: "method_not_allowed", message: "Use GET." } }, 405, hdr); }
  if (!route) { await log(404); return json({ error: { code: "not_found", message: "Unknown endpoint." } }, 404, hdr); }
  const [m, name] = route;
  let r: { status: number; body: any };
  if (name === "top" || name === "trending") {
    r = await rbx({ action: "pulse" });
    if (r.status === 200) r.body = { data: name === "top" ? (r.body.top ?? []) : (r.body.rising ?? []), total_players: r.body.totalNow ?? null };
  } else {
    const range = new URL(req.url).searchParams.get("range") ?? "7d";
    if (!["24h", "7d", "30d"].includes(range)) { await log(400); return json({ error: { code: "bad_request", message: "range must be 24h, 7d or 30d." } }, 400, hdr); }
    r = await rbx({ action: "game", id: Number(m![1]), range: name === "history" ? range : "24h" });
    if (r.status === 200) {
      const g = r.body.game;
      r.body = name === "history" ? { id: g.universe_id, range, data: r.body.history }
        : name === "stats" ? { id: g.universe_id, players: g.playing, visits: g.visits, favorites: g.favorites, up_votes: g.up_votes, down_votes: g.down_votes, rank: r.body.rank ?? null }
        : { id: g.universe_id, name: g.name, creator: g.creator_name, description: g.description, icon: g.icon_url, tracked_since: r.body.trackedSince };
    } else r.body = { error: { code: r.status === 404 ? "not_found" : "upstream_error", message: r.body?.error ?? "Failed" } };
  }
  const text = JSON.stringify(r.body);
  await log(r.status, text.length);
  return new Response(text, { status: r.status, headers: { ...cors, ...hdr, "Content-Type": "application/json" } });
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }),
  z.object({ action: z.literal("create"), name: z.string().trim().min(1).max(60) }),
  z.object({ action: z.literal("revoke"), id: z.string().uuid() }),
  z.object({ action: z.literal("admin_stats") }),
  z.object({ action: z.literal("suspend"), id: z.string().uuid(), suspended: z.boolean() }),
]);
const KEY_COLS = "id,name,prefix,scopes,monthly_quota,used,period,revoked_at,suspended,last_used_at,created_at";

async function serveDashboard(req: Request) {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  const { data: u } = await db.auth.getUser(token);
  if (!u?.user) return json({ error: "Sign in required" }, 401);
  const uid = u.user.id;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const b = parsed.data;
  const { data: admin } = await db.rpc("can_manage_team", { _user_id: uid });

  if (b.action === "list") {
    const [{ data: keys }, { data: recent }] = await Promise.all([
      db.from("api_keys").select(KEY_COLS).eq("user_id", uid).order("created_at", { ascending: false }),
      db.from("api_requests").select("endpoint,status,ms,created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(20),
    ]);
    return json({ keys: keys ?? [], recent: recent ?? [] });
  }
  if (b.action === "create") {
    const { count } = await db.from("api_keys").select("id", { count: "exact", head: true }).eq("user_id", uid).is("revoked_at", null);
    const max = admin ? 50 : 1;
    if ((count ?? 0) >= max) return json({ error: `Your plan allows ${max} active key${max > 1 ? "s" : ""}. Revoke one first.` }, 403);
    const key = mint();
    const { data, error } = await db.from("api_keys").insert({ user_id: uid, name: b.name, prefix: key.slice(0, 16), key_hash: await sha(key) }).select(KEY_COLS).single();
    if (error) return json({ error: "Could not create key" }, 500);
    return json({ key, record: data });
  }
  if (b.action === "revoke") {
    const { error } = await db.from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", b.id).eq("user_id", uid);
    return error ? json({ error: "Could not revoke" }, 500) : json({ ok: true });
  }
  if (!admin) return json({ error: "Forbidden" }, 403);
  if (b.action === "suspend") {
    const { error } = await db.from("api_keys").update({ suspended: b.suspended }).eq("id", b.id);
    return error ? json({ error: "Could not update" }, 500) : json({ ok: true });
  }
  const now = new Date();
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const [{ count: total }, { data: rows }, { data: keys }] = await Promise.all([
    db.from("api_requests").select("id", { count: "exact", head: true }),
    db.from("api_requests").select("key_id,user_id,endpoint,status,ms,bytes,created_at").gte("created_at", month).order("created_at", { ascending: false }).limit(10000),
    db.from("api_keys").select(KEY_COLS + ",user_id").order("used", { ascending: false }).limit(200),
  ]);
  const r = rows ?? [];
  const tally = (f: (x: any) => string) => Object.entries(r.reduce((a: Record<string, number>, x) => (a[f(x)] = (a[f(x)] ?? 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const failed = r.filter((x) => x.status >= 400 && x.status !== 429).length;
  return json({
    total: total ?? 0, today: r.filter((x) => x.created_at >= day).length, month: r.length,
    activeKeys: (keys ?? []).filter((k: any) => !k.revoked_at && !k.suspended).length,
    failed, rateLimited: r.filter((x) => x.status === 429).length,
    avgMs: r.length ? Math.round(r.reduce((s, x) => s + x.ms, 0) / r.length) : 0,
    availability: r.length ? Math.round((1 - r.filter((x) => x.status >= 500).length / r.length) * 1000) / 10 : 100,
    bytes: r.reduce((s, x) => s + x.bytes, 0),
    endpoints: tally((x) => x.endpoint), accounts: tally((x) => x.user_id ?? "unknown"), keys: keys ?? [],
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("x-api-key") ?? req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
    if (auth.startsWith("outrun_")) return await serveApi(req, auth);
    if (req.method === "GET") return json({ error: { code: "invalid_key", message: "Send your key as 'Authorization: Bearer outrun_live_…'." } }, 401);
    return await serveDashboard(req);
  } catch (e) {
    console.error("devapi", e);
    return json({ error: "Internal error" }, 500);
  }
});

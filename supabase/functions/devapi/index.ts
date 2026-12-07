import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { z } from "npm:zod@3.23.8";
import { parseGameId } from "../_shared/report-access.ts";
import { withApiLane, LaneError } from "../_shared/api-queue.ts";
import { validKeyDelay, monthlyQuota } from "../_shared/api-speed.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Expose-Headers": "X-RateLimit-Limit, X-RateLimit-Remaining, Retry-After",
};
const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, ...extra, "Content-Type": "application/json" } });

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha = async (value: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
const mint = () => "outrun_live_" + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");

const PLANS: Record<string, { quota: number; rpm: number; keys: number | null }> = {
  free: { quota: 500, rpm: 60, keys: 1 },
  "api-starter": { quota: 50000, rpm: 60, keys: 3 },
  "api-studio": { quota: 250000, rpm: 180, keys: 10 },
  "api-enterprise": { quota: 1000000, rpm: 600, keys: null },
};

/** Calls the internal stats function anonymously (public data only). */
async function rbx(body: unknown) {
  const response = await fetch(`${URL_}/functions/v1/rbx`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON, Authorization: `Bearer ${ANON}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  return { status: response.status, body: await response.json() };
}

const ROUTES: [RegExp, string][] = [
  [/^\/v1\/games\/top$/, "top"],
  [/^\/v1\/games\/trending$/, "trending"],
  [/^\/v1\/games\/(\d{1,15})$/, "game"],
  [/^\/v1\/games\/(\d{1,15})\/stats$/, "stats"],
  [/^\/v1\/games\/(\d{1,15})\/history$/, "history"],
];

async function serveApi(req: Request, key: string) {
  const started = Date.now();
  const path = new URL(req.url).pathname.replace(/^.*?\/devapi/, "") || "/";
  const route = ROUTES.map(([regex, name]) => [path.match(regex), name] as const).find(([match]) => match);
  const endpoint = route
    ? `/v1/games/${route[1] === "top" || route[1] === "trending" ? route[1] : "{id}" + (route[1] === "game" ? "" : "/" + route[1])}`
    : path.slice(0, 80);
  const { data: consumed, error: consumeError } = await db.rpc("api_consume_v2", { _hash: await sha(key) });
  if (consumeError) return json({ error: { code: "internal_error", message: "Could not validate the API key." } }, 500);
  const current = consumed?.[0];
  const log = async (status: number, bytes = 0) => {
    if (current?.key_id) await db.from("api_requests").insert({ key_id: current.key_id, user_id: current.owner, endpoint, status, ms: Date.now() - started, bytes });
  };
  const headers = current ? { "X-RateLimit-Limit": String(current.quota), "X-RateLimit-Remaining": String(Math.max(0, current.quota - current.used)) } : {};

  if (!current || current.outcome === "invalid") return json({ error: { code: "invalid_key", message: "API key is missing, invalid or revoked." } }, 401);
  if (current.outcome === "suspended") {
    await log(403);
    return json({ error: { code: "suspended", message: "This API key or account has been suspended." } }, 403, headers);
  }
  if (current.outcome === "rate") {
    await log(429);
    return json({ error: { code: "rate_limited", message: "Too many requests for this key's per-minute limit." } }, 429, { ...headers, "Retry-After": "60" });
  }
  if (current.outcome === "quota") {
    await log(429);
    return json({ error: { code: "quota_exceeded", message: "Monthly request quota reached." } }, 429, headers);
  }
  if (req.method !== "GET") {
    await log(405);
    return json({ error: { code: "method_not_allowed", message: "Use GET." } }, 405, headers);
  }
  if (!route) {
    await log(404);
    return json({ error: { code: "not_found", message: "Unknown endpoint." } }, 404, headers);
  }

  const [match, name] = route;
  const requiredScope = name === "history" ? "history:read" : "games:read";
  if (!current.scopes.includes(requiredScope)) {
    await log(403);
    return json({ error: { code: "insufficient_scope", message: `This key needs ${requiredScope}.` } }, 403, headers);
  }

  const ticket = crypto.randomUUID();
  try {
  return await withApiLane({
    plan: current.plan, delay: current.delay_ms, signal: req.signal,
    enter: async () => {
      const { data, error } = await db.rpc("api_queue_enter", { _key: current.key_id, _ticket: ticket });
      if (error) throw error;
      return data;
    },
    release: async () => { await db.from("api_queue").delete().eq("ticket", ticket).eq("key_id", current.key_id); },
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  }, async () => {
  let result: { status: number; body: any };
  if (name === "top" || name === "trending") {
    result = await rbx({ action: "pulse" });
    if (result.status === 200) result.body = { data: name === "top" ? (result.body.top ?? []) : (result.body.rising ?? []), total_players: result.body.totalNow ?? null };
  } else {
    const range = new URL(req.url).searchParams.get("range") ?? "7d";
    if (name === "history" && !["24h", "7d", "30d"].includes(range)) {
      await log(400);
      return json({ error: { code: "bad_request", message: "range must be 24h, 7d or 30d." } }, 400, headers);
    }
    const id = parseGameId(match?.[1]);
    if (id === null) {
      await log(400);
      return json({ error: { code: "bad_request", message: "Use a positive numeric universe ID." } }, 400, headers);
    }
    if (name === "history") {
      const { data: tracked, error: trackedError } = await db.from("rbx_universes").select("universe_id").eq("universe_id", id).maybeSingle();
      if (trackedError) throw trackedError;
      if (!tracked) {
        await log(404);
        return json({ error: { code: "not_found", message: "No tracked history exists for this game." } }, 404, headers);
      }
      const days = range === "24h" ? 1 : range === "7d" ? 7 : 30;
      const { data: history, error } = await db.from("rbx_snapshots").select("captured_at,playing,visits,favorites,up_votes,down_votes").eq("universe_id", id).gte("captured_at", new Date(Date.now() - days * 86400000).toISOString()).order("captured_at").limit(5000);
      if (error) throw error;
      result = { status: 200, body: { id, range, data: history ?? [] } };
    } else {
    result = await rbx({ action: "game", id, range: "24h" });
    if (result.status === 200) {
      const game = result.body.game;
      result.body = name === "stats" ? { id: game.universe_id, players: game.playing, visits: game.visits, favorites: game.favorites, up_votes: game.up_votes, down_votes: game.down_votes, rank: result.body.rank ?? null }
        : { id: game.universe_id, name: game.name, creator: game.creator_name, description: game.description, icon: game.icon_url, tracked_since: result.body.trackedSince };
    } else {
      result.body = { error: { code: result.status === 404 ? "not_found" : "upstream_error", message: result.body?.error ?? "Failed" } };
    }
    }
  }
  const text = JSON.stringify(result.body);
  await log(result.status, new TextEncoder().encode(text).byteLength);
  return new Response(text, { status: result.status, headers: { ...cors, ...headers, "Content-Type": "application/json" } });
  });
  } catch (error) {
    const status = error instanceof LaneError ? error.code === "suspended" ? 403 : 429 : 502;
    await log(status);
    return json({ error: { code: error instanceof LaneError ? error.code : "upstream_error", message: error instanceof LaneError ? "Request queue unavailable. Try again shortly." : "The game service is temporarily unavailable." } }, status, { ...headers, "Retry-After": "15" });
  }
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }),
  z.object({
    action: z.literal("create"),
    name: z.string().trim().min(1).max(60),
    scopes: z.array(z.enum(["games:read", "history:read"])).min(1).max(2).default(["games:read", "history:read"]),
  }),
  z.object({ action: z.literal("revoke"), id: z.string().uuid() }),
  z.object({ action: z.literal("admin_stats") }),
  z.object({ action: z.literal("suspend"), id: z.string().uuid(), suspended: z.boolean() }),
  z.object({ action: z.literal("speed"), id: z.string().uuid(), delay_ms: z.number().refine(validKeyDelay, "Delay must be an integer from 0 to 5000 ms") }),
  z.object({ action: z.literal("suspend_account"), user_id: z.string().uuid(), suspended: z.boolean(), reason: z.string().trim().max(200).optional() }),
  z.object({ action: z.literal("alerts_list") }),
  z.object({ action: z.literal("alert_save"), game_id: z.string().uuid(), url: z.string().trim().min(20).max(500) }),
  z.object({ action: z.literal("alert_toggle"), id: z.string().uuid(), enabled: z.boolean() }),
  z.object({ action: z.literal("alert_delete"), id: z.string().uuid() }),
  z.object({ action: z.literal("alert_test"), id: z.string().uuid() }),
  z.object({ action: z.literal("talent_verify"), user_id: z.string().uuid(), verified: z.boolean() }),
]);
const KEY_COLS = "id,name,prefix,scopes,monthly_quota,used,period,revoked_at,suspended,last_used_at,created_at,delay_ms";

async function serveDashboard(req: Request) {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  const { data: auth } = await db.auth.getUser(token);
  if (!auth?.user) return json({ error: "Sign in required" }, 401);
  const uid = auth.user.id;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const body = parsed.data;
  const { data: admin } = await db.rpc("can_manage_team", { _user_id: uid });

  if (body.action === "list") {
    const [{ data: keys }, { data: recent }, { data: plan }, { data: block }, { data: usage }] = await Promise.all([
      db.from("api_keys").select(KEY_COLS).eq("user_id", uid).order("created_at", { ascending: false }),
      db.from("api_requests").select("endpoint,status,ms,created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(20),
      db.rpc("api_active_plan", { _user: uid }),
      db.from("api_account_blocks").select("user_id").eq("user_id", uid).maybeSingle(),
      db.from("api_monthly_usage").select("used").eq("user_id", uid).eq("period", new Date().toISOString().slice(0,7) + "-01").maybeSingle(),
    ]);
    const config = PLANS[plan ?? "free"] ?? PLANS.free;
    return json({ keys: (keys ?? []).map(k => ({ ...k, monthly_quota: config.quota, used: k.period === new Date().toISOString().slice(0,7) + "-01" ? k.used : 0 })), recent: recent ?? [], plan: plan ?? "free", monthlyUsed: usage?.used ?? 0, periodEnd: null, blocked: !!block });
  }
  if (body.action === "create") {
    const [{ count }, { data: activePlan }, { data: block }] = await Promise.all([
      db.from("api_keys").select("id", { count: "exact", head: true }).eq("user_id", uid).is("revoked_at", null),
      db.rpc("api_active_plan", { _user: uid }),
      db.from("api_account_blocks").select("user_id").eq("user_id", uid).maybeSingle(),
    ]);
    if (block) return json({ error: "API access for this account is suspended." }, 403);
    const plan = PLANS[activePlan ?? "free"] ? activePlan ?? "free" : "free";
    const config = PLANS[plan];
    if (config.keys !== null && (count ?? 0) >= config.keys) return json({ error: `Your plan allows ${config.keys} active key${config.keys > 1 ? "s" : ""}. Revoke one first or upgrade.` }, 403);
    const key = mint();
    const { data, error } = await db.from("api_keys").insert({
      user_id: uid,
      name: body.name,
      prefix: key.slice(0, 20),
      key_hash: await sha(key),
      scopes: body.scopes,
      monthly_quota: config.quota,
      rate_per_minute: config.rpm,
    }).select(KEY_COLS).single();
    if (error) return json({ error: "Could not create key" }, 500);
    return json({ key, record: data });
  }
  if (body.action === "revoke") {
    const { error } = await db.from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", body.id).eq("user_id", uid).is("revoked_at", null);
    return error ? json({ error: "Could not revoke" }, 500) : json({ ok: true });
  }
  if (body.action === "alerts_list") {
    const { data, error } = await db.rpc("list_studio_webhooks");
    return error ? json({ error: "Could not load Studio Alerts" }, 500) : json({ alerts: data ?? [] });
  }
  if (body.action === "alert_save") {
    const { data, error } = await db.rpc("save_studio_webhook", { _game_id: body.game_id, _url: body.url });
    return error ? json({ error: error.message }, 400) : json({ ok: true, mask: data });
  }
  if (body.action === "alert_toggle" || body.action === "alert_delete") {
    const result = body.action === "alert_toggle"
      ? await db.from("studio_webhooks").update({ enabled: body.enabled, last_error: null, updated_at: new Date().toISOString() }).eq("id", body.id).eq("user_id", uid).select("id")
      : await db.from("studio_webhooks").delete().eq("id", body.id).eq("user_id", uid).select("id");
    if (result.error || !result.data?.length) return json({ error: "Alert destination not found" }, 404);
    return json({ ok: true });
  }
  if (body.action === "alert_test") {
    const { data: hook } = await db.from("studio_webhooks").select("id").eq("id", body.id).eq("user_id", uid).maybeSingle();
    if (!hook) return json({ error: "Alert destination not found" }, 404);
    const { data: destination } = await db.rpc("studio_webhook_url", { _id: hook.id });
    if (!destination) return json({ error: "Alert destination is unavailable" }, 400);
    let status = 0;
    try {
      const result = await fetch(destination, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ username: "Outrun Studio Alerts", embeds: [{ title: "Outrun test alert", description: "Your Studio Discord Webhook is connected. Game alerts will arrive here.", color: 0x3b82f6 }] }),
      });
      status = result.status;
      await result.arrayBuffer();
    } catch { /* Count the failed test without exposing the private URL. */ }
    await db.rpc("record_studio_delivery", { _webhook_id: hook.id, _kind: "Test alert", _status: status });
    return status >= 200 && status < 300 ? json({ ok: true, status }) : json({ error: status ? `Discord returned HTTP ${status}` : "Discord could not be reached", status }, 400);
  }
  if (!admin) return json({ error: "Forbidden" }, 403);
  if (body.action === "speed") {
    const { data, error } = await db.from("api_keys").update({ delay_ms: body.delay_ms }).eq("id", body.id).is("revoked_at", null).select("id");
    return error ? json({ error: "Could not change key speed" }, 500) : !data?.length ? json({ error: "Active key not found" }, 404) : json({ ok: true });
  }
  if (body.action === "talent_verify") {
    const { error } = await db.from("talent_profiles").update({ verified_at: body.verified ? new Date().toISOString() : null, verified_by: body.verified ? uid : null }).eq("user_id", body.user_id);
    return error ? json({ error: "Could not update creator verification" }, 500) : json({ ok: true });
  }
  if (body.action === "suspend") {
    const { error } = await db.from("api_keys").update({ suspended: body.suspended }).eq("id", body.id);
    return error ? json({ error: "Could not update" }, 500) : json({ ok: true });
  }
  if (body.action === "suspend_account") {
    const { error } = body.suspended
      ? await db.from("api_account_blocks").upsert({ user_id: body.user_id, reason: body.reason || "Suspended by Outrun" })
      : await db.from("api_account_blocks").delete().eq("user_id", body.user_id);
    return error ? json({ error: "Could not update account" }, 500) : json({ ok: true });
  }

  const [{ data: metrics, error }, { data: keys }, { data: blocks }, { data: alertUsage }, { data: profiles }, { data: subscriptions }, { data: usages }, { data: queue }] = await Promise.all([
    db.rpc("api_admin_metrics"),
    db.from("api_keys").select(KEY_COLS + ",user_id").order("used", { ascending: false }).limit(200),
    db.from("api_account_blocks").select("user_id,reason,created_at"),
    db.from("studio_webhooks").select("user_id,game_id,deliveries,failures,enabled,last_delivered_at,games(name)").order("deliveries", { ascending: false }).limit(200),
    db.from("profiles").select("id,display_name"),
    db.from("api_subscriptions").select("user_id,plan,status,current_period_end"),
    db.from("api_monthly_usage").select("user_id,used").eq("period", new Date().toISOString().slice(0,7) + "-01"),
    db.from("api_queue").select("user_id,acquired_at,enqueued_at").gte("enqueued_at", new Date(Date.now()-120000).toISOString()),
  ]);
  if (error) return json({ error: "Could not load usage" }, 500);
  const customers = (profiles ?? []).map(p => {
    const sub = subscriptions?.find(s => s.user_id===p.id);
    const plan = sub && ["active","trialing"].includes(sub.status) && new Date(sub.current_period_end).getTime()>Date.now() && PLANS[sub.plan] ? sub.plan : "free";
    return { user_id:p.id, name:p.display_name, plan, used:usages?.find(u=>u.user_id===p.id)?.used ?? 0, quota:monthlyQuota(plan), waiting:queue?.filter(q=>q.user_id===p.id && !q.acquired_at).length ?? 0, running:queue?.filter(q=>q.user_id===p.id && q.acquired_at).length ?? 0 };
  });
  return json({
    ...metrics, keys: keys ?? [], customers, blocks: blocks ?? [], alertUsage: alertUsage ?? [],
    alertTotal: (alertUsage ?? []).reduce((sum, hook) => sum + hook.deliveries, 0),
    alertFailures: (alertUsage ?? []).reduce((sum, hook) => sum + hook.failures, 0),
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("x-api-key") ?? req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
    if (auth.startsWith("outrun_")) return await serveApi(req, auth);
    if (req.method === "GET") return json({ error: { code: "invalid_key", message: "Send your key as 'Authorization: Bearer outrun_live_…'." } }, 401);
    return await serveDashboard(req);
  } catch (error) {
    console.error("devapi", error);
    return json({ error: "Internal error" }, 500);
  }
});

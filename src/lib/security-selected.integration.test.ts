import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { BASE } from "./iconStudio";

// Run only with an ephemeral test-user session; never use a customer's session.
const url = process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const token = process.env.TEST_USER_TOKEN;
const user = process.env.TEST_USER_ID;
describe.skipIf(!url || !secret || !publicKey || !token || !user)("selected live security regressions", () => {
  const db = createClient(url ?? "http://localhost:8080", secret ?? "unused-test-key", { auth: { persistSession: false } });
  const job = crypto.randomUUID();
  const studio = crypto.randomUUID();
  const portfolio = crypto.randomUUID();
  const review = crypto.randomUUID();
  let wasPublic = true;
  let owner: string;
  let keyId: string | undefined;
  let key = "";
  let trackedId = 0;
  let originalSubscription: Record<string, unknown> | undefined;
  const games: string[] = [];
  const rest = (path: string, signed = false) => fetch(`${url}/rest/v1/${path}`, { headers: { apikey: publicKey ?? "", Authorization: `Bearer ${signed ? token : publicKey}` } });
  const call = (name: string, body: unknown, signed = true) => fetch(`${url}/functions/v1/${name}`, { method: "POST", headers: { apikey: publicKey ?? "", Authorization: `Bearer ${signed ? token : publicKey}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const setTier = async (tier: string) => {
    const { error } = await db.from("subscriptions").update({ tier, status: "active", current_period_end: new Date(Date.now() + 86400000).toISOString(), stripe_subscription_id: "sub_security_test" }).eq("user_id", user ?? "");
    if (error) throw new Error("Could not set temporary test entitlement");
  };
  beforeAll(async () => {
    const [{ data: profile }, { data: roles }, { data: subscription }, { data: tracked }] = await Promise.all([
      db.from("profiles").select("is_public").eq("id", user ?? "").single(),
      db.from("user_roles").select("user_id").eq("role", "owner").limit(1).single(),
      db.from("subscriptions").select("*").eq("user_id", user ?? "").single(),
      db.from("rbx_universes").select("universe_id").limit(1).single(),
    ]);
    if (!profile || !roles || !subscription || !tracked) throw new Error("Missing test prerequisites");
    wasPublic = profile.is_public; owner = roles.user_id; originalSubscription = subscription; trackedId = tracked.universe_id;
    const fixtures = [
      await db.from("talent_jobs").insert({ id: job, owner_id: studio, studio_name: "Security test", title: "Security test role", role: "Scripter", description: "Temporary security regression job.", payment_method: "USD", minimum_budget: 5 }),
      await db.from("talent_profiles").upsert({ user_id: user, headline: "Temporary security test creator", skills: ["Scripter"] }),
      await db.from("talent_portfolio_items").insert({ id: portfolio, user_id: user, kind: "image", title: "Temporary private work", media_path: `${user}/security-test.png` }),
      await db.from("talent_reviews").insert({ id: review, job_id: job, reviewer_id: user, studio_id: studio, rating: 5, communication: 5, pays_on_time: true, comment: "This unfinished review must not be public." }),
      await db.from("profiles").update({ is_public: false }).eq("id", user ?? ""),
    ];
    if (fixtures.some((r) => r.error)) throw new Error("Could not prepare test fixtures");
    const { data: seeded, error: seedError } = await db.from("games").insert(Array.from({ length: 6 }, (_, i) => ({ creator_id: user, platform: "roblox", external_game_id: `${job}-${i}`, name: `Security test ${i}`, genre: "other", is_public: true }))).select("id");
    if (seedError) throw new Error("Could not prepare feed fixtures");
    games.push(...(seeded ?? []).map((g) => g.id));
    key = `outrun_live_${crypto.randomUUID().replace(/-/g, "")}`;
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { data: keyRow, error: keyError } = await db.from("api_keys").insert({ user_id: user, name: "Temporary security test key", prefix: key.slice(0, 20), key_hash: hash, scopes: ["history:read"] }).select("id").single();
    if (keyError || !keyRow) throw new Error("Could not prepare test API key");
    keyId = keyRow.id;
  }, 60000);

  afterAll(async () => {
    if (keyId) {
      await db.from("api_requests").delete().eq("key_id", keyId);
      await db.from("api_keys").delete().eq("id", keyId);
    }
    await db.from("talent_reviews").delete().eq("id", review);
    await db.from("talent_portfolio_items").delete().eq("id", portfolio);
    await db.from("talent_applications").delete().eq("job_id", job);
    await db.from("talent_jobs").delete().eq("id", job);
    await db.from("talent_profiles").delete().eq("user_id", user ?? "");
    for (const id of games) await db.from("games").delete().eq("id", id);
    await db.from("profiles").update({ is_public: wasPublic }).eq("id", user ?? "");
    if (originalSubscription) await db.from("subscriptions").update(originalSubscription).eq("user_id", user ?? "");
  }, 60000);

  it("applicants cannot insert shortlisted applications", async () => {
    const response = await fetch(`${url}/rest/v1/talent_applications`, { method: "POST", headers: { apikey: publicKey ?? "", Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ job_id: job, applicant_id: user, message: "This cannot approve itself.", status: "shortlisted" }) });
    expect(response.status).toBe(403);
    const valid = await fetch(`${url}/rest/v1/talent_applications`, { method: "POST", headers: { apikey: publicKey ?? "", Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ job_id: job, applicant_id: user, message: "This legitimately starts pending.", status: "pending" }) });
    expect(valid.status).toBe(201);
  });
  it("guests and other developers cannot enumerate staff", async () => {
    for (const signed of [false, true]) {
      const response = await fetch(`${url}/rest/v1/rpc/is_staff`, { method: "POST", headers: { apikey: publicKey ?? "", Authorization: `Bearer ${signed ? token : publicKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ _user_id: owner }) });
      expect(response.status).toBe(200);
      expect(await response.json()).toBe(false);
    }
  });
  it("private profiles are owner-only while public profiles remain visible", async () => {
    const guest = await rest(`talent_profiles?user_id=eq.${user}&select=user_id`);
    expect(await guest.json()).toEqual([]);
    const own = await rest(`talent_profiles?user_id=eq.${user}&select=user_id`, true);
    expect((await own.json()).length).toBe(1);
    const { error } = await db.from("profiles").update({ is_public: true }).eq("id", user ?? "");
    expect(error).toBeNull();
    const published = await rest(`talent_profiles?user_id=eq.${user}&select=user_id`);
    expect((await published.json()).length).toBe(1);
    await db.from("profiles").update({ is_public: false }).eq("id", user ?? "");
  });
  it("private portfolios and media links are not public", async () => {
    const guest = await rest(`talent_portfolio_items?id=eq.${portfolio}&select=id`);
    expect(await guest.json()).toEqual([]);
    const own = await rest(`talent_portfolio_items?id=eq.${portfolio}&select=id`, true);
    expect((await own.json()).length).toBe(1);
    expect((await call("talent-media", { id: portfolio }, false)).status).toBe(404);
  });
  it("unfinished reviews remain private", async () => {
    const guest = await rest(`talent_reviews?id=eq.${review}&select=id`);
    expect(await guest.json()).toEqual([]);
    const own = await rest(`talent_reviews?id=eq.${review}&select=id`, true);
    expect((await own.json()).length).toBe(1);
  });
  it("guests receive neither engagement nor earnings", async () => {
    const response = await call("rbx", { action: "game", id: trackedId, range: "7d" }, false);
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.engagement).toBeNull(); expect(data.revenue).toBeNull();
  }, 60000);
  it("Free gets engagement; Starter gets server earnings", async () => {
    await setTier("free");
    const free = await call("rbx", { action: "game", id: trackedId, range: "7d" });
    const freeData = await free.json();
    expect(free.status).toBe(200); expect(freeData.engagement).not.toBeNull(); expect(freeData.revenue).toBeNull();
    await setTier("starter");
    const paid = await call("rbx", { action: "game", id: trackedId, range: "7d" });
    const paidData = await paid.json();
    expect(paid.status).toBe(200); expect(paidData.revenue.monthly.usd).toBeGreaterThanOrEqual(0);
  }, 60000);
  it("free rankings are limited before delivery; Starter gets full feed", async () => {
    await setTier("free");
    const free = await call("rbx", { action: "trending" });
    const freeData = await free.json();
    expect(free.status).toBe(200); expect(freeData.full).toBe(false); expect(freeData.rows).toHaveLength(5);
    await setTier("starter");
    const paid = await call("rbx", { action: "trending" });
    const paidData = await paid.json();
    expect(paid.status).toBe(200); expect(paidData.full).toBe(true); expect(paidData.rows.length).toBeGreaterThan(5);
    expect((await rest("public_game_metrics?select=game_id")).status).toBe(401);
  }, 60000);
  it("history uses existing tracked data and rejects untracked IDs", async () => {
    const request = (id: string) => fetch(`${url}/functions/v1/devapi/v1/games/${id}/history`, { headers: { apikey: publicKey ?? "", "x-api-key": key } });
    expect((await request(String(trackedId))).status).toBe(200);
    expect((await request("999999999999999")).status).toBe(404);
    expect((await request("0")).status).toBe(400);
  }, 60000);
  it("guests and Starter cannot request a premium countdown pack", async () => {
    expect((await call("icon-export", {}, false)).status).toBe(401);
    await setTier("starter");
    const form = new FormData();
    form.append("settings", JSON.stringify({ action: "pack", format: "png", size: 512, design: BASE }));
    const response = await fetch(`${url}/functions/v1/icon-export`, { method: "POST", headers: { apikey: publicKey ?? "", Authorization: `Bearer ${token}` }, body: form });
    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe("Premium plan required");
  });
});
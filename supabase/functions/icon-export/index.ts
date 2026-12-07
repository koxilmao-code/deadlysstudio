import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import JSZip from "npm:jszip@3.10.1";
import encodeJpeg, { init as initJpeg } from "npm:@jsquash/jpeg@1.6.0/encode.js";
import encodeWebp, { init as initWebp } from "npm:@jsquash/webp@1.5.0/encode.js";
import { meetsTier } from "../_shared/access.ts";
import { iconExportAllowed } from "../_shared/icon-access.ts";
import { BASE, COUNTDOWN_STAGES, exportName, LIMITS, normalizeDesign } from "../_shared/icon-design.ts";
import { loadResources, renderStage } from "./render.ts";

const reply = (error: string, status: number) => new Response(JSON.stringify({ error }), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const RequestBody = z.object({ action: z.enum(["single", "pack"]), format: z.enum(["png", "jpeg", "webp"]), size: z.union([z.literal(512), z.literal(1024)]), design: z.record(z.unknown()) });
let jpegReady: Promise<void> | null = null;
let webpReady: Promise<void> | null = null;
async function initEncoder(format: string) {
  if (format === "jpeg") await (jpegReady ??= (async () => {
    const response = await fetch("https://cdn.jsdelivr.net/npm/@jsquash/jpeg@1.6.0/codec/enc/mozjpeg_enc.wasm");
    if (!response.ok) throw new Error("Encoder unavailable");
    await initJpeg(await WebAssembly.compile(await response.arrayBuffer()));
  })().catch((error) => { jpegReady = null; throw error; }));
  if (format === "webp") await (webpReady ??= (async () => {
    const response = await fetch("https://cdn.jsdelivr.net/npm/@jsquash/webp@1.5.0/codec/enc/webp_enc_simd.wasm");
    if (!response.ok) throw new Error("Encoder unavailable");
    await initWebp(await WebAssembly.compile(await response.arrayBuffer()));
  })().catch((error) => { webpReady = null; throw error; }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return reply("Use POST", 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !secret) return reply("Export unavailable", 503);
    const db = createClient(url, secret, { auth: { persistSession: false } });
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return reply("Sign in required", 401);
    const { data: sub, error } = await db.from("subscriptions").select("tier,status,current_period_end,stripe_subscription_id").eq("user_id", user.id).maybeSingle();
    if (error) return reply("Could not verify plan", 503);
    if (!meetsTier(sub, "starter")) return reply("Starter plan required", 403);
    // Bound the upload before parsing multipart data.
    if (!req.body) return reply("Upload your icon", 400);
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 6 * 1024 * 1024) { await reader.cancel(); return reply("Icon upload too large", 413); }
      chunks.push(value);
    }
    const form = await new Response(new Blob(chunks), { headers: { "Content-Type": req.headers.get("Content-Type") ?? "" } }).formData();
    let raw: unknown;
    try { raw = JSON.parse(String(form.get("settings"))); } catch { return reply("Invalid export settings", 400); }
    const parsed = RequestBody.safeParse(raw);
    if (!parsed.success) return reply("Invalid export settings", 400);
    const b = parsed.data;
    if (!iconExportAllowed(sub, b.action, b.size)) return reply("Premium plan required", 403);
    const file = form.get("image");
    if (!(file instanceof File) || file.type !== "image/png" || file.size > 5 * 1024 * 1024) return reply("Upload a PNG icon", 400);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length < 24 || ![137,80,78,71,13,10,26,10].every((value, i) => bytes[i] === value)) return reply("Invalid PNG icon", 400);
    const header = new DataView(bytes.buffer);
    if (header.getUint32(16) < 64 || header.getUint32(20) < 64 || header.getUint32(16) > 1024 || header.getUint32(20) > 1024) return reply("Icon must be 64–1024 pixels", 400);
    const design = normalizeDesign(b.design);
    if (!Object.keys(BASE).every((key) => b.design[key] !== undefined)) return reply("Incomplete design", 400);
    for (const [key, limits] of Object.entries(LIMITS)) {
      const value = b.design[key];
      if (typeof value !== "number" || !Number.isFinite(value) || value < limits[0] || value > limits[1]) return reply("Invalid design values", 400);
    }
    const fonts = await loadResources();
    await initEncoder(b.format);
    let binary = "";
    for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
    const base64 = btoa(binary);
    const zip = new JSZip();
    const stages = b.action === "pack" ? COUNTDOWN_STAGES : [design.text];
    let single: Uint8Array | null = null;
    for (const [i, text] of stages.entries()) {
      const rendered = renderStage(base64, { ...design, text }, b.size, fonts);
      try {
        const pixels = { data: new Uint8ClampedArray(rendered.pixels), width: rendered.width, height: rendered.height };
        const output = b.format === "png" ? rendered.asPng() : new Uint8Array(await (b.format === "jpeg" ? encodeJpeg(pixels, { quality: 92 }) : encodeWebp(pixels, { quality: 92 })));
        if (b.action === "pack") zip.file(exportName(text, b.format, i), output);
        else single = output;
      } finally { rendered.free(); }
    }
    const output = b.action === "pack" ? await zip.generateAsync({ type: "uint8array", compression: "STORE" }) : single;
    if (!output) return reply("Export failed", 500);
    const filename = b.action === "pack" ? `outrun-countdown-pack-${b.format}.zip` : exportName(design.text, b.format);
    return new Response(output, { headers: { ...corsHeaders, "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("icon-export failed", error instanceof Error ? error.message : "Unknown failure");
    return reply("Could not export icon. Please try again.", 500);
  }
});
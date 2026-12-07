import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { z } from "npm:zod@3.23.8";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const Body = z.object({ id: z.string().uuid() });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return response({ error: "Use POST" }, 405);
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return response({ error: "Invalid portfolio item" }, 400);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const viewer = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
      auth: { persistSession: false },
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    // Respect the same owner/public-profile policy before issuing a signed link.
    const { data: item } = await viewer.from("talent_portfolio_items").select("media_path").eq("id", parsed.data.id).maybeSingle();
    if (!item?.media_path) return response({ error: "Media not found" }, 404);
    const { data, error } = await db.storage.from("talent-media").createSignedUrl(item.media_path, 3600);
    if (error || !data?.signedUrl) return response({ error: "Could not prepare media" }, 500);
    return response({ url: data.signedUrl });
  } catch {
    return response({ error: "Could not prepare media" }, 500);
  }
});

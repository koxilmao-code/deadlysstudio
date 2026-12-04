import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

export const PLAN_PRICES: Record<string, string> = {
  starter: "price_1UMdD7Pi82s3aVAl5imFyhJ0",
  premium: "price_1UMdD8Pi82s3aVAliJCMIYLc",
  scale: "price_1UMdD9Pi82s3aVAlIX5Nm8kO",
  "api-starter": "price_1UixlfPi82s3aVAlSkpdnZUv",
  "api-studio": "price_1UixlfPi82s3aVAl2Vui4DXV",
  "api-enterprise": "price_1UixlgPi82s3aVAl75FCisDf",
};

export const API_PRODUCT_PLANS: Record<string, string> = {
  prod_VkShhyCiIKQ1L9: "api-starter",
  prod_VkShZCEXBKB7Iq: "api-studio",
  prod_VkShYv8kEr2yvp: "api-enterprise",
};

export const API_PLAN_QUOTAS: Record<string, { quota: number; rpm: number }> = {
  free: { quota: 500, rpm: 60 },
  "api-starter": { quota: 50000, rpm: 60 },
  "api-studio": { quota: 250000, rpm: 180 },
  "api-enterprise": { quota: 1000000, rpm: 600 },
};
// "scale" is stored as the enterprise tier in the database.
export const PRODUCT_TIERS: Record<string, "starter" | "premium" | "enterprise"> = {
  prod_VNNzyJD1nTjGgY: "starter",
  prod_VNNzjmDDGPqwfZ: "premium",
  prod_VNNzLFRhIbq1KD: "enterprise",
  prod_VMeAO5U7ZKcxO0: "starter",
  prod_VMeA2iPrDdOn6s: "premium",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

export function admin() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
}

export function stripe() {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("Billing is not configured");
  return new Stripe(key, { apiVersion: "2025-08-27.basil" });
}

export async function requireUser(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  if (!token) throw new Error("Sign in required");
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user?.email) throw new Error("Sign in required");
  return data.user;
}

export async function findCustomer(s: Stripe, email: string) {
  const list = await s.customers.list({ email, limit: 1 });
  return list.data[0]?.id ?? null;
}

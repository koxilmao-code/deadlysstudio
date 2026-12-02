import { supabase } from "@/integrations/supabase/client";

export const API_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/devapi`;

/** Signed-in dashboard actions for the Developer API (keys, admin usage). */
export async function devapi<T = any>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("devapi", { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const msg = ctx?.json ? (await ctx.json().catch(() => ({}))).error : null;
    throw new Error(typeof msg === "string" ? msg : error.message);
  }
  return data as T;
}

export const usagePct = (used: number, quota: number) => (quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 0);

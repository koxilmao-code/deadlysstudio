import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Creator = Tables<"talent_profiles"> & { profiles: Pick<Tables<"profiles">,"display_name"|"avatar_url"|"bio"|"is_public"> | null };
export type TalentJob = Tables<"talent_jobs">;
export type Application = Tables<"talent_applications">;
export type Review = Tables<"talent_reviews">;
export const creatorColumns = "*,profiles(display_name,avatar_url,bio,is_public)";
export const talentKey = ["talent"];
export async function creators() {
  const { data, error } = await supabase.from("talent_profiles").select(creatorColumns).order("updated_at",{ascending:false}).limit(200);
  if (error) throw error;
  return data as Creator[];
}
export async function jobs(owner?: string) {
  let q = supabase.from("talent_jobs").select("*").order("created_at",{ascending:false}).limit(200);
  q = owner ? q.eq("owner_id",owner) : q.eq("status","open");
  const { data,error } = await q; if (error) throw error; return data;
}
export const failure = (error: unknown) => error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String(error.message) : "Could not save. Please try again.";
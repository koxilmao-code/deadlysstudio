import { supabase } from "@/integrations/supabase/client";

export type Range = "24h" | "7d" | "30d" | "90d" | "1y";
export interface SearchHit { universeId: number; name: string; creator: string; playing: number; icon: string | null }
export interface Point { captured_at: string; playing: number; visits: number; favorites: number; up_votes: number; down_votes: number }
export interface LiveGame {
  universe_id: number; root_place_id: number; name: string; creator_name: string | null; icon_url: string | null; thumb_url: string | null;
  creator_id?: number | null; creator_type?: "User" | "Group" | null; creator_verified?: boolean;
  genre: string | null; created_at_rbx: string; updated_at_rbx: string; max_players: number; description: string;
  playing: number; visits: number; favorites: number; up_votes: number; down_votes: number;
}
export interface GameReport {
  game: LiveGame; history: Point[]; trackedSince: string | null; rank?: { rank: number; of: number } | null;
  engagement?: { hours: number; momentum: number | null; visitsPerDay: number | null } | null;
  revenue?: { monthly: { robux: number; usd: number; low: number; high: number }; bars: { t: string; v: number; partial: boolean }[] } | null;
}
export interface PulseGame { id: number; name: string; creator: string | null; icon: string | null; genre: string | null; created: string | null; playing: number; prior: number | null; change: number | null }
export interface Pulse { tracked: number; totalNow: number; series: { t: string; v: number }[]; top: PulseGame[]; rising: PulseGame[]; newest: PulseGame[]; at: string }

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("rbx", { body });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
  return data as T;
}
export const searchGames = (q: string) => call<{ results: SearchHit[] }>({ action: "search", q }).then((r) => r.results);
export const fetchReport = (id: number, range: Range) => call<GameReport>({ action: "game", id, range });
/** Latest readings across every game Outrun tracks (not all of Roblox). */
export const fetchPulse = () => call<Pulse>({ action: "pulse" });

export * from "../../supabase/functions/_shared/report-metrics";

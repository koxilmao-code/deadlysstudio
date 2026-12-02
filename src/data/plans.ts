import type { Tier } from "@/hooks/useSession";

/** checkout = plan key sent to billing; "scale" is stored as the enterprise tier. */
export interface Plan { tier: Tier; name: string; price: string; note: string; checkout?: "starter" | "premium" | "scale"; features: string[]; featured?: boolean }

export const PLANS: Plan[] = [
  { tier: "guest", name: "Guest", price: "$0", note: "No login required", features: ["Search any Roblox game", "Live player counts & CCU graphs", "View marketplace listings"] },
  { tier: "free", name: "Free", price: "$0", note: "Sign in required", features: ["Everything in Guest", "Basic engagement stats", "Post games for sale", "Ad-free experience"] },
  { tier: "starter", name: "Starter", price: "$15", note: "per month", checkout: "starter", features: ["Everything in Free", "Full Trending feed", "Player engagement metrics", "Advanced & revenue analytics", "2 human-made thumbnails / month", "A/B testing included"] },
  { tier: "premium", name: "Premium", price: "$79", note: "per month · $49 on holidays", checkout: "premium", featured: true, features: ["Everything in Starter", "4 human-made thumbnails / month", "A/B testing included"] },
  { tier: "enterprise", name: "Scale", price: "$149", note: "per month", checkout: "scale", features: ["Everything in Premium", "6 human-made thumbnails / month", "2 human-made trailers / month", "A/B testing included", "Tailored analytics solutions"] },
];

/** Highlight line shown in the card's quota pill. */
export const PLAN_QUOTA: Record<string, [string, string?]> = {
  guest: ["Live search", "No login"], free: ["Ad-free", "Sign in"], starter: ["2 Thumbnails / mo", "A/B"],
  premium: ["4 Thumbnails / mo", "A/B"], enterprise: ["6 Thumbnails + 2 Trailers", "Best value"],
};

export interface ApiPlan { id: string; name: string; price: string; requests: string; keys: string; rpm: number; features: [string, string][]; featured?: boolean; badge?: string }

/** Developer API tiers. Free is self-serve; paid tiers are granted by Outrun staff on request. */
export const API_PLANS: ApiPlan[] = [
  { id: "free", name: "Free", price: "$0", requests: "500 Requests / mo", keys: "1 key", rpm: 60, features: [["Game info & live stats", "/v1/games/{id}, /stats"], ["Top & trending", "/v1/games/top, /trending"], ["History", "/v1/games/{id}/history — 7 days"]] },
  { id: "api-starter", name: "Starter", price: "$19", requests: "50,000 Requests / mo", keys: "3 keys", rpm: 60, features: [["Everything in Free", "All v1 endpoints"], ["History", "Up to 30 days"], ["Email support", "48h response"]] },
  { id: "api-studio", name: "Studio", price: "$49", requests: "250,000 Requests / mo", keys: "10 keys", rpm: 180, featured: true, badge: "Most popular", features: [["Everything in Starter", "Higher burst limit"], ["History", "Up to 1 year"], ["Priority support", "24h response"]] },
  { id: "api-enterprise", name: "Enterprise", price: "$99", requests: "1,000,000 Requests / mo", keys: "Unlimited keys", rpm: 600, badge: "Best value", features: [["Everything in Studio", "Dedicated limits"], ["Custom endpoints", "Built for your studio"], ["Direct line", "Private Discord channel"]] },
];

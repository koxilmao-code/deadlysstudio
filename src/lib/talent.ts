import { z } from "zod";

export const TALENT_DISCORD_INVITE = "https://discord.gg/XaBqumeerm";

export const SKILLS = ["Scripter", "Builder", "UI Designer", "3D / Blender Artist", "Sound Designer", "VFX Artist", "Animator", "Producer"] as const;
export const TOOLS = ["Luau", "Knit", "ProfileService", "Blender", "Substance Painter", "Roact", "React", "After Effects"] as const;
export const AVAILABILITY = [
  { id: "open", label: "Open for commissions" },
  { id: "full_time", label: "Full-time ready" },
  { id: "busy", label: "Busy" },
] as const;

const contactValue = z.string().trim().min(2).max(500);
export function safeLink(value: string | null | undefined) {
  if (!value) return null;
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : null; } catch { return null; }
}
const httpsLink = z.string().trim().max(500).refine(value => !!safeLink(value), "Enter a full HTTPS link");
export const profileSchema = z.object({
  headline: z.string().trim().min(3).max(120),
  skills: z.array(z.string()).min(1).max(8),
  tools: z.array(z.string()).max(12),
  portfolio_url: httpsLink.or(z.literal("")),
  rate: z.string().trim().max(100),
  availability: z.enum(["open", "full_time", "busy"]),
  contact_method: z.enum(["discord", "x", "email", "website"]),
  contact_value: contactValue,
  roblox_username: z.string().trim().max(30).regex(/^[A-Za-z0-9_]*$/, "Roblox usernames use letters, numbers, and underscores"),
}).superRefine((value, ctx) => {
  if (value.contact_method === "email" && !z.string().email().safeParse(value.contact_value).success) {
    ctx.addIssue({ code: "custom", path: ["contact_value"], message: "Enter a valid contact email" });
  }
  if (["x", "website"].includes(value.contact_method) && !safeLink(value.contact_value)) {
    ctx.addIssue({ code: "custom", path: ["contact_value"], message: "Enter a full https:// link" });
  }
  if (value.contact_method === "x" && !/^https:\/\/(www\.)?(x\.com|twitter\.com)\/.+$/i.test(value.contact_value)) ctx.addIssue({ code: "custom", path: ["contact_value"], message: "Enter an X / Twitter profile link" });
  if (value.contact_method === "discord" && !/^[a-zA-Z0-9_.]{2,32}$/.test(value.contact_value)) {
    ctx.addIssue({ code: "custom", path: ["contact_value"], message: "Enter a Discord username, not an invite or URL" });
  }
});

export const jobSchema = z.object({
  studio_name: z.string().trim().min(2).max(100),
  title: z.string().trim().min(3).max(120),
  role: z.string().trim().min(2).max(80),
  description: z.string().trim().min(20).max(5000),
  payment_method: z.enum(["USD", "Robux", "DevEx", "Percentage"]),
  minimum_budget: z.coerce.number().positive().max(1_000_000),
  tools: z.array(z.string()).max(12),
}).superRefine((value, ctx) => {
  const minimum = value.payment_method === "Robux" ? 100 : value.payment_method === "Percentage" ? 1 : 5;
  if (value.minimum_budget < minimum) ctx.addIssue({ code: "custom", path: ["minimum_budget"], message: `Minimum is ${minimum} ${value.payment_method === "Percentage" ? "%" : value.payment_method}` });
  if (value.payment_method === "Percentage" && value.minimum_budget > 100) ctx.addIssue({ code: "custom", path: ["minimum_budget"], message: "Revenue share cannot exceed 100%" });
});

export const applicationSchema = z.object({
  message: z.string().trim().min(20).max(2000),
  rate: z.string().trim().min(1).max(100),
});

export const portfolioSchema = z.object({
  kind: z.enum(["roblox", "video", "model", "audio", "image", "link"]),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000),
  external_url: httpsLink.or(z.literal("")),
}).superRefine((v, ctx) => {
  if (v.kind === "roblox" && !/^https:\/\/(www\.)?roblox\.com\/games\/\d+(\/|$)/i.test(v.external_url)) ctx.addIssue({ code: "custom", path: ["external_url"], message: "Enter a Roblox game link" });
  if (v.kind === "link" && !v.external_url) ctx.addIssue({ code: "custom", path: ["external_url"], message: "Enter a project link" });
});
export const reviewSchema = z.object({ rating: z.coerce.number().int().min(1).max(5), communication: z.coerce.number().int().min(1).max(5), pays_on_time: z.boolean(), comment: z.string().trim().min(10).max(2000) });

export const MEDIA_TYPES: Record<string, { extensions: string[]; mime: string[] }> = {
  image: { extensions: ["png","jpg","jpeg","webp"], mime: ["image/png","image/jpeg","image/webp"] },
  video: { extensions: ["mp4","webm"], mime: ["video/mp4","video/webm"] },
  audio: { extensions: ["mp3","wav","ogg"], mime: ["audio/mpeg","audio/wav","audio/ogg"] },
  model: { extensions: ["glb"], mime: ["model/gltf-binary"] },
};
export const MAX_MEDIA_BYTES = 25 * 1024 * 1024;
export function mediaFileError(kind: string, file: Pick<File,"name"|"size"|"type">) {
  const rules = MEDIA_TYPES[kind]; const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!rules || !rules.extensions.includes(extension) || (file.type && file.type !== "application/octet-stream" && !rules.mime.includes(file.type))) return "Choose a supported file for this media type";
  if (!file.size || file.size > MAX_MEDIA_BYTES) return "Choose a file between 1 byte and 25 MB";
  return null;
}

export function budgetLabel(method: string, amount: number) {
  return method === "Percentage" ? `${amount}% revenue share` : `${amount.toLocaleString()} ${method}${method === "USD" || method === "DevEx" ? " minimum" : " minimum"}`;
}

export function contactLabel(method: string | null, value: string | null) {
  if (!method || !value) return "Contact through an application";
  if (method === "discord") return `Discord: ${value}`;
  if (method === "x") return "X / Twitter";
  if (method === "email") return value;
  return "Website";
}

export function contactHref(method: string | null, value: string | null) {
  if (!method || !value) return null;
  if (method === "discord") return TALENT_DISCORD_INVITE;
  if (method === "email") return `mailto:${value}`;
  return safeLink(value);
}

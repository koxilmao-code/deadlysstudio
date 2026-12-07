import { meetsTier, type SubRow } from "./access.ts";

export function iconExportAllowed(sub: SubRow | null, action: "single" | "pack", size: number, now = Date.now()) {
  return meetsTier(sub, action === "pack" || size > 512 ? "premium" : "starter", now);
}
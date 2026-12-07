import { describe, expect, it } from "vitest";
import { contactHref, jobSchema, profileSchema } from "./talent";

const profile = {
  headline: "Gameplay scripter", skills: ["Scripter"], tools: ["Luau"], portfolio_url: "",
  rate: "$30/hour", availability: "open", contact_method: "discord", contact_value: "creator.name", roblox_username: "Builderman",
};
const job = { studio_name: "Outrun", title: "Gameplay scripter", role: "Scripter", description: "Build and polish a complete gameplay system.", payment_method: "USD", minimum_budget: 25, tools: ["Luau"] };

describe("Outrun Talent rules", () => {
  it("routes Discord contacts to the official Outrun server", () => {
    expect(contactHref("discord", "creator.name")).toBe("https://discord.gg/XaBqumeerm");
    expect(contactHref("discord", "another.creator")).toBe("https://discord.gg/XaBqumeerm");
    expect(contactHref("discord", null)).toBeNull();
    expect(contactHref(null, "creator.name")).toBeNull();
  });

  it("requires a valid Discord username rather than a URL", () => {
    expect(profileSchema.safeParse(profile).success).toBe(true);
    expect(profileSchema.safeParse({ ...profile, contact_value: "https://discord.gg/example" }).success).toBe(false);
  });

  it("requires full links for X contact", () => {
    expect(profileSchema.safeParse({ ...profile, contact_method: "x", contact_value: "creator" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...profile, contact_method: "x", contact_value: "https://x.com/creator" }).success).toBe(true);
  });

  it("enforces 5 USD, 100 Robux, and 1% minimum budgets", () => {
    expect(jobSchema.safeParse({ ...job, minimum_budget: 4 }).success).toBe(false);
    expect(jobSchema.safeParse({ ...job, minimum_budget: 5 }).success).toBe(true);
    expect(jobSchema.safeParse({ ...job, payment_method: "Robux", minimum_budget: 99 }).success).toBe(false);
    expect(jobSchema.safeParse({ ...job, payment_method: "Robux", minimum_budget: 100 }).success).toBe(true);
    expect(jobSchema.safeParse({ ...job, payment_method: "Percentage", minimum_budget: 0.5 }).success).toBe(false);
    expect(jobSchema.safeParse({ ...job, payment_method: "Percentage", minimum_budget: 101 }).success).toBe(false);
  });
});

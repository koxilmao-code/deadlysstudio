import type { ReactNode } from "react";
import { Check, CreditCard, Sparkles } from "lucide-react";

export interface PriceCardProps { icon: ReactNode; name: string; price: string; note: string; quota: string; quotaTag?: string; badge?: string; featured?: boolean; features: (string | [string, string])[]; action: ReactNode }

/** Shared pricing card used by subscription plans and Developer API tiers. */
export function PriceCard({ icon, name, price, note, quota, quotaTag, badge, featured, features, action }: PriceCardProps) {
  return (
    <div className={`relative flex flex-col rounded-3xl border bg-card p-6 sm:p-7 ${featured ? "border-primary/60 shadow-[0_0_40px_-12px_hsl(var(--primary)/0.5)]" : "border-border"}`}>
      {badge && <span className={`absolute -top-3 right-6 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${featured ? "bg-primary text-primary-foreground" : "border border-border bg-background text-foreground"}`}>{badge}</span>}
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl border border-border bg-secondary text-primary">{icon}</span>
        <h3 className="text-xl font-semibold">{name}</h3>
      </div>
      <p className="mt-6 flex items-baseline gap-1.5"><span className="text-4xl font-semibold tracking-tight sm:text-5xl">{price}</span><span className="text-sm text-muted-foreground">/ month</span></p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
      <div className="mt-5 flex items-center justify-between gap-2 rounded-2xl border border-border bg-background/60 px-4 py-3 text-sm">
        <span className="flex min-w-0 items-center gap-2 font-medium"><Sparkles className="h-4 w-4 shrink-0" /><span className="truncate">{quota}</span></span>
        {quotaTag && <span className="shrink-0 rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">{quotaTag}</span>}
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><CreditCard className="h-4 w-4" />Card · Apple Pay · Google Pay</p>
      <div className="mt-4">{action}</div>
      <div className="mt-6 border-t border-border pt-5">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Everything included:</p>
        <ul className="mt-4 space-y-3.5">
          {features.map((f) => {
            const [t, sub] = Array.isArray(f) ? f : [f];
            return (
              <li key={t} className="flex gap-3">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="h-3 w-3" strokeWidth={3} /></span>
                <span className="min-w-0 text-sm"><span className="block font-medium">{t}</span>{sub && <span className="block text-muted-foreground">{sub}</span>}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

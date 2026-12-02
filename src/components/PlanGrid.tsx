import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { PLANS, PLAN_QUOTA } from "@/data/plans";
import { PriceCard } from "@/components/PriceCard";
import { ArrowRight, Crown, Eye, Sparkles, User, Zap } from "lucide-react";

const ICONS: Record<string, JSX.Element> = { guest: <Eye className="h-5 w-5" />, free: <User className="h-5 w-5" />, starter: <Sparkles className="h-5 w-5" />, premium: <Zap className="h-5 w-5" />, enterprise: <Crown className="h-5 w-5" /> };
import { Button } from "@/components/ui/button";

export async function openBilling(fn: "create-checkout" | "customer-portal", plan?: string) {
  const { data, error } = await supabase.functions.invoke(fn, { body: plan ? { plan } : {} });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    throw new Error(ctx?.json ? (await ctx.json()).error : error.message);
  }
  if (data?.error) throw new Error(data.error);
  window.open(data.url, "_blank", "noopener");
}

export function PlanGrid({ next = "/pricing" }: { next?: string }) {
  const { session, tier } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (fn: "create-checkout" | "customer-portal", plan?: string) => {
    setBusy(plan ?? fn);
    try { await openBilling(fn, plan); } catch (e) { toast.error(e instanceof Error ? e.message : "Billing unavailable"); } finally { setBusy(null); }
  };
  const btn = (primary: boolean) => `h-12 w-full rounded-2xl text-sm font-semibold ${primary ? "" : "bg-secondary text-foreground hover:bg-secondary/80"}`;
  return (
    <div className="grid gap-6 pt-3 sm:grid-cols-2 xl:grid-cols-3">
      {PLANS.map((p) => {
        const current = session ? tier === p.tier : p.tier === "guest";
        const [quota, tag] = PLAN_QUOTA[p.tier] ?? [p.note];
        const label = !session && p.checkout ? "Sign in to Subscribe" : `Get ${p.name}`;
        const action = current ? <Button disabled variant="outline" className={btn(false)}>{session ? "Your plan" : "You're here"}</Button>
          : !p.checkout ? (session ? <Button disabled variant="outline" className={btn(false)}>Included</Button> : <Button asChild variant="outline" className={btn(false)}><Link to={`/auth?next=${next}`}>Sign in free <ArrowRight /></Link></Button>)
          : !session ? <Button asChild className={btn(!!p.featured)}><Link to={`/auth?next=${next}`}>{label} <ArrowRight /></Link></Button>
          : <Button className={btn(!!p.featured)} disabled={!!busy} onClick={() => run("create-checkout", p.checkout)}>{busy === p.checkout ? "Opening…" : label} <ArrowRight /></Button>;
        return <PriceCard key={p.tier} icon={ICONS[p.tier]} name={p.name} price={p.price} note={p.checkout ? `Billed monthly · Cancel anytime${p.tier === "premium" ? " · $49 on holidays" : ""}` : p.note}
          quota={quota} quotaTag={tag} badge={p.featured ? "Most popular" : p.tier === "enterprise" ? "Best value" : undefined} featured={p.featured} features={p.features} action={action} />;
      })}
    </div>
  );
}

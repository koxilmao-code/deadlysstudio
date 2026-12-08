import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Ban, CheckCircle2, Gauge, KeyRound, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { devapi } from "@/lib/devapi";
import { useSession } from "@/hooks/useSession";
import { canManageTeam } from "@/lib/teamRoles";
import NotFound from "@/pages/NotFound";

type ApiKey = { id: string; user_id: string; name: string; prefix: string; used: number; monthly_quota: number; suspended: boolean; revoked_at: string | null; created_at: string; delay_ms: number };
type Customer = { user_id: string; name: string; plan: "free" | "api-starter" | "api-studio" | "api-enterprise"; used: number; quota: number; waiting: number; running: number };
type Stats = {
  total: number; today: number; month: number; activeKeys: number; failed: number; rateLimited: number;
  avgMs: number; availability: number; bytes: number; endpoints: [string, number][]; accounts: [string, number][];
  keys: ApiKey[]; customers: Customer[]; blocks: { user_id: string; reason: string | null; created_at: string }[];
  alertTotal: number; alertFailures: number;
};
const number = (value: number) => Math.round(value).toLocaleString();
const bytes = (value: number) => value >= 1e9 ? `${(value / 1e9).toFixed(2)} GB` : value >= 1e6 ? `${(value / 1e6).toFixed(2)} MB` : `${(value / 1e3).toFixed(1)} KB`;
const PLAN = {
  free: { title: "Free customers", detail: "500 requests/month · one at a time · 15-second minimum response · 90-second queue limit" },
  "api-starter": { title: "API Starter customers", detail: "50,000 requests/month · full speed by default" },
  "api-studio": { title: "API Studio customers", detail: "250,000 requests/month · higher request rate" },
  "api-enterprise": { title: "API Enterprise customers", detail: "1,000,000 requests/month · highest request rate" },
} as const;
const speedLabel = (delay: number) => delay === 0 ? "Full speed (0 ms)" : delay === 1500 ? "Throttled (+1.5 s)" : "Crawl (+5 s)";

export function AdminApiUsage() {
  const { role } = useSession();
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["admin-api-usage"], queryFn: () => devapi<Stats>({ action: "admin_stats" }), enabled: canManageTeam(role), refetchInterval: 30000 });
  if (!canManageTeam(role)) return <NotFound />;

  const update = async (body: Record<string, unknown>, message: string) => {
    try { await devapi(body); toast.success(message); await queryClient.invalidateQueries({ queryKey: ["admin-api-usage"] }); }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : "Could not update access"); }
  };
  const cards: [string, string][] = data ? [
    ["Total requests", number(data.total)], ["Requests today", number(data.today)], ["This month", number(data.month)],
    ["Active keys", number(data.activeKeys)], ["Failed requests", number(data.failed)], ["Rate-limit violations", number(data.rateLimited)],
    ["Average response", `${data.avgMs} ms`], ["Availability", `${data.availability}%`], ["Bandwidth", bytes(data.bytes)],
  ] : [];

  return <div>
    <div className="mb-8 border-b border-border pb-6"><p className="section-index">Administration / Developer API</p><h1 className="mt-2 text-3xl font-semibold">Platform API controls</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Customer identity, live queue state, per-key speed, suspension, and platform-wide usage. Secret hashes and webhook destinations are never returned.</p></div>
    {isLoading && <p className="text-sm text-muted-foreground">Loading usage…</p>}
    {error && <div role="alert"><p className="text-sm text-destructive">Could not load API usage.</p><Button variant="outline" className="mt-3" onClick={() => refetch()}>Try again</Button></div>}
    {data && <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{cards.map(([label, value]) => <div key={label} className="terminal-card p-4"><p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular">{value}</p></div>)}</div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="terminal-card p-5"><h2 className="flex items-center gap-2 font-medium"><Activity className="h-4 w-4" /> Most-used endpoints</h2><div className="mt-4 space-y-2">{data.endpoints.length ? data.endpoints.map(([endpoint, count]) => <div key={endpoint} className="flex justify-between gap-4 rounded-xl bg-background p-3 text-sm"><code className="min-w-0 break-all">{endpoint}</code><span className="shrink-0 tabular">{number(count)}</span></div>) : <p className="text-sm text-muted-foreground">No requests yet.</p>}</div></section>
        <section className="terminal-card p-5"><h2 className="flex items-center gap-2 font-medium"><KeyRound className="h-4 w-4" /> Top API consumers</h2><div className="mt-4 space-y-2">{data.accounts.length ? data.accounts.map(([account, count]) => { const customer = data.customers.find(c => c.user_id === account); return <div key={account} className="rounded-xl bg-background p-3"><p className="truncate text-sm">{customer?.name ?? "Unknown customer"}</p><code className="block truncate text-xs text-muted-foreground">{account}</code><div className="mt-2 flex items-center justify-between gap-3"><span className="text-sm tabular">{number(count)} requests</span><Button size="sm" variant="ghost" onClick={() => update({ action: "suspend_account", user_id: account, suspended: true }, "Account API access suspended")}><Ban /> Suspend account</Button></div></div>; }) : <p className="text-sm text-muted-foreground">No requests yet.</p>}</div></section>
      </div>

      <section className="mt-8"><div className="mb-5 flex items-end justify-between gap-4 border-b border-border pb-5"><div><h2 className="flex items-center gap-2 text-xl font-medium"><Users className="h-5 w-5" /> Customers and key speed</h2><p className="mt-2 text-sm text-muted-foreground">Keys are grouped by the customer’s current API plan. Changes apply on their next request.</p></div></div><div className="space-y-8">{(Object.keys(PLAN) as (keyof typeof PLAN)[]).map(plan => { const customers = data.customers.filter(customer => customer.plan === plan && data.keys.some(key => key.user_id === customer.user_id)); return <section key={plan} className="terminal-card overflow-hidden"><div className="border-b border-border p-5"><h3 className="font-medium">{PLAN[plan].title}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{PLAN[plan].detail}</p></div>{customers.length ? <div className="divide-y divide-border">{customers.map(customer => { const keys = data.keys.filter(key => key.user_id === customer.user_id); const blocked = data.blocks.some(block => block.user_id === customer.user_id); return <article key={customer.user_id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="font-medium">{customer.name}</p><code className="text-xs text-muted-foreground">{customer.user_id}</code><p className="mt-2 text-xs text-muted-foreground"><span className="tabular">{number(customer.used)} / {number(customer.quota)}</span> monthly requests · {customer.running} running · {customer.waiting} waiting</p></div><Button size="sm" variant={blocked ? "outline" : "ghost"} onClick={() => update({ action: "suspend_account", user_id: customer.user_id, suspended: !blocked }, blocked ? "Account API access restored" : "Account API access suspended")}>{blocked ? <><CheckCircle2 /> Restore account</> : <><Ban /> Suspend account</>}</Button></div><div className="mt-4 grid gap-3">{keys.map(key => <div key={key.id} className="grid gap-3 rounded-2xl bg-background p-4 lg:grid-cols-[minmax(0,1fr)_12rem_auto] lg:items-center"><div className="min-w-0"><p className="truncate text-sm font-medium">{key.name} <span className="ml-1 text-xs font-normal text-muted-foreground">{key.prefix}…</span></p><p className="mt-1 text-xs text-muted-foreground">{key.revoked_at ? "Revoked" : key.suspended ? "Suspended" : "Active"} · created {new Date(key.created_at).toLocaleDateString()}</p></div><label className="grid gap-1 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><Gauge className="h-3.5 w-3.5" /> Speed / delay</span>{plan === "free" ? <span className="flex h-9 items-center rounded-lg border border-border px-3 text-foreground">15 s minimum + FIFO queue</span> : <select aria-label={`Speed for ${key.name}`} className="h-9 rounded-lg border border-input bg-background px-2 text-sm text-foreground" value={key.delay_ms} disabled={!!key.revoked_at} onChange={e => update({ action: "speed", id: key.id, delay_ms: Number(e.target.value) }, `Key set to ${speedLabel(Number(e.target.value))}`)}><option value={0}>Full speed (0 ms)</option><option value={1500}>Throttled (+1.5 s)</option><option value={5000}>Crawl (+5 s)</option></select>}</label><Button size="sm" variant={key.suspended ? "outline" : "ghost"} disabled={!!key.revoked_at} onClick={() => update({ action: "suspend", id: key.id, suspended: !key.suspended }, key.suspended ? "Key restored" : "Key suspended")}>{key.revoked_at ? "Revoked" : key.suspended ? <><CheckCircle2 /> Restore key</> : <><Ban /> Suspend key</>}</Button></div>)}</div></article>; })}</div> : <p className="p-5 text-sm text-muted-foreground">No customers with API keys in this plan.</p>}</section>; })}</div></section>
      <section className="terminal-card mt-8 p-5"><h2 className="font-medium">Studio Alert usage</h2><p className="mt-1 text-xs text-muted-foreground">Aggregate delivery counts only; private Discord destinations are not exposed to administrators.</p><div className="mt-4 grid grid-cols-2 gap-3 sm:max-w-md"><div className="rounded-xl bg-background p-4"><p className="text-xs text-muted-foreground">Deliveries</p><p className="mt-1 text-2xl tabular">{number(data.alertTotal)}</p></div><div className="rounded-xl bg-background p-4"><p className="text-xs text-muted-foreground">Failures</p><p className="mt-1 text-2xl tabular">{number(data.alertFailures)}</p></div></div></section>
      {data.blocks.length > 0 && <section className="terminal-card mt-6 p-5"><h2 className="font-medium">Suspended accounts</h2><p className="mt-1 text-xs text-muted-foreground">Restore accounts from their customer section above.</p></section>}
    </>}
  </div>;
}

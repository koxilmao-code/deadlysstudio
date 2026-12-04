import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Ban, CheckCircle2, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { devapi } from "@/lib/devapi";
import { useSession } from "@/hooks/useSession";
import { canManageTeam } from "@/lib/teamRoles";
import NotFound from "@/pages/NotFound";

type Stats = {
  total: number; today: number; month: number; activeKeys: number; failed: number; rateLimited: number;
  avgMs: number; availability: number; bytes: number; endpoints: [string, number][]; accounts: [string, number][];
  keys: { id: string; user_id: string; name: string; prefix: string; used: number; monthly_quota: number; suspended: boolean; revoked_at: string | null; created_at: string }[];
  blocks: { user_id: string; reason: string | null; created_at: string }[];
};

const number = (value: number) => Math.round(value).toLocaleString();
const bytes = (value: number) => value >= 1e9 ? `${(value / 1e9).toFixed(2)} GB` : value >= 1e6 ? `${(value / 1e6).toFixed(2)} MB` : `${(value / 1e3).toFixed(1)} KB`;

export function AdminApiUsage() {
  const { role } = useSession();
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin-api-usage"], queryFn: () => devapi<Stats>({ action: "admin_stats" }), enabled: canManageTeam(role), refetchInterval: 30000 });
  if (!canManageTeam(role)) return <NotFound />;

  const update = async (body: Record<string, unknown>, message: string) => {
    try {
      await devapi(body);
      toast.success(message);
      queryClient.invalidateQueries({ queryKey: ["admin-api-usage"] });
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not update access");
    }
  };
  const cards: [string, string][] = data ? [
    ["Total requests", number(data.total)], ["Requests today", number(data.today)], ["This month", number(data.month)],
    ["Active keys", number(data.activeKeys)], ["Failed requests", number(data.failed)], ["Rate-limit violations", number(data.rateLimited)],
    ["Average response", `${data.avgMs} ms`], ["Availability", `${data.availability}%`], ["Bandwidth", bytes(data.bytes)],
  ] : [];

  return (
    <div>
      <div className="mb-8 border-b border-border pb-6"><p className="section-index">Administration / Developer API</p><h1 className="mt-2 text-3xl font-semibold">Platform API usage</h1><p className="mt-2 text-sm text-muted-foreground">Live platform-wide metrics. Only owners and administrators can view or change access.</p></div>
      {isLoading && <p className="text-sm text-muted-foreground">Loading usage…</p>}
      {error && <p className="text-sm text-destructive">Could not load API usage.</p>}
      {data && <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{cards.map(([label, value]) => <div key={label} className="terminal-card p-4"><p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular">{value}</p></div>)}</div>
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <section className="terminal-card p-5"><h2 className="flex items-center gap-2 font-medium"><Activity className="h-4 w-4" /> Most-used endpoints</h2><div className="mt-4 space-y-2">{data.endpoints.length ? data.endpoints.map(([endpoint, count]) => <div key={endpoint} className="flex justify-between gap-4 rounded-xl bg-background p-3 text-sm"><code className="min-w-0 break-all">{endpoint}</code><span className="shrink-0 tabular">{number(count)}</span></div>) : <p className="text-sm text-muted-foreground">No requests yet.</p>}</div></section>
          <section className="terminal-card p-5"><h2 className="flex items-center gap-2 font-medium"><KeyRound className="h-4 w-4" /> Top API consumers</h2><div className="mt-4 space-y-2">{data.accounts.length ? data.accounts.map(([account, count]) => <div key={account} className="rounded-xl bg-background p-3"><code className="block truncate text-xs text-muted-foreground">{account}</code><div className="mt-2 flex items-center justify-between gap-3"><span className="text-sm tabular">{number(count)} requests</span><Button size="sm" variant="ghost" onClick={() => update({ action: "suspend_account", user_id: account, suspended: true }, "Account API access suspended")}><Ban /> Suspend account</Button></div></div>) : <p className="text-sm text-muted-foreground">No requests yet.</p>}</div></section>
        </div>
        {data.blocks.length > 0 && <section className="terminal-card mt-6 p-5"><h2 className="font-medium">Suspended accounts</h2><div className="mt-4 space-y-2">{data.blocks.map((block) => <div key={block.user_id} className="flex flex-col gap-3 rounded-xl bg-background p-3 sm:flex-row sm:items-center sm:justify-between"><div><code className="text-xs">{block.user_id}</code><p className="mt-1 text-xs text-muted-foreground">{block.reason}</p></div><Button size="sm" variant="outline" onClick={() => update({ action: "suspend_account", user_id: block.user_id, suspended: false }, "Account API access restored")}><CheckCircle2 /> Restore account</Button></div>)}</div></section>}
        <section className="terminal-card mt-6 overflow-hidden"><div className="border-b border-border p-5"><h2 className="font-medium">API keys</h2><p className="mt-1 text-xs text-muted-foreground">Suspend a key instantly, or restore it later. Secret hashes are never returned.</p></div><div className="divide-y divide-border">{data.keys.length ? data.keys.map((key) => <div key={key.id} className="grid gap-3 p-4 lg:grid-cols-[1fr_1.3fr_8rem_auto] lg:items-center"><div><p className="text-sm font-medium">{key.name}</p><code className="text-xs text-muted-foreground">{key.prefix}…</code></div><code className="truncate text-xs text-muted-foreground">{key.user_id}</code><p className="text-xs tabular text-muted-foreground">{number(key.used)} / {number(key.monthly_quota)}</p><Button size="sm" variant={key.suspended ? "outline" : "ghost"} disabled={!!key.revoked_at} onClick={() => update({ action: "suspend", id: key.id, suspended: !key.suspended }, key.suspended ? "Key restored" : "Key suspended")}>{key.revoked_at ? "Revoked" : key.suspended ? <><CheckCircle2 /> Restore</> : <><Ban /> Suspend</>}</Button></div>) : <p className="p-5 text-sm text-muted-foreground">No API keys created yet.</p>}</div></section>
      </>}
    </div>
  );
}

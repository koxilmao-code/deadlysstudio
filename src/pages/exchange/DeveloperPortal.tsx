import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Activity, BookOpen, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { API_PLANS } from "@/data/plans";
import { devapi, usagePct } from "@/lib/devapi";
import { useSession } from "@/hooks/useSession";
import { PageHead, Panel, SignInPrompt } from "./kit";
import StudioAlerts from "@/components/StudioAlerts";

type ApiKey = {
  id: string; name: string; prefix: string; scopes: string[]; monthly_quota: number; used: number;
  period: string; revoked_at: string | null; suspended: boolean; last_used_at: string | null; created_at: string;
};
type RequestRow = { endpoint: string; status: number; ms: number; created_at: string };
type PortalData = { keys: ApiKey[]; recent: RequestRow[]; plan: string; periodEnd: string | null; blocked: boolean };

const planName = (id: string) => API_PLANS.find((plan) => plan.id === id)?.name ?? "Free";
const date = (value: string) => new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
const field = "h-11 rounded-xl border-border bg-background";

export default function DeveloperPortal() {
  const { session, ready } = useSession();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [historyScope, setHistoryScope] = useState(true);
  const [secret, setSecret] = useState("");
  const uid = session?.user.id;
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["developer-api", uid],
    queryFn: () => devapi<PortalData>({ action: "list" }),
    enabled: !!uid,
  });

  if (!ready) return <Panel><p className="text-sm text-muted-foreground">Loading…</p></Panel>;
  if (!session) return <SignInPrompt next="/exchange/developers" />;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["developer-api", uid] });
  const createKey = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const scopes = historyScope ? ["games:read", "history:read"] : ["games:read"];
      const result = await devapi<{ key: string }>({ action: "create", name, scopes });
      setSecret(result.key);
      setName("");
      setShowForm(false);
      await refetch();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not create key");
    } finally {
      setCreating(false);
    }
  };
  const revoke = async (key: ApiKey) => {
    if (!window.confirm(`Revoke “${key.name}”? Applications using it will stop working immediately.`)) return;
    try {
      await devapi({ action: "revoke", id: key.id });
      toast.success("API key revoked");
      refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not revoke key");
    }
  };
  const copy = async () => {
    await navigator.clipboard.writeText(secret);
    toast.success("API key copied");
  };
  const activeKeys = data?.keys.filter((key) => !key.revoked_at) ?? [];
  const plan = API_PLANS.find((item) => item.id === data?.plan) ?? API_PLANS[0];

  return (
    <div>
      <PageHead index="Account / Developer API" title="Developer API" desc="Create secure keys, choose their permissions, and track every request.">
        <Button asChild variant="outline" className="rounded-full"><Link to="/developers/api"><BookOpen /> Documentation</Link></Button>
      </PageHead>

      {params.get("checkout") === "success" && <p className="mb-5 rounded-2xl border border-border bg-card p-4 text-sm">Checkout complete. Your new allowance will appear as soon as billing confirms it.</p>}
      {data?.blocked && <p className="mb-5 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm" role="alert">API access for this account is suspended. Contact Outrun support.</p>}

      <section className="grid gap-4 md:grid-cols-3">
        <Panel><p className="text-xs uppercase tracking-wider text-muted-foreground">API plan</p><p className="mt-2 text-2xl font-semibold">{planName(data?.plan ?? "free")}</p><Link to="/developers/api#pricing" className="mt-3 inline-block text-xs text-muted-foreground underline">View API plans</Link></Panel>
        <Panel><p className="text-xs uppercase tracking-wider text-muted-foreground">Monthly allowance</p><p className="mt-2 text-2xl font-semibold tabular">{plan.requests}</p><p className="mt-3 text-xs text-muted-foreground">Resets on the 1st of each month (UTC)</p></Panel>
        <Panel><p className="text-xs uppercase tracking-wider text-muted-foreground">Rate limit</p><p className="mt-2 text-2xl font-semibold tabular">{plan.rpm} / min</p><p className="mt-3 text-xs text-muted-foreground">{plan.keys} · Server-enforced</p></Panel>
      </section>

      <Panel title="API keys" className="mt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">The full key is shown only once. Outrun stores just its secure hash.</p>
          <Button onClick={() => setShowForm((value) => !value)} className="rounded-xl" disabled={data?.blocked}><Plus /> New key</Button>
        </div>

        {showForm && <form onSubmit={createKey} className="mt-5 rounded-2xl border border-border bg-background p-4">
          <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
            <div className="grid gap-2"><Label htmlFor="key-name">Key name</Label><Input id="key-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required placeholder="Discord bot" className={field} /></div>
            <Button type="submit" disabled={creating || !name.trim()} className="h-11 rounded-xl">{creating ? "Creating…" : "Create key"}</Button>
          </div>
          <fieldset className="mt-4"><legend className="text-xs font-medium">Permissions</legend><div className="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground"><label className="flex items-center gap-2"><input type="checkbox" checked disabled /> Live game data</label><label className="flex items-center gap-2"><input type="checkbox" checked={historyScope} onChange={(event) => setHistoryScope(event.target.checked)} /> Historical data</label></div></fieldset>
        </form>}

        <div className="mt-5 space-y-3">
          {isLoading && <p className="py-6 text-center text-sm text-muted-foreground">Loading keys…</p>}
          {error && <p className="py-6 text-center text-sm text-destructive">Could not load your keys. Please refresh.</p>}
          {data && !activeKeys.length && <div className="rounded-2xl border border-dashed border-border p-8 text-center"><KeyRound className="mx-auto h-6 w-6 text-muted-foreground" /><p className="mt-3 text-sm font-medium">No active keys yet</p><p className="mt-1 text-xs text-muted-foreground">Create one to make your first API request.</p></div>}
          {data?.keys.map((key) => <article key={key.id} className="rounded-2xl border border-border bg-background p-4">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{key.name}</h3>{key.revoked_at ? <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">Revoked</span> : key.suspended ? <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] text-destructive">Suspended</span> : <span className="rounded-full bg-up/15 px-2 py-0.5 text-[11px] text-up">Active</span>}</div><code className="mt-1 block truncate text-xs text-muted-foreground">{key.prefix}…</code></div>
              {!key.revoked_at && <Button variant="ghost" size="sm" onClick={() => revoke(key)} className="self-start text-muted-foreground hover:text-destructive"><Trash2 /> Revoke</Button>}
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${usagePct(key.used, key.monthly_quota)}%` }} /></div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span className="tabular">{key.used.toLocaleString()} / {key.monthly_quota.toLocaleString()} requests</span><span>Created {date(key.created_at)}</span></div>
            <p className="mt-3 text-xs text-muted-foreground">Permissions: {key.scopes.includes("history:read") ? "Live + historical data" : "Live game data"}</p>
          </article>)}
        </div>
      </Panel>

      <StudioAlerts />

      <Panel title="Recent requests" className="mt-6">
        {!data?.recent.length ? <div className="py-6 text-center"><Activity className="mx-auto h-6 w-6 text-muted-foreground" /><p className="mt-3 text-sm text-muted-foreground">Your latest API requests will appear here.</p></div> : <div className="space-y-2">{data.recent.map((request, index) => <div key={`${request.created_at}-${index}`} className="grid gap-1 rounded-xl bg-background p-3 text-xs sm:grid-cols-[1fr_4rem_5rem_9rem] sm:items-center"><code className="break-all">{request.endpoint}</code><span className={request.status >= 400 ? "text-destructive" : "text-up"}>{request.status}</span><span className="tabular text-muted-foreground">{request.ms} ms</span><span className="text-muted-foreground">{new Date(request.created_at).toLocaleString()}</span></div>)}</div>}
      </Panel>

      <Dialog open={!!secret} onOpenChange={(open) => { if (!open) setSecret(""); }}>
        <DialogContent className="max-h-[calc100dvh-2rem] w-[calc100%-2rem] overflow-y-auto rounded-3xl">
          <DialogHeader><DialogTitle>Copy your API key now</DialogTitle><DialogDescription>For security, this is the only time the full key will be shown.</DialogDescription></DialogHeader>
          <code className="break-all rounded-2xl border border-border bg-card p-4 text-sm">{secret}</code>
          <Button onClick={copy} className="rounded-xl"><Copy /> Copy API key</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

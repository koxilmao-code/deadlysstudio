import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, CheckCircle2, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { devapi } from "@/lib/devapi";
import { useMyGames } from "@/pages/exchange/kit";
import { Panel } from "@/pages/exchange/kit";

export type StudioAlert = {
  id: string; game_id: string; game_name: string; external_game_id: string; url_mask: string;
  enabled: boolean; deliveries: number; failures: number; last_status: number | null;
  last_delivered_at: string | null; last_error: string | null; created_at: string;
};

export default function StudioAlerts() {
  const games = useMyGames();
  const queryClient = useQueryClient();
  const [gameId, setGameId] = useState("");
  const [url, setUrl] = useState("");
  const [showForm, setShowForm] = useState(false);
  const alerts = useQuery({
    queryKey: ["studio-alerts"],
    queryFn: () => devapi<{ alerts: StudioAlert[] }>({ action: "alerts_list" }),
  });
  const mutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => devapi(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["studio-alerts"] }),
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update Studio Alerts"),
  });

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!gameId || !url.trim()) return;
    try {
      await devapi({ action: "alert_save", game_id: gameId, url });
      setUrl(""); setGameId(""); setShowForm(false);
      await alerts.refetch();
      toast.success("Discord alert destination saved and encrypted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save webhook");
    }
  };
  const robloxGames = (games.data ?? []).filter((game) => game.platform === "roblox");

  return (
    <Panel title="Studio Discord Webhook Alerts" className="mt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">Get a private Discord ping for player swings over 20%, new tracked player peaks, and icon or description updates. Alerts use existing game readings and have a 60-minute cooldown.</p>
          <p className="mt-2 text-xs text-muted-foreground">Only you see this masked destination. Outrun administrators see delivery counts, never webhook URLs.</p>
        </div>
        <Button onClick={() => setShowForm((value) => !value)} className="shrink-0 rounded-xl"><Bell /> Add webhook</Button>
      </div>

      {showForm && <form onSubmit={save} className="mt-5 grid gap-4 rounded-2xl border border-border bg-background p-4">
        <div className="grid gap-2">
          <Label htmlFor="alert-game">Your Roblox game</Label>
          <select id="alert-game" value={gameId} onChange={(event) => setGameId(event.target.value)} required className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm">
            <option value="">Choose a game</option>
            {robloxGames.map((game) => <option key={game.id} value={game.id}>{game.name}</option>)}
          </select>
          {!games.isLoading && !robloxGames.length && <p className="text-xs text-muted-foreground">Add a Roblox game from Dashboard → Home first.</p>}
        </div>
        <div className="grid gap-2"><Label htmlFor="discord-webhook">Discord channel webhook URL</Label><Input id="discord-webhook" type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://discord.com/api/webhooks/…" required className="h-11 rounded-xl border-border bg-background" autoComplete="off" /></div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-muted-foreground">Discord: Edit channel → Integrations → Webhooks → Copy URL.</p><Button type="submit" disabled={mutation.isPending || !gameId || !url.trim()} className="rounded-xl">Save encrypted webhook</Button></div>
      </form>}

      <div className="mt-5 space-y-3">
        {alerts.isLoading && <p className="py-4 text-center text-sm text-muted-foreground">Loading alert destinations…</p>}
        {alerts.data && !alerts.data.alerts.length && <div className="rounded-2xl border border-dashed border-border p-6 text-center"><Bell className="mx-auto h-5 w-5 text-muted-foreground" /><p className="mt-2 text-sm text-muted-foreground">No Discord alerts connected yet.</p></div>}
        {alerts.data?.alerts.map((alert) => <article key={alert.id} className="rounded-2xl border border-border bg-background p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{alert.game_name}</h3><span className={`rounded-full px-2 py-0.5 text-[11px] ${alert.enabled ? "bg-up/15 text-up" : "bg-secondary text-muted-foreground"}`}>{alert.enabled ? "Active" : "Paused"}</span></div><code className="mt-1 block truncate text-xs text-muted-foreground">{alert.url_mask}</code></div>
            <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" onClick={async () => { try { await devapi({ action: "alert_test", id: alert.id }); toast.success("Test alert delivered"); await alerts.refetch(); } catch (error) { toast.error(error instanceof Error ? error.message : "Test failed"); await alerts.refetch(); } }}><Send /> Test</Button>
              <Button size="sm" variant="ghost" onClick={() => mutation.mutate({ action: "alert_toggle", id: alert.id, enabled: !alert.enabled })}>{alert.enabled ? <BellOff /> : <Bell />}{alert.enabled ? "Pause" : "Resume"}</Button>
              <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={() => { if (confirm("Remove this Discord destination?")) mutation.mutate({ action: "alert_delete", id: alert.id }); }}><Trash2 /> Remove</Button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground"><span>{alert.deliveries} deliveries</span><span>{alert.failures} failures</span>{alert.last_delivered_at && <span>Last: {new Date(alert.last_delivered_at).toLocaleString()}</span>}</div>
          {alert.last_status && alert.last_status < 400 && <p className="mt-2 flex items-center gap-1 text-xs text-up"><CheckCircle2 className="h-3.5 w-3.5" /> Last delivery accepted by Discord</p>}
          {alert.last_error && <p className="mt-2 text-xs text-destructive">{alert.last_error}{alert.last_status && [401, 404, 410].includes(alert.last_status) ? " — destination paused automatically" : ""}</p>}
        </article>)}
      </div>
    </Panel>
  );
}

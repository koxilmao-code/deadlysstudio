import { Link } from "react-router-dom";
import { Code2, Crown, Rocket, Zap } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { PriceCard } from "@/components/PriceCard";
import { Button } from "@/components/ui/button";
import { API_PLANS } from "@/data/plans";
import { API_BASE } from "@/lib/devapi";
import { useSession } from "@/hooks/useSession";

const ICONS = [<Code2 className="h-5 w-5" />, <Rocket className="h-5 w-5" />, <Zap className="h-5 w-5" />, <Crown className="h-5 w-5" />];
const ENDPOINTS: [string, string, string][] = [
  ["GET", "/v1/games/{id}", "Game information — name, creator, description, icon"],
  ["GET", "/v1/games/{id}/stats", "Live players, visits, favorites, votes, rank"],
  ["GET", "/v1/games/{id}/history?range=7d", "Player & visit history (24h, 7d, 30d)"],
  ["GET", "/v1/games/top", "Top tracked games by players right now"],
  ["GET", "/v1/games/trending", "Fastest-rising tracked games"],
];
const ERRORS: [string, string, string][] = [
  ["400", "bad_request", "A parameter is invalid"], ["401", "invalid_key", "Key missing, wrong or revoked"], ["403", "suspended", "Key suspended by Outrun"],
  ["404", "not_found", "Unknown endpoint or game"], ["429", "rate_limited / quota_exceeded", "Over 60 requests/min or monthly quota"], ["502", "upstream_error", "Roblox did not respond"],
];
const Code = ({ children }: { children: string }) => <pre className="overflow-x-auto rounded-2xl border border-border bg-card p-4 text-xs leading-relaxed"><code>{children}</code></pre>;
const H = ({ id, children }: { id: string; children: string }) => <h2 id={id} className="scroll-mt-28 pt-14 text-2xl font-medium md:text-3xl">{children}</h2>;

export default function Developers() {
  const { session } = useSession();
  const cta = session ? "/exchange/developers" : "/auth?next=/exchange/developers";
  return (
    <div className="public-page min-h-screen bg-background">
      <PublicHeader />
      <main className="studio-shell pb-24 pt-32">
        <p className="section-index">Developers</p>
        <h1 className="mt-3 max-w-4xl text-4xl font-medium leading-[0.95] sm:text-5xl md:text-7xl">The Outrun API.</h1>
        <p className="mt-6 max-w-xl text-sm text-muted-foreground">Live Roblox game stats for your Discord bots, in-game boards, spreadsheets and alerts. Start free with 500 requests a month.</p>
        <div className="mt-8 flex flex-wrap gap-3"><Button asChild className="h-11 rounded-full px-6"><Link to={cta}>Get your API key</Link></Button><Button asChild variant="outline" className="h-11 rounded-full px-6"><a href="#endpoints">View endpoints</a></Button></div>

        <nav className="mt-10 flex gap-2 overflow-x-auto pb-1 text-xs [scrollbar-width:none]">{["start", "auth", "endpoints", "examples", "errors", "limits", "pricing", "changelog"].map((s) => <a key={s} href={`#${s}`} className="shrink-0 rounded-full border border-border px-3 py-1.5 capitalize text-muted-foreground hover:text-foreground">{s}</a>)}</nav>

        <div className="max-w-3xl">
          <H id="start">Getting started</H>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Sign in and open <span className="text-foreground">Dashboard → Developer API</span>.</li>
            <li>Create a key. It is shown <span className="text-foreground">once</span> — copy it somewhere safe.</li>
            <li>Send it with every request. Keep it on your server, never in a public game script or website.</li>
          </ol>
          <H id="auth">Authentication</H>
          <p className="mt-4 text-sm text-muted-foreground">Base URL:</p>
          <Code>{API_BASE}</Code>
          <p className="mt-4 text-sm text-muted-foreground">Pass your key as a bearer token (or the <code>x-api-key</code> header):</p>
          <Code>{`Authorization: Bearer outrun_live_xxxxxxxxxxxxxxxx`}</Code>
          <H id="endpoints">Endpoints</H>
          <div className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border">
            {ENDPOINTS.map(([m, p, d]) => <div key={p} className="flex flex-col gap-1 bg-card p-4 sm:flex-row sm:items-center sm:gap-4"><span className="w-fit rounded-md bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">{m}</span><code className="break-all text-sm">{p}</code><span className="text-xs text-muted-foreground sm:ml-auto sm:text-right">{d}</span></div>)}
          </div>
          <H id="examples">Examples</H>
          <p className="mt-4 text-sm text-muted-foreground">cURL</p>
          <Code>{`curl "${API_BASE}/v1/games/66654135/stats" \\\n  -H "Authorization: Bearer $OUTRUN_KEY"`}</Code>
          <p className="mt-4 text-sm text-muted-foreground">Response</p>
          <Code>{`{\n  "id": 66654135,\n  "players": 308120,\n  "visits": 13420559012,\n  "favorites": 6120044,\n  "up_votes": 2810330,\n  "down_votes": 310210,\n  "rank": 4\n}`}</Code>
          <p className="mt-4 text-sm text-muted-foreground">Node.js</p>
          <Code>{`const r = await fetch("${API_BASE}/v1/games/top", {\n  headers: { Authorization: \`Bearer \${process.env.OUTRUN_KEY}\` },\n});\nconst { data } = await r.json();`}</Code>
          <p className="mt-4 text-sm text-muted-foreground">Python</p>
          <Code>{`import os, requests\nr = requests.get("${API_BASE}/v1/games/trending",\n    headers={"Authorization": f"Bearer {os.environ['OUTRUN_KEY']}"})\nprint(r.json()["data"])`}</Code>
          <H id="errors">Error codes</H>
          <p className="mt-4 text-sm text-muted-foreground">Errors look like <code>{`{ "error": { "code": "...", "message": "..." } }`}</code>.</p>
          <div className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border text-sm">
            {ERRORS.map(([s, c, d]) => <div key={s} className="grid grid-cols-[3rem_1fr] gap-x-3 bg-card p-3 sm:grid-cols-[3rem_14rem_1fr]"><span className="font-medium">{s}</span><code className="break-all text-xs sm:text-sm">{c}</code><span className="col-span-2 text-xs text-muted-foreground sm:col-span-1 sm:text-sm">{d}</span></div>)}
          </div>
          <H id="limits">Rate limits</H>
          <p className="mt-4 text-sm text-muted-foreground">Each key allows 60 requests per minute and its plan's monthly quota, reset on the 1st (UTC). Every response includes <code>X-RateLimit-Limit</code> and <code>X-RateLimit-Remaining</code>.</p>
        </div>

        <H id="pricing">API pricing</H>
        <div className="mt-8 grid gap-6 pt-3 sm:grid-cols-2 xl:grid-cols-4">
          {API_PLANS.map((p, i) => (
            <PriceCard key={p.id} icon={ICONS[i]} name={p.name} price={p.price} note={p.id === "free" ? "No card needed" : "Billed monthly · Cancel anytime"} quota={p.requests} quotaTag={p.keys}
              badge={p.badge} featured={p.featured} features={[...p.features, [`${p.rpm} requests / min`, "Burst limit"]]}
              action={p.id === "free" ? <Button asChild className={`h-12 w-full rounded-2xl font-semibold ${p.featured ? "" : "bg-secondary text-foreground hover:bg-secondary/80"}`}><Link to={cta}>{session ? "Create free key" : "Sign in to start"} →</Link></Button>
                : <Button asChild variant="secondary" className={`h-12 w-full rounded-2xl font-semibold ${p.featured ? "bg-primary text-primary-foreground hover:bg-primary/90" : ""}`}><a href={`mailto:koxilmao@gmail.com?subject=${encodeURIComponent(`Outrun API ${p.name} plan`)}`}>Request {p.name} →</a></Button>} />
          ))}
        </div>

        <div className="max-w-3xl">
          <H id="changelog">Version history & changelog</H>
          <ul className="mt-4 space-y-3 text-sm"><li className="rounded-2xl border border-border bg-card p-4"><span className="font-medium">v1.0 — December 2026</span><span className="block text-muted-foreground">First release: game info, stats, history, top and trending endpoints; API keys with monthly quotas.</span></li></ul>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

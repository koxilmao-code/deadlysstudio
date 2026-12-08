import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Play } from "lucide-react";
import "@google/model-viewer";
import { supabase } from "@/integrations/supabase/client";

export type PortfolioItem = {
  id: string; user_id: string; kind: "roblox" | "video" | "model" | "audio" | "image" | "link";
  title: string; description: string | null; media_path: string | null; external_url: string | null; position: number; created_at: string;
};

function SignedMedia({ item }: { item: PortfolioItem }) {
  const query = useQuery({
    queryKey: ["talent-media", item.id],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<{ url: string }>("talent-media", { body: { id: item.id } });
      if (error) throw error;
      return data.url;
    },
    staleTime: 45 * 60 * 1000,
  });
  if (query.isLoading) return <div className="grid aspect-video place-items-center bg-secondary text-sm text-muted-foreground">Preparing private media…</div>;
  if (query.error || !query.data) return <div className="grid aspect-video place-items-center bg-secondary text-sm text-muted-foreground">Media is temporarily unavailable.</div>;
  if (item.kind === "video") return <video src={query.data} controls playsInline preload="metadata" className="aspect-video w-full bg-background object-contain" />;
  if (item.kind === "audio") return <div className="p-5"><audio src={query.data} controls preload="metadata" className="w-full" /></div>;
  if (item.kind === "model") return <model-viewer src={query.data} alt={item.title} camera-controls auto-rotate loading="lazy" shadow-intensity="1" style={{ width: "100%", height: "320px", background: "hsl(var(--secondary))" }} />;
  return <img src={query.data} alt={item.title} loading="lazy" className="aspect-video w-full bg-secondary object-cover" />;
}

export function PortfolioCard({ item }: { item: PortfolioItem }) {
  const external = item.external_url;
  return (
    <article className="overflow-hidden rounded-3xl border border-border bg-card">
      {item.media_path ? <SignedMedia item={item} /> : item.kind === "roblox" ? <div className="grid aspect-video place-items-center bg-secondary"><Play className="h-9 w-9 text-muted-foreground" /></div> : external && item.kind === "image" ? <img src={external} alt={item.title} loading="lazy" className="aspect-video w-full object-cover" /> : null}
      <div className="p-5">
        <div className="flex items-start justify-between gap-3"><div><p className="section-index">{item.kind === "model" ? "Interactive 3D" : item.kind}</p><h3 className="mt-1 font-medium">{item.title}</h3></div>{external && <a href={external} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground">{item.kind === "roblox" ? "Test on Roblox" : "Open"}<ExternalLink className="h-3.5 w-3.5" /></a>}</div>
        {item.description && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.description}</p>}
      </div>
    </article>
  );
}

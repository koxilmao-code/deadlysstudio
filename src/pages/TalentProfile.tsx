import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BadgeCheck, ExternalLink } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { Empty, Retry } from "@/components/talent/Fields";
import { PortfolioCard, type PortfolioItem } from "@/components/talent/Portfolio";
import type { PublicProfile, TalentProfile } from "@/components/talent/types";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import { devapi } from "@/lib/devapi";
import { AVAILABILITY, contactHref, contactLabel, TALENT_DISCORD_INVITE } from "@/lib/talent";
import { canManageTeam } from "@/lib/teamRoles";

export default function TalentProfile() {
  const { id } = useParams();
  const { session, role } = useSession();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["talent-profile", id], enabled: !!id,
    queryFn: async () => {
      const [{ data, error }, { data: work, error: workError }] = await Promise.all([
        supabase.from("talent_profiles").select("*, profiles!inner(display_name,avatar_url,bio,services,is_public)").eq("user_id", id!).maybeSingle(),
        supabase.from("talent_portfolio_items").select("*").eq("user_id", id!).order("position").order("created_at", { ascending: false }),
      ]);
      if (error) throw error;
      if (workError) throw workError;
      return { profile: data as unknown as (TalentProfile & { profiles: PublicProfile }) | null, work: work as PortfolioItem[] };
    },
  });
  const verify = async (verified: boolean) => {
    try { await devapi({ action: "talent_verify", user_id: id, verified }); toast.success(verified ? "Creator verified" : "Verification removed"); qc.invalidateQueries({ queryKey: ["talent-profile", id] }); qc.invalidateQueries({ queryKey: ["talent"] }); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not update verification"); }
  };
  const creator = query.data?.profile;
  const base = creator?.profiles;
  const href = contactHref(creator?.contact_method ?? null, creator?.contact_value ?? null);
  return <div className="public-page min-h-screen bg-background"><PublicHeader /><main className="studio-shell pb-24 pt-36 md:pt-40"><Link to="/talent" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Outrun Talent</Link>{query.isLoading && <p className="py-20 text-center text-sm text-muted-foreground">Loading creator…</p>}{query.error && <Retry retry={() => query.refetch()} />}{query.data && !creator && <div className="mt-8"><Empty title="This creator profile is private or does not exist." action={<Button asChild variant="outline"><Link to="/talent">Browse creators</Link></Button>} /></div>}{creator && base && <><section className="mt-8 border-b border-border pb-10"><div className="flex flex-col gap-6 md:flex-row md:items-start"><div>{base.avatar_url ? <img src={base.avatar_url} alt="" className="h-24 w-24 rounded-3xl object-cover" /> : <div className="grid h-24 w-24 place-items-center rounded-3xl bg-secondary text-3xl">{base.display_name[0]}</div>}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-3"><h1 className="text-4xl font-semibold md:text-6xl">{base.display_name}</h1>{creator.verified_at && <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs"><BadgeCheck className="h-4 w-4 text-chart" /> Verified creator</span>}</div><p className="mt-3 max-w-2xl text-lg text-muted-foreground">{creator.headline}</p><div className="mt-5 flex flex-wrap gap-2">{creator.skills.map(skill => <span key={skill} className="rounded-full border border-border px-3 py-1.5 text-xs">{skill}</span>)}</div></div><div className="flex shrink-0 flex-wrap gap-2">{session?.user.id === id && <Button asChild variant="outline" className="rounded-full"><Link to="/talent?tab=profile">Edit profile</Link></Button>}{canManageTeam(role) && <Button variant="outline" onClick={() => verify(!creator.verified_at)}>{creator.verified_at ? "Remove verification" : "Verify creator"}</Button>}</div></div></section><div className="mt-8 grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]"><aside className="h-fit terminal-card p-5"><p className="section-index">Work with {base.display_name}</p><dl className="mt-5 space-y-5 text-sm"><div><dt className="text-muted-foreground">Availability</dt><dd className="mt-1">{AVAILABILITY.find(a => a.id === creator.availability)?.label}</dd></div><div><dt className="text-muted-foreground">Starting rate</dt><dd className="mt-1">{creator.rate || "Discuss with creator"}</dd></div>{creator.roblox_username && <div><dt className="text-muted-foreground">Roblox username</dt><dd className="mt-1">{creator.roblox_username}</dd></div>}<div><dt className="text-muted-foreground">Tools</dt><dd className="mt-2 flex flex-wrap gap-2">{creator.tools.length ? creator.tools.map(tool => <span key={tool} className="rounded-full bg-secondary px-2 py-1 text-xs">{tool}</span>) : "Not listed"}</dd></div></dl>{href && <Button asChild className="mt-6 w-full rounded-full"><a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{contactLabel(creator.contact_method, creator.contact_value)}<ExternalLink /></a></Button>}{creator.contact_method === "discord" && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Join the <a href={TALENT_DISCORD_INVITE} target="_blank" rel="noreferrer" className="underline">Outrun Discord</a>, then contact this username directly.</p>}{creator.portfolio_url && <a href={creator.portfolio_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-xs underline">External portfolio <ExternalLink className="h-3 w-3" /></a>}<p className="mt-6 border-t border-border pt-5 text-xs leading-relaxed text-muted-foreground">Verified badges are manually reviewed by Outrun staff. Roblox contribution history is not automatically imported.</p></aside><div className="min-w-0"><section><p className="section-index">About</p><p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{base.bio || "This creator has not added a bio yet."}</p></section><section className="mt-10"><div className="mb-5 border-b border-border pb-4"><p className="section-index">Selected work</p><h2 className="mt-2 text-2xl font-medium">Portfolio</h2></div>{query.data.work.length ? <div className="grid gap-5 md:grid-cols-2">{query.data.work.map(item => <PortfolioCard key={item.id} item={item} />)}</div> : <Empty title="No public portfolio work yet." />}</section></div></div></>}</main><PublicFooter /></div>;
}

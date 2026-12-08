import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, BriefcaseBusiness, Search, Star, Users } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { ApplicationDialog, JobForm, MyApplications, StudioManager } from "@/components/talent/Jobs";
import { Empty, Retry, selectClass } from "@/components/talent/Fields";
import { ProfileEditor } from "@/components/talent/ProfileEditor";
import type { PublicProfile, StudioReview, TalentApplication, TalentJob, TalentProfile } from "@/components/talent/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import { AVAILABILITY, budgetLabel, SKILLS, TOOLS } from "@/lib/talent";

const tabs = [
  ["creators", "Find creators"], ["jobs", "Browse jobs"], ["profile", "My creator profile"], ["studio", "My studio"],
] as const;
type Tab = typeof tabs[number][0];
const validTab = (value: string | null): Tab => tabs.some(([id]) => id === value) ? value as Tab : "creators";

export default function Talent() {
  const { session, ready } = useSession();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => validTab(params.get("tab")));
  const [search, setSearch] = useState("");
  const [skill, setSkill] = useState("all");
  const [tool, setTool] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [applyTo, setApplyTo] = useState<TalentJob | null>(null);
  const [posting, setPosting] = useState(false);

  const creators = useQuery({
    queryKey: ["talent", "creators"],
    queryFn: async () => {
      const { data, error } = await supabase.from("talent_profiles").select("*, profiles!inner(display_name,avatar_url,bio,services,is_public)").eq("profiles.is_public", true).order("verified_at", { ascending: false, nullsFirst: false }).order("updated_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data as unknown as TalentProfile[];
    },
  });
  const jobs = useQuery({
    queryKey: ["talent-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("talent_jobs").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data as TalentJob[];
    },
  });
  const reviews = useQuery({
    queryKey: ["talent-reviews"],
    queryFn: async () => {
      const { data, error } = await supabase.from("talent_reviews").select("*").limit(500);
      if (error) throw error;
      return data as StudioReview[];
    },
  });
  const uid = session?.user.id;
  const ownProfile = useQuery({
    queryKey: ["my-talent-profile", uid], enabled: !!uid,
    queryFn: async () => {
      const [{ data: talent, error }, { data: base, error: baseError }] = await Promise.all([
        supabase.from("talent_profiles").select("*, profiles(display_name,avatar_url,bio,services,is_public)").eq("user_id", uid!).maybeSingle(),
        supabase.from("profiles").select("id,display_name,avatar_url,bio,services,is_public").eq("id", uid!).maybeSingle(),
      ]);
      if (error) throw error;
      if (baseError) throw baseError;
      return { talent: talent as unknown as TalentProfile | null, base: base as PublicProfile | null };
    },
  });
  const ownApplications = useQuery({
    queryKey: ["my-applications", uid], enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from("talent_applications").select("id,job_id,applicant_id,message,portfolio_url,rate,status,created_at,profile_snapshot").eq("applicant_id", uid!);
      if (error) throw error;
      return data as unknown as TalentApplication[];
    },
  });

  const filteredCreators = useMemo(() => (creators.data ?? []).filter(creator => {
    const text = `${creator.profiles?.display_name ?? ""} ${creator.headline} ${creator.skills.join(" ")} ${creator.tools.join(" ")}`.toLowerCase();
    return (!search || text.includes(search.toLowerCase())) && (skill === "all" || creator.skills.includes(skill)) && (tool === "all" || creator.tools.includes(tool)) && (availability === "all" || creator.availability === availability);
  }), [creators.data, search, skill, tool, availability]);
  const filteredJobs = useMemo(() => (jobs.data ?? []).filter(job => {
    const text = `${job.studio_name} ${job.title} ${job.role} ${job.description} ${job.tools.join(" ")}`.toLowerCase();
    return (!search || text.includes(search.toLowerCase())) && (skill === "all" || job.role === skill) && (tool === "all" || job.tools.includes(tool));
  }), [jobs.data, search, skill, tool]);

  const chooseTab = (next: Tab) => { setTab(next); setParams(next === "creators" ? {} : { tab: next }); setSearch(""); setSkill("all"); setTool("all"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const startApplication = (job: TalentJob) => {
    if (!session) return window.location.assign(`/auth?next=${encodeURIComponent("/talent?tab=jobs")}`);
    if (job.owner_id === session.user.id) return;
    if (!ownProfile.data?.talent || !ownProfile.data.base?.is_public) { chooseTab("profile"); return; }
    setApplyTo(job);
  };

  return (
    <div className="public-page min-h-screen bg-background">
      <PublicHeader />
      <main className="studio-shell pb-24 pt-36 md:pt-40">
        <section className="border-b border-border pb-10 md:pb-14">
          <p className="section-index">Outrun Talent / Roblox & game development</p>
          <h1 className="mt-5 max-w-5xl text-[clamp(2.8rem,7vw,6.5rem)] font-semibold leading-[0.94]">Good work finds<br /><span className="text-muted-foreground">the right people.</span></h1>
          <div className="mt-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><p className="max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">Search real creator profiles, explore multi-format portfolios, and hire through structured applications. Contact happens externally—no costly always-on chat.</p><div className="flex flex-wrap gap-3"><Button onClick={() => chooseTab(session ? "profile" : "creators")} className="min-h-11 rounded-full">{session ? "Publish your profile" : <Link to="/auth?next=/talent%3Ftab%3Dprofile">Join as a creator</Link>}</Button><Button variant="outline" onClick={() => session ? setPosting(true) : window.location.assign("/auth?next=/talent%3Ftab%3Dstudio")} className="min-h-11 rounded-full">Post a job</Button></div></div>
        </section>

        <nav aria-label="Talent sections" className="sticky top-[6.4rem] z-20 -mx-4 flex gap-1 overflow-x-auto border-b border-border bg-background/95 px-4 py-3 backdrop-blur-xl md:top-16 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{tabs.map(([id, label]) => <button key={id} onClick={() => chooseTab(id)} aria-current={tab === id ? "page" : undefined} className={`min-h-11 shrink-0 rounded-full px-4 text-sm transition-colors ${tab === id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>{label}</button>)}</nav>

        {(tab === "creators" || tab === "jobs") && <section className="py-8"><div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem_12rem] xl:grid-cols-[minmax(0,1fr)_12rem_12rem_12rem]"><label className="relative"><span className="sr-only">Search {tab}</span><Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" /><Input value={search} onChange={e => setSearch(e.target.value)} placeholder={tab === "creators" ? "Search creators, skills, or tools" : "Search roles, studios, or tools"} className="h-11 pl-10" /></label><select aria-label="Filter by skill" className={selectClass} value={skill} onChange={e => setSkill(e.target.value)}><option value="all">All skills</option>{SKILLS.map(value => <option key={value}>{value}</option>)}</select><select aria-label="Filter by tool" className={selectClass} value={tool} onChange={e => setTool(e.target.value)}><option value="all">All tools</option>{TOOLS.map(value => <option key={value}>{value}</option>)}</select>{tab === "creators" && <select aria-label="Filter by availability" className={selectClass} value={availability} onChange={e => setAvailability(e.target.value)}><option value="all">Any availability</option>{AVAILABILITY.map(value => <option key={value.id} value={value.id}>{value.label}</option>)}</select>}</div></section>}

        {tab === "creators" && <section><div className="mb-5 flex items-center justify-between"><p className="text-sm text-muted-foreground">{filteredCreators.length} creator{filteredCreators.length === 1 ? "" : "s"}</p><span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex"><BadgeCheck className="h-4 w-4" /> Verification is reviewed by Outrun staff</span></div>{creators.isLoading && <p className="py-16 text-center text-sm text-muted-foreground">Loading creators…</p>}{creators.error && <Retry retry={() => creators.refetch()} />}{creators.data && !filteredCreators.length && <Empty title="No public creators match these filters." />}<div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{filteredCreators.map(creator => <Link to={`/talent/${creator.user_id}`} key={creator.user_id} className="terminal-card group flex min-h-72 flex-col p-5 transition-colors hover:border-foreground/40"><div className="flex items-start gap-4">{creator.profiles?.avatar_url ? <img src={creator.profiles.avatar_url} alt="" className="h-14 w-14 rounded-2xl object-cover" /> : <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-secondary text-xl">{creator.profiles?.display_name?.[0] ?? "C"}</div>}<div className="min-w-0"><h2 className="flex items-center gap-1.5 truncate text-lg font-medium">{creator.profiles?.display_name}{creator.verified_at && <BadgeCheck aria-label="Verified creator" className="h-4 w-4 shrink-0 text-chart" />}</h2><p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{creator.headline}</p></div></div><div className="mt-5 flex flex-wrap gap-2">{creator.skills.slice(0, 4).map(value => <span key={value} className="rounded-full border border-border px-2.5 py-1 text-xs">{value}</span>)}</div><p className="mt-4 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">{creator.profiles?.bio || "Explore this creator’s profile and selected work."}</p><div className="mt-5 flex items-end justify-between gap-3 border-t border-border pt-4 text-xs"><span className="text-muted-foreground">{AVAILABILITY.find(a => a.id === creator.availability)?.label}</span><span>{creator.rate || "Rate on request"}</span></div></Link>)}</div></section>}

        {tab === "jobs" && <section><div className="mb-5 flex items-center justify-between"><p className="text-sm text-muted-foreground">{filteredJobs.length} open role{filteredJobs.length === 1 ? "" : "s"}</p><Button variant="outline" onClick={() => session ? setPosting(true) : window.location.assign("/auth?next=/talent%3Ftab%3Dstudio")}>Post a job</Button></div>{jobs.isLoading && <p className="py-16 text-center text-sm text-muted-foreground">Loading jobs…</p>}{jobs.error && <Retry retry={() => jobs.refetch()} />}{jobs.data && !filteredJobs.length && <Empty title="No open jobs match these filters." />}<div className="grid gap-5">{filteredJobs.map(job => { const studioReviews = (reviews.data ?? []).filter(review => review.studio_id === job.owner_id); const rating = studioReviews.length ? studioReviews.reduce((sum, review) => sum + review.rating, 0) / studioReviews.length : null; const applied = ownApplications.data?.some(app => app.job_id === job.id); return <article key={job.id} className="terminal-card grid gap-5 p-5 md:p-6 lg:grid-cols-[minmax(0,1fr)_13rem]"><div><div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground"><span>{job.studio_name}</span><span>·</span><span>{job.role}</span>{rating !== null && <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5" />{rating.toFixed(1)} from {studioReviews.length} review{studioReviews.length === 1 ? "" : "s"}</span>}</div><h2 className="mt-3 text-2xl font-medium">{job.title}</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{job.description}</p><div className="mt-4 flex flex-wrap gap-2">{job.tools.map(value => <span key={value} className="rounded-full border border-border px-2.5 py-1 text-xs">{value}</span>)}</div></div><div className="flex flex-col justify-between gap-5 border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0"><div><p className="section-index">Compensation</p><p className="mt-2 text-lg font-medium">{budgetLabel(job.payment_method, Number(job.minimum_budget))}</p><p className="mt-2 text-xs text-muted-foreground">Posted {new Date(job.created_at).toLocaleDateString()}</p></div>{session?.user.id === job.owner_id ? <Button variant="outline" onClick={() => chooseTab("studio")}>Manage applicants</Button> : <Button disabled={applied} onClick={() => startApplication(job)} className="min-h-11 rounded-full">{applied ? "Application sent" : "Apply with portfolio"}</Button>}</div></article>; })}</div></section>}

        {tab === "profile" && <section className="py-8">{!ready ? <p className="text-sm text-muted-foreground">Loading account…</p> : !session ? <Empty title="Sign in to create your creator profile." action={<Button asChild className="rounded-full"><Link to="/auth?next=/talent%3Ftab%3Dprofile">Sign in</Link></Button>} /> : ownProfile.isLoading ? <p className="text-sm text-muted-foreground">Loading your profile…</p> : ownProfile.error ? <Retry retry={() => ownProfile.refetch()} /> : <><ProfileEditor profile={ownProfile.data?.talent ?? null} baseProfile={ownProfile.data?.base ?? null} /><MyApplications /></>}</section>}
        {tab === "studio" && <section className="py-8">{!ready ? <p className="text-sm text-muted-foreground">Loading account…</p> : !session ? <Empty title="Sign in to post jobs and manage applicants." action={<Button asChild className="rounded-full"><Link to="/auth?next=/talent%3Ftab%3Dstudio">Sign in</Link></Button>} /> : <StudioManager />}</section>}
      </main>
      <PublicFooter />
      <ApplicationDialog job={applyTo} profile={ownProfile.data?.talent ?? null} open={!!applyTo} onClose={() => setApplyTo(null)} />
      {session && <JobForm open={posting} onClose={() => setPosting(false)} />}
    </div>
  );
}

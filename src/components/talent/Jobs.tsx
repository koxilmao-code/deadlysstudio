import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { applicationSchema, contactHref, contactLabel, jobSchema, reviewSchema, TOOLS } from "@/lib/talent";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Empty, Field, Retry, selectClass, Tags, TalentDialog } from "./Fields";
import type { TalentApplication, TalentJob, TalentProfile } from "./types";

const blankJob = { studio_name: "", title: "", role: "Scripter", description: "", payment_method: "USD" as "USD" | "Robux" | "DevEx" | "Percentage", minimum_budget: "50", tools: [] as string[] };

export function JobForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { session } = useSession();
  const qc = useQueryClient();
  const [form, setForm] = useState(blankJob);
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = jobSchema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setBusy(true);
    const { error } = await supabase.from("talent_jobs").insert({ ...parsed.data, owner_id: session!.user.id, status: "open" });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Job published");
    setForm(blankJob); onClose();
    qc.invalidateQueries({ queryKey: ["talent-jobs"] });
    qc.invalidateQueries({ queryKey: ["my-talent-jobs", session!.user.id] });
  };
  return <TalentDialog open={open} onClose={onClose} title="Post a paid opportunity" description="Exact pay and expectations help creators make informed applications."><form onSubmit={submit} className="grid gap-4"><div className="grid gap-4 sm:grid-cols-2"><Field label="Studio name"><Input value={form.studio_name} onChange={e => setForm({ ...form, studio_name: e.target.value })} maxLength={100} required /></Field><Field label="Role"><select className={selectClass} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>{["Scripter", "Builder", "UI Designer", "3D / Blender Artist", "Sound Designer", "VFX Artist", "Animator", "Producer"].map(role => <option key={role}>{role}</option>)}</select></Field></div><Field label="Job title"><Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} maxLength={120} required /></Field><Field label="Scope, deliverables, and timeline"><Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} maxLength={5000} minLength={20} required /></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Payment method"><select className={selectClass} value={form.payment_method} onChange={e => setForm({ ...form, payment_method: e.target.value as typeof form.payment_method })}><option value="USD">USD / PayPal</option><option value="Robux">Robux</option><option value="DevEx">DevEx-equivalent USD</option><option value="Percentage">Revenue percentage</option></select></Field><Field label={form.payment_method === "Percentage" ? "Revenue share (%)" : `Minimum budget (${form.payment_method})`}><Input type="number" min={form.payment_method === "Robux" ? 100 : form.payment_method === "Percentage" ? 1 : 5} max={form.payment_method === "Percentage" ? 100 : 1000000} step="any" value={form.minimum_budget} onChange={e => setForm({ ...form, minimum_budget: e.target.value })} required /></Field></div><Tags label="Preferred tools" choices={TOOLS} value={form.tools} onChange={tools => setForm({ ...form, tools })} /><Button type="submit" disabled={busy} className="min-h-11 rounded-full">{busy ? "Publishing…" : "Publish job"}</Button></form></TalentDialog>;
}

export function ApplicationDialog({ job, profile, open, onClose }: { job: TalentJob | null; profile: TalentProfile | null; open: boolean; onClose: () => void }) {
  const { session } = useSession();
  const qc = useQueryClient();
  const [form, setForm] = useState({ message: "", rate: "" });
  const [busy, setBusy] = useState(false);
  if (!job) return null;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = applicationSchema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    if (!profile || !profile.profiles?.is_public) return toast.error("Publish your creator profile before applying");
    setBusy(true);
    const { error } = await supabase.from("talent_applications").insert({ job_id: job.id, applicant_id: session!.user.id, message: parsed.data.message, rate: parsed.data.rate, portfolio_url: profile.portfolio_url, status: "pending" });
    setBusy(false);
    if (error) return toast.error(error.message.includes("duplicate") ? "You already applied to this job" : error.message);
    toast.success("Application sent with a snapshot of your portfolio");
    setForm({ message: "", rate: "" }); onClose();
    qc.invalidateQueries({ queryKey: ["my-applications", session!.user.id] });
  };
  return <TalentDialog open={open} onClose={onClose} title={`Apply to ${job.title}`} description={`${job.studio_name} receives your pitch, rate, contact details, and a portfolio snapshot.`}><form onSubmit={submit} className="grid gap-4"><Field label="Your starting rate"><Input value={form.rate} onChange={e => setForm({ ...form, rate: e.target.value })} maxLength={100} placeholder={profile?.rate || "$100 total"} required /></Field><Field label="Pitch"><Textarea value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} minLength={20} maxLength={2000} placeholder="Relevant experience, your approach, and when you can deliver." required /></Field><p className="text-xs text-muted-foreground">The studio contacts you using your public creator profile. Outrun does not host private messages.</p><Button type="submit" disabled={busy} className="min-h-11 rounded-full">{busy ? "Sending…" : "Send application"}</Button></form></TalentDialog>;
}

export function StudioManager() {
  const { session } = useSession();
  const qc = useQueryClient();
  const uid = session!.user.id;
  const [posting, setPosting] = useState(false);
  const jobs = useQuery({ queryKey: ["my-talent-jobs", uid], queryFn: async () => { const { data, error } = await supabase.from("talent_jobs").select("*").eq("owner_id", uid).order("created_at", { ascending: false }); if (error) throw error; return data as TalentJob[]; } });
  const ids = jobs.data?.map(job => job.id) ?? [];
  const applications = useQuery({ queryKey: ["studio-applications", uid, ids], enabled: ids.length > 0, queryFn: async () => { const { data, error } = await supabase.from("talent_applications").select("*, talent_jobs(title,status,owner_id,studio_name)").in("job_id", ids).order("created_at", { ascending: false }); if (error) throw error; return data as unknown as TalentApplication[]; } });
  const update = async (id: string, status: TalentApplication["status"]) => { const { error } = await supabase.from("talent_applications").update({ status }).eq("id", id); if (error) return toast.error(error.message); toast.success(`Applicant ${status}`); applications.refetch(); };
  const closeJob = async (job: TalentJob) => { const { error } = await supabase.from("talent_jobs").update({ status: "closed" }).eq("id", job.id).eq("owner_id", uid); if (error) return toast.error(error.message); toast.success("Job closed; hired creators can now leave a review"); jobs.refetch(); qc.invalidateQueries({ queryKey: ["talent-jobs"] }); };
  return <section><div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5"><div><p className="section-index">Studio recruitment</p><h2 className="mt-2 text-2xl font-medium">Jobs and applicants</h2><p className="mt-2 text-sm text-muted-foreground">Shortlist, decline, or hire applicants. Close a job after completion to open studio reviews.</p></div><Button onClick={() => setPosting(true)} className="min-h-11 rounded-full">Post a job</Button></div>{jobs.isLoading && <p className="text-sm text-muted-foreground">Loading your jobs…</p>}{jobs.error && <Retry retry={() => jobs.refetch()} />}{jobs.data && !jobs.data.length && <Empty title="You have not posted a job yet." action={<Button variant="outline" onClick={() => setPosting(true)}>Post your first job</Button>} />}<div className="grid gap-5">{jobs.data?.map(job => { const apps = applications.data?.filter(app => app.job_id === job.id) ?? []; return <article key={job.id} className="terminal-card overflow-hidden"><div className="flex flex-wrap items-start justify-between gap-4 border-b border-border p-5"><div><p className="section-index">{job.studio_name} · {job.role}</p><h3 className="mt-2 text-xl font-medium">{job.title}</h3><p className="mt-2 text-sm text-muted-foreground">{job.minimum_budget.toLocaleString()} {job.payment_method}{job.payment_method === "Percentage" ? "% revenue share" : " minimum"} · {apps.length} applicant{apps.length === 1 ? "" : "s"}</p></div><div className="flex items-center gap-2"><span className="rounded-full border border-border px-3 py-1 text-xs capitalize">{job.status}</span>{job.status === "open" && <Button variant="outline" size="sm" onClick={() => closeJob(job)}>Close job</Button>}</div></div><div className="divide-y divide-border">{apps.map(app => { const snap = app.profile_snapshot ?? {}; const href = contactHref(snap.contact_method ?? null, snap.contact_value ?? null); return <div key={app.id} className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_auto]"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-medium">{snap.name || "Creator"}</p><span className="rounded-full bg-secondary px-2 py-0.5 text-xs capitalize">{app.status}</span></div><p className="mt-1 text-sm text-muted-foreground">{snap.headline} {app.rate && `· ${app.rate}`}</p><p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{app.message}</p><div className="mt-3 flex flex-wrap gap-2 text-xs">{snap.skills?.map(skill => <span key={skill} className="rounded-full border border-border px-2 py-1">{skill}</span>)}</div><div className="mt-3 flex flex-wrap gap-4 text-xs"><Link to={`/talent/${app.applicant_id}`} className="underline">View creator</Link>{href && <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="inline-flex items-center gap-1 underline">{contactLabel(snap.contact_method ?? null, snap.contact_value ?? null)}<ExternalLink className="h-3 w-3" /></a>}{app.portfolio_url && <a href={app.portfolio_url} target="_blank" rel="noreferrer" className="underline">External portfolio</a>}</div></div><div className="flex flex-wrap gap-2 lg:max-w-32">{(["pending", "shortlisted", "hired", "declined"] as const).filter(status => status !== app.status).map(status => <Button key={status} size="sm" variant={status === "hired" ? "default" : "outline"} disabled={job.status !== "open" || app.status === "hired"} onClick={() => update(app.id, status)} className="capitalize">{status}</Button>)}</div></div>; })}{!apps.length && <p className="p-5 text-sm text-muted-foreground">No applications yet.</p>}</div></article>; })}</div><JobForm open={posting} onClose={() => setPosting(false)} /></section>;
}

export function MyApplications() {
  const { session } = useSession();
  const uid = session!.user.id;
  const [reviewJob, setReviewJob] = useState<TalentApplication | null>(null);
  const query = useQuery({ queryKey: ["my-applications", uid], queryFn: async () => { const { data, error } = await supabase.from("talent_applications").select("*, talent_jobs(title,status,owner_id,studio_name)").eq("applicant_id", uid).order("created_at", { ascending: false }); if (error) throw error; return data as unknown as TalentApplication[]; } });
  const withdraw = async (id: string) => { const { error } = await supabase.from("talent_applications").delete().eq("id", id).eq("applicant_id", uid); if (error) return toast.error(error.message); toast.success("Application withdrawn"); query.refetch(); };
  return <section className="mt-10 border-t border-border pt-8"><h2 className="text-2xl font-medium">My applications</h2><p className="mt-2 text-sm text-muted-foreground">Track hiring decisions and review a studio after your hired job closes.</p>{query.isLoading && <p className="mt-5 text-sm text-muted-foreground">Loading applications…</p>}{query.error && <Retry retry={() => query.refetch()} />}{query.data && !query.data.length && <div className="mt-5"><Empty title="No applications yet." /></div>}<div className="mt-5 grid gap-3">{query.data?.map(app => <article key={app.id} className="terminal-card flex flex-wrap items-center justify-between gap-4 p-4"><div><p className="font-medium">{app.talent_jobs?.title}</p><p className="mt-1 text-sm text-muted-foreground">{app.talent_jobs?.studio_name} · <span className="capitalize">{app.status}</span> · job {app.talent_jobs?.status}</p></div><div className="flex gap-2">{app.status === "pending" && <Button variant="outline" size="sm" onClick={() => withdraw(app.id)}>Withdraw</Button>}{app.status === "hired" && app.talent_jobs?.status === "closed" && <Button size="sm" onClick={() => setReviewJob(app)}><Star /> Review studio</Button>}</div></article>)}</div><ReviewDialog application={reviewJob} onClose={() => setReviewJob(null)} onSaved={() => query.refetch()} /></section>;
}

function ReviewDialog({ application, onClose, onSaved }: { application: TalentApplication | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ rating: "5", communication: "5", pays_on_time: true, comment: "" });
  const [busy, setBusy] = useState(false);
  if (!application) return null;
  const submit = async (event: React.FormEvent) => { event.preventDefault(); const parsed = reviewSchema.safeParse(form); if (!parsed.success) return toast.error(parsed.error.issues[0].message); setBusy(true); const { error } = await supabase.rpc("submit_studio_review", { _job_id: application.job_id, _rating: parsed.data.rating, _pays_on_time: parsed.data.pays_on_time, _communication: parsed.data.communication, _comment: parsed.data.comment }); setBusy(false); if (error) return toast.error(error.message); toast.success("Studio review published"); setForm({ rating: "5", communication: "5", pays_on_time: true, comment: "" }); onClose(); onSaved(); };
  return <TalentDialog open onClose={onClose} title={`Review ${application.talent_jobs?.studio_name}`} description="Only hired creators can review a studio after the job closes."><form onSubmit={submit} className="grid gap-4"><div className="grid grid-cols-2 gap-4"><Field label="Overall rating"><select className={selectClass} value={form.rating} onChange={e => setForm({ ...form, rating: e.target.value })}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} / 5</option>)}</select></Field><Field label="Communication"><select className={selectClass} value={form.communication} onChange={e => setForm({ ...form, communication: e.target.value })}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} / 5</option>)}</select></Field></div><label className="flex min-h-11 items-center gap-3 rounded-xl border border-border p-3 text-sm"><Checkbox checked={form.pays_on_time} onCheckedChange={checked => setForm({ ...form, pays_on_time: checked === true })} />The studio paid on time</label><Field label="What should other creators know?"><Textarea value={form.comment} onChange={e => setForm({ ...form, comment: e.target.value })} minLength={10} maxLength={2000} required /></Field><Button type="submit" disabled={busy} className="min-h-11 rounded-full">{busy ? "Publishing…" : "Publish review"}</Button></form></TalentDialog>;
}

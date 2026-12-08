import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { MAX_MEDIA_BYTES, MEDIA_TYPES, mediaFileError, portfolioSchema } from "@/lib/talent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Empty, Field, Retry, selectClass, TalentDialog } from "./Fields";
import { PortfolioCard, type PortfolioItem } from "./Portfolio";

const initial = { kind: "roblox" as PortfolioItem["kind"], title: "", description: "", external_url: "" };

export function PortfolioEditor({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["my-portfolio", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("talent_portfolio_items").select("*").eq("user_id", userId).order("position").order("created_at", { ascending: false });
      if (error) throw error;
      return data as PortfolioItem[];
    },
  });

  const close = () => { if (!busy) { setOpen(false); setForm(initial); setFile(null); } };
  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = portfolioSchema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    if (file) {
      const problem = mediaFileError(form.kind, file);
      if (problem) return toast.error(problem);
    }
    if (!file && !parsed.data.external_url) return toast.error("Add a project link or upload a supported file");
    setBusy(true);
    let path: string | null = null;
    if (file) {
      const extension = file.name.split(".").pop()!.toLowerCase();
      path = `${userId}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from("talent-media").upload(path, file, { contentType: file.type || undefined, upsert: false });
      if (error) { setBusy(false); return toast.error(error.message); }
    }
    const nextPosition = Math.max(-1, ...(query.data ?? []).map(item => item.position ?? 0)) + 1;
    const { error } = await supabase.from("talent_portfolio_items").insert({
      user_id: userId, kind: parsed.data.kind, title: parsed.data.title,
      description: parsed.data.description || null, external_url: parsed.data.external_url || null,
      media_path: path, position: nextPosition,
    });
    if (error) {
      if (path) await supabase.storage.from("talent-media").remove([path]);
      setBusy(false);
      return toast.error(error.message);
    }
    setBusy(false);
    toast.success("Portfolio work added");
    close();
    qc.invalidateQueries({ queryKey: ["my-portfolio", userId] });
    qc.invalidateQueries({ queryKey: ["talent-portfolio", userId] });
  };

  const remove = async (item: PortfolioItem) => {
    if (!window.confirm(`Remove “${item.title}” from your portfolio?`)) return;
    if (item.media_path) {
      const { error } = await supabase.storage.from("talent-media").remove([item.media_path]);
      if (error) return toast.error(error.message);
    }
    const { error } = await supabase.from("talent_portfolio_items").delete().eq("id", item.id).eq("user_id", userId);
    if (error) return toast.error(error.message);
    toast.success("Portfolio work removed");
    qc.invalidateQueries({ queryKey: ["my-portfolio", userId] });
    qc.invalidateQueries({ queryKey: ["talent-portfolio", userId] });
  };

  const accepts = MEDIA_TYPES[form.kind]?.mime.join(",");
  return (
    <section className="min-w-0">
      <div className="mb-5 flex items-end justify-between gap-4 border-b border-border pb-5"><div><p className="section-index">Selected work</p><h2 className="mt-2 text-2xl font-medium">Your portfolio</h2><p className="mt-2 text-sm text-muted-foreground">Private files are shared through temporary viewing links. Uploads up to {MAX_MEDIA_BYTES / 1024 / 1024} MB.</p></div><Button onClick={() => setOpen(true)} className="min-h-11 shrink-0 rounded-full"><Plus /> Add work</Button></div>
      {query.isLoading && <p className="py-10 text-sm text-muted-foreground">Loading portfolio…</p>}
      {query.error && <Retry retry={() => query.refetch()} />}
      {query.data && !query.data.length && <Empty title="No portfolio work yet." action={<Button variant="outline" onClick={() => setOpen(true)}>Add your first project</Button>} />}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">{query.data?.map(item => <div key={item.id} className="relative min-w-0"><PortfolioCard item={item} /><Button variant="secondary" size="icon" className="absolute right-3 top-3 rounded-full" onClick={() => remove(item)} aria-label={`Remove ${item.title}`}><Trash2 /></Button></div>)}</div>
      <TalentDialog open={open} onClose={close} title="Add portfolio work" description="Use a public HTTPS project link or upload your own media.">
        <form onSubmit={add} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Work type"><select className={selectClass} value={form.kind} onChange={e => { setForm({ ...form, kind: e.target.value as PortfolioItem["kind"], external_url: "" }); setFile(null); }}><option value="roblox">Roblox experience</option><option value="image">Image</option><option value="video">Video</option><option value="audio">Audio</option><option value="model">Interactive 3D model (.glb)</option><option value="link">External project link</option></select></Field><Field label="Title"><Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} maxLength={120} required /></Field></div>
          <Field label="Description"><Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} maxLength={2000} placeholder="What you built, your role, and the result." /></Field>
          <Field label={form.kind === "roblox" ? "Roblox game link" : "Project or media URL (optional with upload)"}><Input type="url" value={form.external_url} onChange={e => setForm({ ...form, external_url: e.target.value })} maxLength={500} placeholder={form.kind === "roblox" ? "https://www.roblox.com/games/…" : "https://"} required={form.kind === "roblox" || form.kind === "link"} /></Field>
          {MEDIA_TYPES[form.kind] && <Field label={`Upload ${form.kind} (optional with URL)`}><Input type="file" accept={accepts} className="h-auto min-h-11 py-2" onChange={e => setFile(e.target.files?.[0] ?? null)} /><span className="text-xs font-normal text-muted-foreground">Supported: {MEDIA_TYPES[form.kind].extensions.join(", ")} · maximum 25 MB</span></Field>}
          <Button type="submit" disabled={busy} className="min-h-11 rounded-full">{busy ? "Uploading…" : "Add to portfolio"}</Button>
        </form>
      </TalentDialog>
    </section>
  );
}

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { AVAILABILITY, profileSchema, SKILLS, TOOLS } from "@/lib/talent";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, selectClass, Tags } from "./Fields";
import { PortfolioEditor } from "./PortfolioEditor";
import type { PublicProfile, TalentProfile } from "./types";

const blank = {
  headline: "", skills: [] as string[], tools: [] as string[], portfolio_url: "", rate: "",
  availability: "open" as "open" | "full_time" | "busy", contact_method: "discord" as "discord" | "x" | "email" | "website", contact_value: "", roblox_username: "",
};

export function ProfileEditor({ profile, baseProfile }: { profile: TalentProfile | null; baseProfile: PublicProfile | null }) {
  const { session } = useSession();
  const qc = useQueryClient();
  const uid = session!.user.id;
  const [form, setForm] = useState(blank);
  const [displayName, setDisplayName] = useState(baseProfile?.display_name ?? "");
  const [bio, setBio] = useState(baseProfile?.bio ?? "");
  const [isPublic, setIsPublic] = useState(baseProfile?.is_public ?? true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setForm({
      headline: profile.headline, skills: profile.skills, tools: profile.tools,
      portfolio_url: profile.portfolio_url ?? "", rate: profile.rate ?? "", availability: profile.availability,
      contact_method: profile.contact_method ?? "discord", contact_value: profile.contact_value ?? "",
      roblox_username: profile.roblox_username ?? "",
    });
  }, [profile]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = profileSchema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    if (displayName.trim().length < 2 || displayName.trim().length > 60) return toast.error("Display name must be 2–60 characters");
    setBusy(true);
    const { error: profileError } = await supabase.from("profiles").update({
      display_name: displayName.trim(), bio: bio.trim().slice(0, 1000) || null, is_public: isPublic,
    }).eq("id", uid);
    if (profileError) { setBusy(false); return toast.error(profileError.message); }
    const { error } = await supabase.from("talent_profiles").upsert({
      user_id: uid, ...parsed.data, portfolio_url: parsed.data.portfolio_url || null,
      rate: parsed.data.rate || null, roblox_username: parsed.data.roblox_username || null,
      available: parsed.data.availability !== "busy", updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(isPublic ? "Creator profile published" : "Creator profile saved privately");
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["talent"] }),
      qc.invalidateQueries({ queryKey: ["my-talent-profile", uid] }),
      qc.invalidateQueries({ queryKey: ["talent-profile", uid] }),
    ]);
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="terminal-card h-fit p-5 md:p-6">
        <p className="section-index">Creator identity</p>
        <h2 className="mt-2 text-2xl font-medium">{profile ? "Edit your profile" : "Create your profile"}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Show studios what you make and how to reach you. Outrun does not provide private chat.</p>
        <form onSubmit={save} className="mt-6 grid gap-5">
          <Field label="Display name"><Input value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={60} required /></Field>
          <Field label="Short bio"><Textarea value={bio} onChange={e => setBio(e.target.value)} maxLength={1000} placeholder="Your experience, specialties, and the work you want." /></Field>
          <Field label="Headline"><Input value={form.headline} onChange={e => setForm({ ...form, headline: e.target.value })} maxLength={120} placeholder="Gameplay scripter for live-service Roblox games" required /></Field>
          <Tags label="Skills" choices={SKILLS} value={form.skills} onChange={skills => setForm({ ...form, skills })} max={8} />
          <Tags label="Tools & frameworks" choices={TOOLS} value={form.tools} onChange={tools => setForm({ ...form, tools })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starting rate"><Input value={form.rate} onChange={e => setForm({ ...form, rate: e.target.value })} maxLength={100} placeholder="$50 per icon" /></Field>
            <Field label="Availability"><select className={selectClass} value={form.availability} onChange={e => setForm({ ...form, availability: e.target.value as typeof form.availability })}>{AVAILABILITY.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}</select></Field>
            <Field label="Contact method"><select className={selectClass} value={form.contact_method} onChange={e => setForm({ ...form, contact_method: e.target.value as typeof form.contact_method, contact_value: "" })}><option value="discord">Discord username</option><option value="x">X / Twitter</option><option value="email">Email</option><option value="website">Website</option></select></Field>
            <Field label="Contact details"><Input value={form.contact_value} onChange={e => setForm({ ...form, contact_value: e.target.value })} maxLength={500} placeholder={form.contact_method === "discord" ? "your.username" : form.contact_method === "email" ? "you@example.com" : "https://"} required /></Field>
          </div>
          {form.contact_method === "discord" && <p className="text-xs leading-relaxed text-muted-foreground">Your username is shown with an invitation to join the official Outrun Discord server. No messages are sent through Outrun.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="External portfolio (optional)"><Input type="url" value={form.portfolio_url} onChange={e => setForm({ ...form, portfolio_url: e.target.value })} maxLength={500} placeholder="https://" /></Field>
            <Field label="Roblox username (optional)"><Input value={form.roblox_username} onChange={e => setForm({ ...form, roblox_username: e.target.value })} maxLength={30} placeholder="Builderman" /></Field>
          </div>
          <label className="flex min-h-11 items-center gap-3 rounded-xl border border-border p-3 text-sm"><Checkbox checked={isPublic} onCheckedChange={value => setIsPublic(value === true)} />Make my creator profile and portfolio publicly discoverable</label>
          <Button type="submit" disabled={busy} className="min-h-11 rounded-full">{busy ? "Saving…" : "Save creator profile"}</Button>
        </form>
      </section>
      {profile ? <PortfolioEditor userId={uid} /> : <section className="terminal-card grid min-h-64 place-items-center p-8 text-center"><div><h2 className="text-xl font-medium">Build your portfolio next</h2><p className="mt-2 max-w-sm text-sm text-muted-foreground">Save your creator profile, then add Roblox experiences, images, video, audio, links, or interactive 3D models.</p></div></section>}
    </div>
  );
}

import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-2 text-sm"><span className="font-medium">{label}</span>{children}</label>;
}
export function Tags({ label, choices, value, onChange, max=12 }: { label: string; choices: readonly string[]; value: string[]; onChange: (v:string[])=>void; max?:number }) {
  return <fieldset><legend className="mb-3 text-sm font-medium">{label}</legend><div className="flex flex-wrap gap-3">{choices.map(c=><Label key={c} className="flex min-h-9 items-center gap-2 rounded-lg border border-border px-3"><Checkbox checked={value.includes(c)} disabled={!value.includes(c)&&value.length>=max} onCheckedChange={checked=>onChange(checked?[...value,c]:value.filter(v=>v!==c))}/>{c}</Label>)}</div></fieldset>;
}
export function TalentDialog({ open, onClose, title, description, children }: { open:boolean; onClose:()=>void; title:string; description?:string; children:ReactNode }) {
  return <Dialog open={open} onOpenChange={v=>{if(!v)onClose();}}><DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description??"Outrun Talent"}</DialogDescription></DialogHeader>{children}</DialogContent></Dialog>;
}
export function Empty({ title, action }: {title:string;action?:ReactNode}) { return <div className="border-y border-border py-14 text-center"><p className="text-muted-foreground">{title}</p>{action&&<div className="mt-5">{action}</div>}</div>; }
export function Retry({ retry }: {retry:()=>void}) { return <div role="alert" className="py-8 text-center"><p className="text-destructive">Could not load this section.</p><Button variant="outline" className="mt-4" onClick={retry}>Try again</Button></div>; }
export const selectClass = "h-11 min-w-0 rounded-lg border border-input bg-background px-3 text-sm text-foreground";
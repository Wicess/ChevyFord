"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Tag, Target, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Mode = { kind: "new" } | { kind: "edit"; id: string };

export function CampaignForm({
  mode,
  initial,
}: {
  mode: Mode;
  initial?: {
    name?: string;
    slug?: string;
    destination?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string | null;
    utmContent?: string | null;
    utmTerm?: string | null;
    archived?: boolean;
  };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [destination, setDestination] = useState(initial?.destination ?? "/");
  const [utmSource, setUtmSource] = useState(initial?.utmSource ?? "");
  const [utmMedium, setUtmMedium] = useState(initial?.utmMedium ?? "social");
  const [utmCampaign, setUtmCampaign] = useState(initial?.utmCampaign ?? "");
  const [utmContent, setUtmContent] = useState(initial?.utmContent ?? "");
  const [utmTerm, setUtmTerm] = useState(initial?.utmTerm ?? "");
  const [archived, setArchived] = useState(initial?.archived ?? false);
  const [showAdvanced, setShowAdvanced] = useState(
    !!(initial?.slug || initial?.utmCampaign || initial?.utmContent || initial?.utmTerm),
  );

  function save() {
    start(async () => {
      try {
        const url =
          mode.kind === "new"
            ? "/api/admin/campaigns"
            : `/api/admin/campaigns/${mode.id}`;
        const method = mode.kind === "new" ? "POST" : "PUT";
        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            slug: slug.trim() || undefined,
            destination: destination.trim(),
            utmSource: utmSource.trim(),
            utmMedium: utmMedium.trim(),
            utmCampaign: utmCampaign.trim() || null,
            utmContent: utmContent.trim() || null,
            utmTerm: utmTerm.trim() || null,
            archived,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error ?? "Save failed");
        toast.success("Saved");
        router.push("/admin/campaigns");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Save failed");
      }
    });
  }

  async function remove() {
    if (mode.kind !== "edit") return;
    if (!confirm("Delete this campaign? All clicks and order attribution links will be lost.")) return;
    try {
      const res = await fetch(`/api/admin/campaigns/${mode.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast.success("Deleted");
      router.push("/admin/campaigns");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Essentials */}
        <section className="rounded-2xl border bg-card p-4 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-full bg-brand-torch/10 text-brand-torch">
              <Target className="size-3.5" />
            </span>
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">Essentials</h2>
          </div>

          <div className="space-y-3">
            <Field
              label="Campaign name"
              required
              value={name}
              onChange={setName}
              placeholder="Hood sale — Instagram"
            />
            <Field
              label="Destination URL"
              required
              value={destination}
              onChange={setDestination}
              placeholder="/parts/hoods"
              hint="Relative paths resolve against the current host."
            />
            <label className="flex items-center gap-2 pt-1 text-xs font-medium">
              <input
                type="checkbox"
                checked={archived}
                onChange={(e) => setArchived(e.target.checked)}
                className="size-4 accent-brand-torch"
              />
              Archived (redirects bounce to home)
            </label>
          </div>
        </section>

        {/* UTM */}
        <section className="rounded-2xl border bg-card p-4 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-full bg-rose-500/10 text-rose-600">
              <Tag className="size-3.5" />
            </span>
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">UTM Tagging</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="utm_source"
              required
              value={utmSource}
              onChange={setUtmSource}
              placeholder="instagram"
            />
            <Field
              label="utm_medium"
              required
              value={utmMedium}
              onChange={setUtmMedium}
              placeholder="social"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ChevronDown
              className={`size-3.5 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
            />
            {showAdvanced ? "Hide" : "Show"} advanced options
          </button>

          {showAdvanced && (
            <div className="mt-3 space-y-3 rounded-lg bg-muted/30 p-3">
              <Field
                label="Slug"
                value={slug}
                onChange={setSlug}
                placeholder="auto-derived from name"
                hint="Used in /r/<slug>"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="utm_campaign"
                  value={utmCampaign}
                  onChange={setUtmCampaign}
                  placeholder="defaults to slug"
                />
                <Field
                  label="utm_content"
                  value={utmContent}
                  onChange={setUtmContent}
                  placeholder="story-1 / reel"
                />
              </div>
              <Field
                label="utm_term"
                value={utmTerm}
                onChange={setUtmTerm}
                placeholder="paid keyword (optional)"
              />
            </div>
          )}

          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            UTM params are appended to the destination URL on every visit and stamped onto resulting orders.
          </p>
        </section>
      </div>

      {/* Actions */}
      <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-6">
        <div className="flex items-center gap-2">
          <Button disabled={pending || !name.trim() || !destination.trim() || !utmSource.trim() || !utmMedium.trim()} onClick={save}>
            {pending ? "Saving…" : mode.kind === "new" ? "Create campaign" : "Save changes"}
          </Button>
          <Button variant="ghost" onClick={() => router.push("/admin/campaigns")} type="button">
            Cancel
          </Button>
        </div>
        {mode.kind === "edit" && (
          <Button variant="destructive" type="button" onClick={remove} size="sm">
            <Trash2 className="mr-1.5 size-3.5" /> Delete
          </Button>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  required,
  value,
  onChange,
  placeholder,
  hint,
}: {
  label: string;
  required?: boolean;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <div>
      <Label className="text-xs">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </Label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1.5 h-10"
      />
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

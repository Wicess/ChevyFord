import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readPartContent } from "@/lib/part-content";
import { PartMediaPanel } from "@/components/admin/part-media-panel";
import { contentEngineConfigured } from "@/lib/part-content/index";
import { updatePartAction, addFitmentAction, removeFitmentAction, regeneratePartContentAction, saveOwnerContentAction } from "../../actions";

export const dynamic = "force-dynamic";
// Content generation runs in after() on the save/regenerate request; give it room.
export const maxDuration = 300;

const CONDITIONS = ["NEW", "OEM", "REMANUFACTURED", "USED"];

function vehicleLabel(v: {
  year: number;
  make: string;
  model: string;
  generation: string | null;
  engine: string | null;
  trim: string | null;
}) {
  const gen = v.generation ? ` (${v.generation})` : "";
  const extra = [v.engine, v.trim].filter(Boolean).join(" · ");
  return `${v.year} ${v.make} ${v.model}${gen}${extra ? ` — ${extra}` : ""}`;
}

function Textarea({
  id,
  name,
  defaultValue,
  rows = 3,
  label,
}: {
  id: string;
  name: string;
  defaultValue?: string | null;
  rows?: number;
  label: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={defaultValue ?? ""}
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </div>
  );
}

export default async function EditPartPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ contentError?: string; contentSaved?: string; imageError?: string; created?: string; saved?: string; back?: string }> }) {
  await requirePath("/admin/parts");
  const { id } = await params;
  const sp = await searchParams;

  const [part, categories, vehicles] = await Promise.all([
    db.part.findUnique({
      where: { id },
      include: {
        fitments: { include: { vehicle: true }, orderBy: { vehicle: { year: "desc" } } },
        images: { orderBy: { position: "asc" } },
      },
    }),
    db.partCategory.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.vehicle.findMany({
      orderBy: [{ make: "asc" }, { model: "asc" }, { year: "desc" }],
    }),
  ]);
  if (!part) notFound();

  // Where Save / "← Catalog" return to: the exact list view the owner came
  // from (filters kept; ListScrollRestore restores the scroll). Only ever a
  // /admin/parts URL — never an open redirect.
  const backHref = sp.back?.startsWith("/admin/parts") && !sp.back.startsWith("/admin/parts/") ? sp.back : "/admin/parts";

  const content = readPartContent(part.content);
  const contentStatus = !content ? "none" : content.generatedBy === "template" ? "template" : content.generatedBy === "owner" ? "owner-edited" : "researched";

  const fittedVehicleIds = new Set(part.fitments.map((f) => f.vehicleId));
  const available = vehicles.filter((v) => !fittedVehicleIds.has(v.id));

  // Group available vehicles by "make model" for optgroups.
  const groups = new Map<string, typeof available>();
  for (const v of available) {
    const key = `${v.make} ${v.model}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(v);
  }

  return (
    <div className="max-w-6xl p-4 sm:p-6 lg:p-8">
      <PageHeader
        title={part.name}
        subtitle={`/parts/${part.slug}`}
        action={
          <Link href={backHref} className="text-sm text-primary hover:underline">
            ← Catalog
          </Link>
        }
      />

      {sp.created ? (
        <p className="mb-4 rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600">
          Draft created. Add photos, fitment and details below, then publish it from the Details section or the catalog list.
        </p>
      ) : null}
      {sp.saved ? (
        <p className="mb-4 rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600">Saved.</p>
      ) : null}

      {/* WHAM editor layout: details on the left, media in a sidebar (stacked on phones). */}
      <div className="grid gap-5 lg:grid-cols-3 lg:items-start">
      <div className="min-w-0 space-y-5 lg:col-span-2">

      {/* Researched content */}
      <section className="rounded-lg border bg-card p-4">
        <h2 className="mb-1 font-display text-base uppercase tracking-wide">Researched content</h2>
        <p className="mb-3 text-sm">
          Status: <strong>{contentStatus}</strong>
          {content ? ` · generated ${new Date(content.generatedAt).toLocaleString()} · ${content.sources.length} source${content.sources.length === 1 ? "" : "s"} · ${content.faqs.length} FAQs` : ""}
          {!contentEngineConfigured() ? <span className="text-muted-foreground"> · research is off (no ANTHROPIC_API_KEY); template content only</span> : null}
        </p>
        {sp.contentSaved ? <p className="mb-2 text-sm text-green-600">Owner content saved.</p> : null}
        {sp.contentError ? <p className="mb-2 text-sm text-destructive">Not saved: {sp.contentError}</p> : null}
        {content ? <p className="mb-3 rounded-md bg-muted p-3 text-sm">{content.summary}</p> : <p className="mb-3 text-sm text-muted-foreground">No content yet. Saving the part generates it in the background.</p>}
        <form action={regeneratePartContentAction} className="mb-4 flex flex-wrap items-center gap-3">
          <input type="hidden" name="id" value={part.id} />
          <Button type="submit" variant="outline">Regenerate content</Button>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" name="replaceOwner" className="h-4 w-4" /> Also replace owner-edited / agent-written content
          </label>
          <span className="text-xs text-muted-foreground">Runs in the background; reload in a minute.</span>
        </form>
        {content ? (
          <details>
            <summary className="cursor-pointer text-sm text-primary">Owner edit (summary and FAQs)</summary>
            <form action={saveOwnerContentAction} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={part.id} />
              <Textarea id="oc-summary" name="summary" label="Summary" defaultValue={content.summary} rows={3} />
              {Array.from({ length: Math.min(10, content.faqs.length + 1) }, (_, i) => (
                <div key={i} className="space-y-1.5 rounded-md border p-2">
                  <Input name={`faqQ${i}`} defaultValue={content.faqs[i]?.question ?? ""} placeholder="Question" aria-label={`FAQ ${i + 1} question`} />
                  <textarea name={`faqA${i}`} rows={2} defaultValue={content.faqs[i]?.answer ?? ""} placeholder="Answer" aria-label={`FAQ ${i + 1} answer`} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                </div>
              ))}
              <p className="text-xs text-muted-foreground">Saving marks the content as owner-written; automatic runs will not overwrite it. Claims are still checked.</p>
              <Button type="submit">Save owner content</Button>
            </form>
          </details>
        ) : null}
      </section>

      <form action={updatePartAction} className="space-y-5">
        <input type="hidden" name="id" value={part.id} />
        <input type="hidden" name="slug" value={part.slug} />
        <input type="hidden" name="back" value={backHref} />

        {/* Core */}
        <fieldset className="space-y-3 rounded-lg border bg-card p-4">
          <legend className="px-1 font-display text-base uppercase tracking-wide">Details</legend>
          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" defaultValue={part.name} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="brand">Brand</Label>
              <Input id="brand" name="brand" defaultValue={part.brand ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="condition">Condition</Label>
              <select
                id="condition"
                name="condition"
                defaultValue={part.condition}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>{c.toLowerCase()}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sku">SKU</Label>
              <Input id="sku" name="sku" defaultValue={part.sku ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mpn">MPN</Label>
              <Input id="mpn" name="mpn" defaultValue={part.mpn ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="oemPartNumber">OEM part #</Label>
              <Input id="oemPartNumber" name="oemPartNumber" defaultValue={part.oemPartNumber ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="categoryId">Category</Label>
              <select
                id="categoryId"
                name="categoryId"
                defaultValue={part.categoryId ?? ""}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">— none —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>

        {/* Pricing + stock */}
        <fieldset className="space-y-3 rounded-lg border bg-card p-4">
          <legend className="px-1 font-display text-base uppercase tracking-wide">Pricing &amp; stock</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="priceDollars">Price ($)</Label>
              <Input id="priceDollars" name="priceDollars" type="number" min="0" step="0.01" defaultValue={part.priceCents / 100} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="compareAtDollars">Compare-at ($)</Label>
              <Input id="compareAtDollars" name="compareAtDollars" type="number" min="0" step="0.01" defaultValue={part.compareAtCents ? part.compareAtCents / 100 : ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stock">Stock</Label>
              <Input id="stock" name="stock" type="number" min="0" step="1" defaultValue={part.stock} />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 pt-1 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="active" defaultChecked={part.active} className="h-4 w-4 accent-[hsl(var(--accent))]" /> Active
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="featured" defaultChecked={part.featured} className="h-4 w-4 accent-[hsl(var(--accent))]" /> Featured
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="oversized" defaultChecked={part.oversized} className="h-4 w-4 accent-[hsl(var(--accent))]" /> Oversized / freight
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="offRoadOnly" defaultChecked={part.offRoadOnly} className="h-4 w-4 accent-[hsl(var(--accent))]" /> Off-road only
            </label>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="carbEo">CARB EO number (CA street use)</Label>
            <Input id="carbEo" name="carbEo" defaultValue={part.carbEo ?? ""} placeholder="e.g. D-123-45" />
          </div>
        </fieldset>

        {/* Content */}
        <fieldset className="space-y-3 rounded-lg border bg-card p-4">
          <legend className="px-1 font-display text-base uppercase tracking-wide">Content &amp; SEO</legend>
          <Textarea id="shortDescription" name="shortDescription" label="Short description" defaultValue={part.shortDescription} rows={2} />
          <Textarea id="description" name="description" label="Description" defaultValue={part.description} rows={6} />
          <Textarea id="installNotes" name="installNotes" label="Install / fitment notes" defaultValue={part.installNotes} rows={3} />
          <div className="space-y-1.5">
            <Label htmlFor="warranty">Warranty</Label>
            <Input id="warranty" name="warranty" defaultValue={part.warranty ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="metaTitle">Meta title</Label>
            <Input id="metaTitle" name="metaTitle" defaultValue={part.metaTitle ?? ""} />
          </div>
          <Textarea id="metaDescription" name="metaDescription" label="Meta description" defaultValue={part.metaDescription} rows={2} />
        </fieldset>

        <div className="flex justify-end">
          <Button type="submit" size="lg" className="w-full sm:w-auto">Save part</Button>
        </div>
      </form>

      {/* Fitment editor */}
      <section className="rounded-lg border bg-card p-4">
        <h2 className="mb-1 font-display text-base uppercase tracking-wide">
          Fitment ({part.fitments.length})
        </h2>
        <p className="mb-4 text-xs text-muted-foreground">
          The vehicles this part fits. Generation hubs become indexable at 3+ fitting parts.
        </p>

        {part.fitments.length > 0 ? (
          <ul className="mb-4 divide-y rounded-md border">
            {part.fitments.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>
                  {vehicleLabel(f.vehicle)}
                  {f.notes ? <span className="text-muted-foreground"> — {f.notes}</span> : null}
                </span>
                <form action={removeFitmentAction}>
                  <input type="hidden" name="id" value={f.id} />
                  <input type="hidden" name="partId" value={part.id} />
                  <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                    Remove
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-4 text-sm text-muted-foreground">No fitments yet.</p>
        )}

        <form action={addFitmentAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="partId" value={part.id} />
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <Label htmlFor="vehicleId">Add vehicle</Label>
            <select
              id="vehicleId"
              name="vehicleId"
              required
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">— select a vehicle —</option>
              {[...groups.entries()].map(([group, vs]) => (
                <optgroup key={group} label={group}>
                  {vs.map((v) => (
                    <option key={v.id} value={v.id}>{vehicleLabel(v)}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="min-w-[140px] space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Input id="notes" name="notes" placeholder="Front, Z51…" />
          </div>
          <Button type="submit" variant="outline">Add fitment</Button>
        </form>
      </section>
      </div>

      <div className="order-first lg:sticky lg:top-4 lg:order-none">
        <PartMediaPanel
          partId={part.id}
          slug={part.slug}
          images={part.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt }))}
          videoUrl={part.videoUrl}
        />
      </div>
      </div>
    </div>
  );
}

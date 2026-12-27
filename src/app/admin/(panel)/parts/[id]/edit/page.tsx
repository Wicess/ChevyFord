import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updatePartAction, addFitmentAction, removeFitmentAction } from "../../actions";

export const dynamic = "force-dynamic";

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

export default async function EditPartPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePath("/admin/parts");
  const { id } = await params;

  const [part, categories, vehicles] = await Promise.all([
    db.part.findUnique({
      where: { id },
      include: {
        fitments: { include: { vehicle: true }, orderBy: { vehicle: { year: "desc" } } },
      },
    }),
    db.partCategory.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.vehicle.findMany({
      orderBy: [{ make: "asc" }, { model: "asc" }, { year: "desc" }],
    }),
  ]);
  if (!part) notFound();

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
    <div className="max-w-3xl">
      <PageHeader
        title={part.name}
        subtitle={`/parts/${part.slug}`}
        action={
          <Link href="/admin/parts" className="text-sm text-accent hover:underline">
            ← Catalog
          </Link>
        }
      />

      <form action={updatePartAction} className="space-y-5">
        <input type="hidden" name="id" value={part.id} />
        <input type="hidden" name="slug" value={part.slug} />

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
          <Button type="submit">Save part</Button>
        </div>
      </form>

      {/* Fitment editor */}
      <section className="mt-8 rounded-lg border bg-card p-4">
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
  );
}

import Link from "next/link";
import { Car, PackageCheck, MapPin, ShieldCheck, RotateCcw, AlertTriangle, Truck } from "lucide-react";
import type { Part, PartCategory, PartImage, Fitment, Vehicle } from "@prisma/client";
import { formatPrice } from "@/lib/utils";
import { TRADEMARK_DISCLAIMER } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { PartGallery } from "./part-gallery";
import { AddToCart } from "./add-to-cart";
import { PartCard } from "./part-card";
import type { PartCard as PartCardData } from "@/lib/catalog";
import { JsonLd } from "@/components/seo/json-ld";
import { graph, productSchema, breadcrumbSchema, type BreadcrumbItem } from "@/lib/schema";
import { ProductReviews } from "@/components/reviews/product-reviews";
import type { ReviewSummary } from "@/lib/reviews";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/layout/page-header";

type FullPart = Part & {
  category: PartCategory | null;
  images: PartImage[];
  fitments: (Fitment & { vehicle: Vehicle })[];
};

const CONDITION_LABEL: Record<string, string> = {
  NEW: "New",
  OEM: "OEM",
  REMANUFACTURED: "Remanufactured",
  USED: "Used",
};

export function ProductDetail({
  part,
  related,
  reviews,
}: {
  part: FullPart;
  related: PartCardData[];
  reviews: ReviewSummary;
}) {
  const inStock = part.stock > 0;
  const onSale = part.compareAtCents != null && part.compareAtCents > part.priceCents;
  const specs = (part.specs ?? null) as Record<string, string> | null;
  const primaryModel = part.fitments[0]?.vehicle;

  const crumbs: BreadcrumbItem[] = [
    { name: "Home", path: "/" },
    { name: "Parts", path: "/parts" },
    ...(part.category ? [{ name: part.category.name, path: `/parts/${part.category.slug}` }] : []),
    { name: part.name, path: `/parts/${part.slug}` },
  ];

  return (
    <div className="container py-6 md:py-10">
      <JsonLd
        data={graph(
          productSchema(part, { average: reviews.average, count: reviews.count }),
          breadcrumbSchema(crumbs),
        )}
      />
      {/* Breadcrumb */}
      <nav className="mb-5 text-xs text-muted-foreground" aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/" className="hover:text-foreground">Home</Link></li>
          <li>/</li>
          <li><Link href="/parts" className="hover:text-foreground">Parts</Link></li>
          {part.category && (
            <>
              <li>/</li>
              <li>
                <Link href={`/parts/${part.category.slug}`} className="hover:text-foreground">
                  {part.category.name}
                </Link>
              </li>
            </>
          )}
        </ol>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:gap-12">
        {/* Cap the gallery width (a full half-column renders ~700px on wide
            screens) and let it stick while the details scroll. */}
        <div className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-none lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-[2rem] bg-foreground/[0.03] p-1.5 ring-1 ring-foreground/10 shadow-soft-lg">
            <div className="rounded-[calc(2rem-0.375rem)] bg-card p-3">
              <PartGallery images={part.images} name={part.name} />
            </div>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={part.condition === "NEW" ? "torch" : "default"}>
              {CONDITION_LABEL[part.condition] ?? part.condition}
            </Badge>
            {part.category && (
              <Link href={`/parts/${part.category.slug}`}>
                <Badge variant="outline">{part.category.name}</Badge>
              </Link>
            )}
            {part.offRoadOnly && (
              <Badge variant="muted" className="gap-1">
                <AlertTriangle className="h-3 w-3" /> Off-road use only
              </Badge>
            )}
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold uppercase leading-[1.05] tracking-tight md:text-[2rem] [text-wrap:balance]">
            {part.name}
          </h1>

          {primaryModel && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <Car className="h-4 w-4 text-primary" />
              Fits {primaryModel.make} {primaryModel.model}
              {part.fitments.length > 1 && " and more — see fitment below"}
            </p>
          )}

          {part.shortDescription && (
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {part.shortDescription}
            </p>
          )}

          {/* Buy box — nested-bezel card grouping price + stock + add-to-cart */}
          <div className="mt-6 rounded-3xl bg-foreground/[0.035] p-1.5 ring-1 ring-foreground/10 shadow-soft">
            <div className="rounded-[calc(1.75rem-0.375rem)] bg-card p-5 shadow-[inset_0_1px_1px_hsl(0_0%_100%/0.6)]">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className={`font-display text-4xl font-bold tabular-nums ${onSale ? "text-primary" : ""}`}>
                  {formatPrice(part.priceCents)}
                </span>
                {onSale && (
                  <>
                    <span className="text-base text-muted-foreground line-through tabular-nums">
                      {formatPrice(part.compareAtCents!)}
                    </span>
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                      Save {Math.round(((part.compareAtCents! - part.priceCents) / part.compareAtCents!) * 100)}%
                    </span>
                  </>
                )}
              </div>

              <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm">
                <span className={`h-2 w-2 rounded-full ${inStock ? "bg-emerald-500" : "bg-muted-foreground"}`} />
                {inStock ? (
                  <span className="font-medium text-emerald-600">In stock — ready to ship</span>
                ) : (
                  <span className="font-medium text-muted-foreground">Currently unavailable</span>
                )}
              </p>

              <div className="mt-5">
                <AddToCart
                  inStock={inStock}
                  item={{
                    slug: part.slug,
                    name: part.name,
                    priceCents: part.priceCents,
                    image: part.images[0]?.url ?? null,
                    maxStock: part.stock,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Trust row — only claim "verified fitment" when fitment data exists;
              otherwise show a neutral signal so we never overstate. */}
          <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-border bg-card p-4 text-sm shadow-soft">
            {part.fitments.length > 0 ? (
              <Trust icon={PackageCheck} text="Verified fitment" />
            ) : (
              <Trust icon={Truck} text="Fast US dispatch" />
            )}
            <Trust icon={MapPin} text="Ships to all 50 states" />
            <Trust icon={ShieldCheck} text="Inspected & guaranteed" />
            <Trust icon={RotateCcw} text="Hassle-free returns" />
          </div>

          {/* Part meta */}
          {(part.brand || part.oemPartNumber || part.mpn || part.sku) && (
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              {part.brand && <MetaRow label="Brand" value={part.brand} />}
              {part.oemPartNumber && <MetaRow label="OEM part #" value={part.oemPartNumber} mono />}
              {part.mpn && <MetaRow label="MPN" value={part.mpn} mono />}
              {part.sku && <MetaRow label="SKU" value={part.sku} mono />}
            </dl>
          )}
        </div>
      </div>

      {/* Description */}
      {part.description && (
        <section className="mt-12 max-w-3xl">
          <SectionHeading>Description</SectionHeading>
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-foreground/90">
            {part.description}
          </p>
        </section>
      )}

      {/* Specs */}
      {specs && Object.keys(specs).length > 0 && (
        <section className="mt-10 max-w-3xl">
          <SectionHeading>Specifications</SectionHeading>
          <dl className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border">
            {Object.entries(specs).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[40%_1fr] gap-4 px-4 py-3 text-sm odd:bg-muted/30">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-medium">{String(v)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Visible fitment table (helps buyers + AI more than markup alone) */}
      {part.fitments.length > 0 && <FitmentTable fitments={part.fitments} />}

      {/* Non-affiliation disclaimer */}
      <p className="mt-10 max-w-3xl text-xs leading-relaxed text-muted-foreground">
        {TRADEMARK_DISCLAIMER}
      </p>

      {/* Reviews (owner-approved only) */}
      <ProductReviews partSlug={part.slug} summary={reviews} />

      {/* Related */}
      {related.length > 0 && (
        <section className="mt-14">
          <SectionHeading className="mb-5">Related parts</SectionHeading>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
            {related.map((p, i) => (
              <Reveal key={p.id} variant="zoom" delay={(i % 4) * 60}>
                <PartCard part={p} />
              </Reveal>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Trust({ icon: Icon, text }: { icon: React.ComponentType<{ className?: string }>; text: string }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-4 w-4 shrink-0 text-primary" />
      <span>{text}</span>
    </div>
  );
}

function MetaRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={mono ? "font-mono text-xs" : ""}>{value}</dd>
    </>
  );
}

function FitmentTable({ fitments }: { fitments: (Fitment & { vehicle: Vehicle })[] }) {
  // Group by make+model, collect years + generation + notes.
  const groups = new Map<
    string,
    { make: string; model: string; years: number[]; generations: Set<string>; notes: Set<string> }
  >();
  for (const f of fitments) {
    const key = `${f.vehicle.make}|${f.vehicle.model}`;
    const g = groups.get(key) ?? {
      make: f.vehicle.make,
      model: f.vehicle.model,
      years: [],
      generations: new Set<string>(),
      notes: new Set<string>(),
    };
    g.years.push(f.vehicle.year);
    if (f.vehicle.generation) g.generations.add(f.vehicle.generation);
    if (f.notes) g.notes.add(f.notes);
    groups.set(key, g);
  }
  const rows = [...groups.values()].map((g) => {
    const lo = Math.min(...g.years);
    const hi = Math.max(...g.years);
    return {
      vehicle: `${g.make} ${g.model}`,
      years: lo === hi ? `${lo}` : `${lo}–${hi}`,
      generation: [...g.generations].join(", ") || "—",
      notes: [...g.notes].join(", ") || "—",
    };
  });

  return (
    <section className="mt-10 max-w-3xl">
      <SectionHeading>Vehicle fitment</SectionHeading>
      <p className="mt-2 text-sm text-muted-foreground">
        This part is confirmed to fit the following vehicles.
      </p>
      <div className="mt-4 overflow-x-auto rounded-xl border border-border shadow-soft">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/60 text-left">
              <th className="px-4 py-3 font-display text-xs font-semibold uppercase tracking-[0.1em]">Vehicle</th>
              <th className="px-4 py-3 font-display text-xs font-semibold uppercase tracking-[0.1em]">Years</th>
              <th className="px-4 py-3 font-display text-xs font-semibold uppercase tracking-[0.1em]">Generation</th>
              <th className="px-4 py-3 font-display text-xs font-semibold uppercase tracking-[0.1em]">Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-border last:border-0 odd:bg-muted/20">
                <td className="px-4 py-3 font-medium">{r.vehicle}</td>
                <td className="px-4 py-3 font-mono text-xs tabular-nums text-primary">{r.years}</td>
                <td className="px-4 py-3">{r.generation}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

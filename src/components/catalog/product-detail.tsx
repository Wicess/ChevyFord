import Link from "next/link";
import { Car, MapPin, ShieldCheck, RotateCcw, AlertTriangle, Truck, Mail, ArrowUpRight } from "lucide-react";
import type { Part, PartCategory, PartImage, Fitment, Vehicle } from "@prisma/client";
import type { BlogCard } from "@/lib/blog";
import { BlogHero } from "@/components/blog/blog-hero";
import { formatPrice } from "@/lib/utils";
import { TRADEMARK_DISCLAIMER } from "@/lib/constants";
import { PartGallery } from "./part-gallery";
import { AddToCart } from "./add-to-cart";
import { PartCard } from "./part-card";
import type { PartCard as PartCardData } from "@/lib/catalog";
import { JsonLd } from "@/components/seo/json-ld";
import { partJsonLd } from "@/lib/schema";
import { ProductReviews } from "@/components/reviews/product-reviews";
import type { ReviewSummary } from "@/lib/reviews";
import { Reveal } from "@/components/motion/reveal";
import { PartContentSections } from "@/components/catalog/part-content-sections";
import { PartInternalLinks } from "@/components/catalog/part-internal-links";
import { readPartContent } from "@/lib/part-content";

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
  guides = [],
}: {
  part: FullPart;
  related: PartCardData[];
  reviews: ReviewSummary;
  guides?: BlogCard[];
}) {
  const inStock = part.stock > 0;
  const onSale = part.compareAtCents != null && part.compareAtCents > part.priceCents;
  const specs = (part.specs ?? null) as Record<string, string> | null;
  const primaryModel = part.fitments[0]?.vehicle;
  const content = readPartContent(part.content);
  const paragraphs = (part.description ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const specEntries = specs ? Object.entries(specs) : [];

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-5 md:px-8 md:py-8">
      <JsonLd
        data={partJsonLd(part, content, reviews)}
      />
      {/* Breadcrumb */}
      <nav className="mb-4 text-xs text-muted-foreground" aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/" className="hover:text-foreground">Home</Link></li>
          <li aria-hidden>/</li>
          <li><Link href="/parts" className="hover:text-foreground">Parts</Link></li>
          {part.category && (
            <>
              <li aria-hidden>/</li>
              <li>
                <Link href={`/parts/${part.category.slug}`} className="hover:text-foreground">
                  {part.category.name}
                </Link>
              </li>
            </>
          )}
        </ol>
      </nav>

      {/* Hero: gallery + buy box */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-lg lg:mx-0 lg:max-w-none lg:sticky lg:top-24 lg:self-start">
          <PartGallery images={part.images} name={part.name} videoUrl={part.videoUrl} />
        </div>

        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            <span>Condition: <span className="text-foreground">{CONDITION_LABEL[part.condition] ?? part.condition}</span></span>
            {part.category && (
              <>
                <span aria-hidden>·</span>
                <span>
                  Category:{" "}
                  <Link href={`/parts/${part.category.slug}`} className="text-foreground underline-offset-4 hover:underline">
                    {part.category.name}
                  </Link>
                </span>
              </>
            )}
            {part.offRoadOnly && (
              <>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1 border border-border px-1.5 py-0.5 text-foreground">
                  <AlertTriangle className="h-3 w-3" /> Off-road use only
                </span>
              </>
            )}
          </p>

          <h1 className="mt-2.5 font-display text-2xl font-bold uppercase leading-[1.08] tracking-tight md:text-[2rem] [text-wrap:balance] [overflow-wrap:anywhere]">
            {part.name}
          </h1>

          {primaryModel && (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
              <Car className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Fits {primaryModel.make} {primaryModel.model}
                {part.fitments.length > 1 && " and more — see fitment below"}
              </span>
            </p>
          )}

          {part.shortDescription && (
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground max-md:text-justify">{part.shortDescription}</p>
          )}

          {/* Buy box: hairline-ruled, no nested cards */}
          <div className="mt-5 border-y border-border py-5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className={`font-display text-4xl font-bold tabular-nums ${onSale ? "text-primary" : ""}`}>
                {formatPrice(part.priceCents)}
              </span>
              {onSale && (
                <>
                  <span className="text-base text-muted-foreground line-through tabular-nums">
                    {formatPrice(part.compareAtCents!)}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                    Save {Math.round(((part.compareAtCents! - part.priceCents) / part.compareAtCents!) * 100)}%
                  </span>
                </>
              )}
            </div>

            <p className="mt-1.5 flex items-center gap-2 text-sm">
              <span className={`h-1.5 w-1.5 rounded-full ${inStock ? "bg-emerald-600" : "bg-muted-foreground"}`} />
              {inStock ? (
                <span className="font-medium text-foreground/80">In stock — ready to ship</span>
              ) : (
                <span className="font-medium text-muted-foreground">Currently unavailable</span>
              )}
            </p>

            <div className="mt-4">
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

            {/* Trust: one slim inline row. Only claim verified fitment when data exists. */}
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
              <Trust icon={part.fitments.length > 0 ? ShieldCheck : Truck} text={part.fitments.length > 0 ? "Verified fitment" : "Fast US dispatch"} />
              <Trust icon={MapPin} text="Ships to all 50 states" />
              <Trust icon={RotateCcw} text="Returns accepted" />
            </ul>
          </div>

          {/* Part meta */}
          {(part.brand || part.oemPartNumber || part.mpn || part.sku) && (
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
              {part.brand && <MetaRow label="Brand" value={part.brand} />}
              {part.oemPartNumber && <MetaRow label="OEM part #" value={part.oemPartNumber} mono />}
              {part.mpn && <MetaRow label="MPN" value={part.mpn} mono />}
              {part.sku && <MetaRow label="SKU" value={part.sku} mono />}
            </dl>
          )}
        </div>
      </div>

      {/* Details: main column + sticky sidebar */}
      <div className="mt-10 grid gap-10 border-t border-border pt-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-14 lg:pt-10">
        <div className="min-w-0 space-y-10">
          {paragraphs.length > 0 && !content && (
            <section>
              <H2>Description</H2>
              <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-foreground/90">
                {paragraphs.map((t, i) => (
                  <p key={i} className="whitespace-pre-line max-md:text-justify">{t}</p>
                ))}
              </div>
            </section>
          )}

          <PartContentSections partName={part.name} content={content} />

          {paragraphs.length > 0 && content && (
            <details className="group border-y border-border py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                Seller&apos;s listing
                <span className="text-base leading-none group-open:hidden" aria-hidden>+</span>
                <span className="hidden text-base leading-none group-open:inline" aria-hidden>−</span>
              </summary>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
                {paragraphs.map((t, i) => (
                  <p key={i} className="whitespace-pre-line max-md:text-justify">{t}</p>
                ))}
              </div>
            </details>
          )}

          {part.fitments.length > 0 && <FitmentTable fitments={part.fitments} />}

          <PartInternalLinks partId={part.id} partSlug={part.slug} />

          <div>
            <p className="text-xs leading-relaxed text-muted-foreground">{TRADEMARK_DISCLAIMER}</p>
            <ProductReviews partSlug={part.slug} summary={reviews} />
          </div>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="divide-y divide-border border-y border-border text-sm">
            {specEntries.length > 0 && (
              <div className="py-5">
                <H3>Key facts</H3>
                <dl className="mt-3 space-y-2">
                  {specEntries.map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[40%_1fr] gap-3">
                      <dt className="text-muted-foreground">{k}</dt>
                      <dd className="font-medium [overflow-wrap:anywhere]">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <div className="py-5">
              <H3>Shipping &amp; returns</H3>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                Flat-rate shipping to all 50 states. Inspect your part on arrival; see our policies for return and warranty terms.
              </p>
              <p className="mt-2 flex gap-4 text-xs font-medium">
                <Link href="/policies/shipping" className="underline underline-offset-4 hover:text-primary">Shipping</Link>
                <Link href="/policies/returns" className="underline underline-offset-4 hover:text-primary">Returns &amp; warranty</Link>
              </p>
            </div>
            <div className="py-5">
              <H3>Need help?</H3>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                Not sure this fits your vehicle? Ask before you order.
              </p>
              <Link href="/contact" className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium underline underline-offset-4 hover:text-primary">
                <Mail className="h-3.5 w-3.5" /> Contact us
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* Related */}
      {related.length > 0 && (
        <section className="mt-12 border-t border-border pt-8">
          <H2 className="mb-5">Related parts</H2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {related.map((p, i) => (
              <Reveal key={p.id} variant="zoom" delay={(i % 4) * 60}>
                <PartCard part={p} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Guides & how-tos — product→blog cross-reference */}
      {guides.length > 0 && (
        <section className="mt-12 border-t border-border pt-8">
          <H2 className="mb-5">Guides &amp; how-tos</H2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {guides.map((g, i) => (
              <Reveal key={g.slug} variant="zoom" delay={(i % 3) * 60}>
                <Link
                  href={`/blog/${g.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/40"
                >
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <BlogHero
                      src={g.heroImageUrl}
                      alt={g.heroImageAlt ?? g.title}
                      tag={g.tags[0]}
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="text-balance font-display text-base font-semibold leading-snug tracking-[-0.01em] transition-colors group-hover:text-primary">
                      {g.title}
                    </h3>
                    {g.excerpt && (
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                        {g.excerpt}
                      </p>
                    )}
                    <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground transition-colors group-hover:text-primary">
                      Read the guide
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function H2({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 className={`flex items-center gap-2.5 font-display text-lg font-semibold uppercase tracking-[0.06em] ${className}`}>
      <span className="h-2 w-2 bg-primary" aria-hidden />
      {children}
    </h2>
  );
}

function H3({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground">{children}</h2>;
}

function Trust({ icon: Icon, text }: { icon: React.ComponentType<{ className?: string }>; text: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{text}</span>
    </li>
  );
}

function MetaRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={mono ? "font-mono text-xs leading-5" : ""}>{value}</dd>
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
    <section>
      <H2>Vehicle fitment</H2>
      <p className="mt-2 text-sm text-muted-foreground">
        This part is confirmed to fit the following vehicles.
      </p>
      <div className="mt-4 overflow-x-auto border-y border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Vehicle</th>
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Years</th>
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Generation</th>
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-border last:border-0">
                <td className="px-3 py-2.5 font-medium">{r.vehicle}</td>
                <td className="px-3 py-2.5 font-mono text-xs tabular-nums">{r.years}</td>
                <td className="px-3 py-2.5">{r.generation}</td>
                <td className="px-3 py-2.5 text-muted-foreground">{r.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

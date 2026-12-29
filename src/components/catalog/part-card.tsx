import Link from "next/link";
import Image from "next/image";
import { Car, ImageOff } from "lucide-react";
import { formatPrice, cn } from "@/lib/utils";
import { CardActions } from "@/components/catalog/card-actions";
import type { PartCard as PartCardData } from "@/lib/catalog";

const CONDITION_LABEL: Record<string, string> = {
  NEW: "New",
  OEM: "OEM",
  REMANUFACTURED: "Reman",
  USED: "Used",
};

export function PartCard({ part, priority = false }: { part: PartCardData; priority?: boolean }) {
  const onSale = part.compareAtCents != null && part.compareAtCents > part.priceCents;
  const pct = onSale
    ? Math.round(((part.compareAtCents! - part.priceCents) / part.compareAtCents!) * 100)
    : 0;

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card",
        "shadow-[0_1px_0_0_hsl(var(--foreground)/0.04)_inset]",
        "transition-[transform,box-shadow,border-color] duration-300 ease-smooth",
        "hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-[0_30px_64px_-30px_hsl(var(--primary)/0.45)]",
      )}
    >
      {/* Image + info navigate to the product */}
      <Link href={`/parts/${part.slug}`} className="block focus-visible:outline-none">
        {/* Studio image tile — clean light backdrop so product photos pop on any theme */}
        <div className="img-sheen relative aspect-square overflow-hidden bg-[linear-gradient(160deg,#fbfbfc_0%,#eef0f3_72%,#e6e9ee_100%)]">
          {part.image ? (
            <Image
              src={part.image.url}
              alt={part.image.alt}
              fill
              sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 25vw"
              priority={priority}
              className="object-cover transition-transform duration-700 ease-smooth group-hover:scale-[1.08]"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-neutral-400">
              <ImageOff className="h-8 w-8" />
            </div>
          )}

          {/* bottom scrim fades the photo into the info panel */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-transparent to-card/35" />

          {/* Top tags */}
          <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
            <span className="rounded-md bg-black/70 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
              {CONDITION_LABEL[part.condition] ?? part.condition}
            </span>
            {onSale && pct > 0 && (
              <span className="rounded-md bg-primary px-2 py-1 text-[10px] font-bold tabular-nums text-primary-foreground shadow-sm">
                −{pct}%
              </span>
            )}
          </div>
        </div>

        {/* Info */}
        <div className="px-3.5 pt-3">
          {part.fitmentLabel && (
            <span className="mb-1.5 inline-flex w-fit items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-primary">
              <Car className="h-3 w-3" />
              {part.fitmentLabel}
            </span>
          )}
          <h3 className="line-clamp-2 min-h-[2.5rem] text-[13px] font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
            {part.name}
          </h3>

          <div className="mt-2.5 flex items-baseline gap-1.5 border-t border-border/60 pt-2.5">
            <span className={cn("font-display text-lg font-bold tabular-nums", onSale ? "text-primary" : "text-foreground")}>
              {formatPrice(part.priceCents)}
            </span>
            {onSale && (
              <span className="text-[11px] text-muted-foreground line-through tabular-nums">
                {formatPrice(part.compareAtCents!)}
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* Commerce controls (outside the link — valid, independently clickable) */}
      <div className="mt-auto px-3.5 pb-3.5">
        <CardActions
          slug={part.slug}
          name={part.name}
          priceCents={part.priceCents}
          image={part.image?.url ?? null}
          stock={part.stock}
        />
      </div>
    </article>
  );
}

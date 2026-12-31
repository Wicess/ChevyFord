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
        "group relative flex flex-col overflow-hidden rounded-2xl border",
        "border-black/[0.08] bg-white dark:border-white/[0.08] dark:bg-[linear-gradient(180deg,#16191f_0%,#0d0f13_100%)]",
        "transition-[transform,border-color,box-shadow] duration-300 ease-smooth",
        "hover:-translate-y-1.5 hover:border-primary/45 hover:shadow-[0_22px_52px_-30px_hsl(var(--primary)/0.4)] dark:hover:shadow-[0_26px_60px_-28px_hsl(var(--primary)/0.55)]",
      )}
    >
      {/* Image + info navigate to the product */}
      <Link href={`/parts/${part.slug}`} className="block focus-visible:outline-none">
        {/* Studio image tile */}
        <div className="img-sheen relative aspect-square overflow-hidden bg-[linear-gradient(160deg,#fbfbfc_0%,#eef0f3_72%,#e4e7ec_100%)]">
          {part.image ? (
            <Image
              src={part.image.url}
              alt={part.image.alt}
              fill
              sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 20vw"
              priority={priority}
              className="object-cover transition-transform duration-700 ease-smooth group-hover:scale-[1.07]"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-neutral-400">
              <ImageOff className="h-8 w-8" />
            </div>
          )}

          {/* legibility scrim at the very top for the chips */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/35 to-transparent" />

          {/* Chips */}
          <div className="absolute inset-x-0 top-0 flex items-start justify-between p-2.5">
            <span className="rounded-md bg-black/55 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/95 backdrop-blur-sm ring-1 ring-white/15">
              {CONDITION_LABEL[part.condition] ?? part.condition}
            </span>
            {onSale && pct > 0 && (
              <span className="rounded-md bg-primary px-2 py-0.5 text-[10px] font-bold tabular-nums text-primary-foreground shadow-[0_6px_16px_-6px_hsl(var(--primary))]">
                −{pct}%
              </span>
            )}
          </div>
        </div>

        {/* torch hairline seam between photo and carbon body (lights up on hover) */}
        <span className="block h-px w-full bg-gradient-to-r from-transparent via-primary/55 to-transparent opacity-50 transition-opacity duration-300 group-hover:opacity-100" />

        {/* Info */}
        <div className="px-3 pt-2.5 sm:px-3.5 sm:pt-3">
          {part.fitmentLabel && (
            <span className="mb-1 flex w-full min-w-0 items-center gap-1 truncate text-[10px] font-semibold uppercase tracking-[0.1em] text-primary sm:mb-1.5">
              <Car className="h-3 w-3 shrink-0" />
              <span className="truncate">{part.fitmentLabel}</span>
            </span>
          )}
          {/* Fixed height = exactly 2 line-heights (32px = 2×16, 40px = 2×20) so
              the clip always lands cleanly between lines — never a half-line
              sliver — regardless of how the browser resolves line-clamp. */}
          <h3 className="line-clamp-2 h-8 overflow-hidden [overflow-wrap:anywhere] font-display text-[13px] font-semibold uppercase leading-[16px] tracking-tight text-neutral-900 transition-colors group-hover:text-primary dark:text-white sm:h-10 sm:text-[15px] sm:leading-[20px]">
            {part.name}
          </h3>

          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 sm:mt-2.5">
            <span className={cn("font-display text-lg font-bold tabular-nums sm:text-xl", onSale ? "text-primary" : "text-neutral-900 dark:text-white")}>
              {formatPrice(part.priceCents)}
            </span>
            {onSale && (
              <span className="text-[11px] text-black/40 line-through tabular-nums dark:text-white/40">
                {formatPrice(part.compareAtCents!)}
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* Commerce controls (outside the link — valid, independently clickable) */}
      <div className="mt-auto px-3 pb-3 pt-2.5 sm:px-3.5 sm:pb-3.5 sm:pt-3">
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

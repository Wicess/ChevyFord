import Link from "next/link";
import Image from "next/image";
import { Car, ImageOff } from "lucide-react";
import { formatPrice, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { QuickAdd } from "@/components/catalog/quick-add";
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
    <Link
      href={`/parts/${part.slug}`}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card",
        "shadow-sm transition-[transform,box-shadow,border-color] duration-300 ease-smooth",
        "hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10",
        "active:translate-y-0 active:scale-[0.99]",
      )}
    >
      {/* Image tile */}
      <div className="img-sheen relative aspect-square overflow-hidden bg-gradient-to-br from-muted to-secondary">
        {part.image ? (
          <Image
            src={part.image.url}
            alt={part.image.alt}
            fill
            sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 25vw"
            priority={priority}
            className="object-cover transition-transform duration-[650ms] ease-smooth group-hover:scale-110"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <ImageOff className="h-8 w-8" />
          </div>
        )}

        {/* Legibility scrim at the base of the image on hover */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/25 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        {/* Condition badge */}
        <Badge
          variant={part.condition === "NEW" ? "torch" : "default"}
          className="absolute left-2.5 top-2.5 shadow-sm backdrop-blur-sm"
        >
          {CONDITION_LABEL[part.condition] ?? part.condition}
        </Badge>

        {/* Sale badge */}
        {onSale && pct > 0 && (
          <span className="absolute right-2.5 top-2.5 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground shadow-sm">
            −{pct}%
          </span>
        )}

        {/* App-style quick-add — always visible on touch, lifts on hover */}
        <div className="absolute bottom-2.5 right-2.5 transition-transform duration-300 ease-smooth group-hover:-translate-y-0.5">
          <QuickAdd
            slug={part.slug}
            name={part.name}
            priceCents={part.priceCents}
            image={part.image?.url ?? null}
            stock={part.stock}
          />
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-3.5">
        {part.fitmentLabel && (
          <span className="mb-1.5 inline-flex w-fit items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent-foreground">
            <Car className="h-3 w-3" />
            {part.fitmentLabel}
          </span>
        )}
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
          {part.name}
        </h3>
        <div className="mt-auto flex items-baseline gap-2 pt-2.5">
          <span className={cn("font-display text-xl font-bold tabular-nums", onSale && "text-primary")}>
            {formatPrice(part.priceCents)}
          </span>
          {onSale && (
            <span className="text-xs text-muted-foreground line-through tabular-nums">
              {formatPrice(part.compareAtCents!)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

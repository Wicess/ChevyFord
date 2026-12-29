import Link from "next/link";
import Image from "next/image";
import { Car, ImageOff, ArrowUpRight } from "lucide-react";
import { formatPrice, cn } from "@/lib/utils";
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
        "group relative flex flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-border/70",
        "transition-[transform,box-shadow] duration-300 ease-smooth",
        "hover:-translate-y-1.5 hover:shadow-[0_28px_60px_-28px_hsl(var(--primary)/0.4)] hover:ring-primary/45",
        "active:translate-y-0 active:scale-[0.99]",
      )}
    >
      {/* Image tile */}
      <div className="img-sheen relative aspect-square overflow-hidden bg-[radial-gradient(130%_130%_at_50%_0%,hsl(var(--muted))_0%,hsl(var(--secondary))_100%)]">
        {part.image ? (
          <Image
            src={part.image.url}
            alt={part.image.alt}
            fill
            sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 25vw"
            priority={priority}
            className="object-cover transition-transform duration-700 ease-smooth group-hover:scale-[1.09]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <ImageOff className="h-8 w-8" />
          </div>
        )}

        {/* Top tags */}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <span className="rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
            {CONDITION_LABEL[part.condition] ?? part.condition}
          </span>
          {onSale && pct > 0 && (
            <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold tabular-nums text-primary-foreground shadow-sm">
              −{pct}%
            </span>
          )}
        </div>

        {/* App-style quick-add */}
        <div className="absolute bottom-3 right-3 transition-transform duration-300 ease-smooth group-hover:-translate-y-0.5">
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
      <div className="flex flex-1 flex-col p-3">
        {part.fitmentLabel && (
          <span className="mb-1.5 inline-flex w-fit items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-primary">
            <Car className="h-3 w-3" />
            {part.fitmentLabel}
          </span>
        )}
        <h3 className="line-clamp-2 text-[13px] font-medium leading-snug text-foreground">
          {part.name}
        </h3>

        {/* Torch hairline grows on hover */}
        <span className="mt-2 block h-px w-6 bg-primary/40 transition-all duration-300 ease-smooth group-hover:w-full group-hover:bg-primary/70" />

        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-baseline gap-1.5">
            <span className={cn("font-display text-lg font-bold tabular-nums", onSale ? "text-primary" : "text-foreground")}>
              {formatPrice(part.priceCents)}
            </span>
            {onSale && (
              <span className="text-[11px] text-muted-foreground line-through tabular-nums">
                {formatPrice(part.compareAtCents!)}
              </span>
            )}
          </div>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-foreground opacity-0 transition-all duration-300 ease-smooth group-hover:opacity-100 group-hover:bg-primary group-hover:text-primary-foreground">
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

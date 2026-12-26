import Link from "next/link";
import Image from "next/image";
import { Car, ImageOff } from "lucide-react";
import { formatPrice, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { PartCard as PartCardData } from "@/lib/catalog";

const CONDITION_LABEL: Record<string, string> = {
  NEW: "New",
  OEM: "OEM",
  REMANUFACTURED: "Reman",
  USED: "Used",
};

export function PartCard({ part, priority = false }: { part: PartCardData; priority?: boolean }) {
  const onSale = part.compareAtCents != null && part.compareAtCents > part.priceCents;
  return (
    <Link
      href={`/parts/${part.slug}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-border bg-card transition-[transform,border-color,box-shadow] duration-200 ease-smooth hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
    >
      <div className="relative aspect-square overflow-hidden bg-muted">
        {part.image ? (
          <Image
            src={part.image.url}
            alt={part.image.alt}
            fill
            sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 25vw"
            priority={priority}
            className="object-cover transition-transform duration-300 ease-smooth group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <ImageOff className="h-8 w-8" />
          </div>
        )}
        <Badge
          variant={part.condition === "NEW" ? "torch" : "default"}
          className="absolute left-2 top-2 shadow-sm"
        >
          {CONDITION_LABEL[part.condition] ?? part.condition}
        </Badge>
      </div>

      <div className="flex flex-1 flex-col p-3">
        {part.fitmentLabel && (
          <span className="mb-1 inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <Car className="h-3 w-3 text-primary" />
            {part.fitmentLabel}
          </span>
        )}
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground group-hover:text-primary">
          {part.name}
        </h3>
        <div className="mt-auto flex items-baseline gap-2 pt-2">
          <span className={cn("font-display text-lg font-bold", onSale && "text-primary")}>
            {formatPrice(part.priceCents)}
          </span>
          {onSale && (
            <span className="text-xs text-muted-foreground line-through">
              {formatPrice(part.compareAtCents!)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

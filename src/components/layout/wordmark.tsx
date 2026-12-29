import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Brand logo — the independent AMP Direct identity (no OEM logos, per the
 * trademark rule). Two cut-out variants of the real logo:
 *  - "lockup"  → horizontal hexagon-monogram + "AMP DIRECT" (header / nav)
 *  - "stacked" → the full "AMERICAN MUSCLE PARTS DIRECT" wordmark (footer)
 * Both are dark-transparent WebP, so they sit on any surface. Display size is
 * set by a height utility in `className` (width stays auto).
 */
type WordmarkVariant = "lockup" | "stacked";

const ASSET: Record<WordmarkVariant, { src: string; w: number; h: number }> = {
  lockup: { src: "/brand/amp-lockup.webp", w: 560, h: 185 },
  stacked: { src: "/brand/amp-wordmark-stacked.webp", w: 459, h: 297 },
};

export function Wordmark({
  className,
  variant = "lockup",
  priority = false,
}: {
  /** Height utility wins here, e.g. `h-8 md:h-9` (width is auto). */
  className?: string;
  variant?: WordmarkVariant;
  priority?: boolean;
}) {
  const a = ASSET[variant];
  return (
    <Link
      href="/"
      aria-label="American Muscle Parts Direct — home"
      className="inline-block align-middle leading-[0]"
    >
      <Image
        src={a.src}
        alt="American Muscle Parts Direct"
        width={a.w}
        height={a.h}
        priority={priority}
        className={cn("block w-auto select-none", className)}
      />
    </Link>
  );
}

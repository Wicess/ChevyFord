import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Text wordmark — the independent brand identity (no OEM logos, per the
 * trademark rule). "AMP" carries a metallic chrome sheen; "DIRECT" is the
 * torch-red accent. Swapped for the real logo at launch (plan step 24).
 */
export function Wordmark({
  className,
  animated = true,
}: {
  className?: string;
  animated?: boolean;
}) {
  return (
    <Link
      href="/"
      aria-label="American Muscle Parts Direct — home"
      className={cn(
        "group inline-flex items-baseline font-display font-bold uppercase leading-none tracking-[0.06em]",
        className,
      )}
    >
      <span className={cn("chrome-text", animated && "animate-sheen")}>AMP</span>
      <span className="ml-1.5 text-primary">Direct</span>
    </Link>
  );
}

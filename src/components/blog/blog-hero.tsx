import Image from "next/image";
import { Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Blog hero / card image. Renders the stored hero image when present; otherwise
 * a branded chrome-palette placeholder (carbon surface + torch glow + topic
 * label) so a post never shows a broken image or a blank box before its artwork
 * is uploaded. Theme-aware in both dark and light.
 */
export function BlogHero({
  src,
  alt,
  tag,
  className,
  sizes,
  priority,
}: {
  src: string | null;
  alt: string;
  tag?: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  if (src) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        className={cn("object-cover", className)}
        unoptimized
        priority={priority}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={cn(
        "absolute inset-0 flex items-end bg-[radial-gradient(130%_120%_at_12%_0%,var(--c-panel-2),var(--c-panel-3))]",
        className,
      )}
    >
      <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-primary/15 blur-3xl" aria-hidden />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:linear-gradient(115deg,transparent_46%,var(--c-line-2)_50%,transparent_54%)]"
        aria-hidden
      />
      <div className="relative flex items-center gap-3 p-5 md:p-6">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Wrench className="h-5 w-5" />
        </span>
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-[color:var(--c-ink-3)]">
          {tag ?? "AMP Direct Guide"}
        </span>
      </div>
    </div>
  );
}

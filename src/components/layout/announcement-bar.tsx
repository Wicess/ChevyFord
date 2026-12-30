import { Truck, ShieldCheck, MapPin, BadgeCheck } from "lucide-react";
import { ANNOUNCEMENT_MESSAGES } from "@/lib/constants";

const ICONS = [Truck, BadgeCheck, ShieldCheck, MapPin];

/**
 * Thin trust strip above the header. Carbon background, chrome text — a quiet
 * premium band, not a loud promo marquee.
 */
export function AnnouncementBar() {
  return (
    <div className="relative border-b border-[color:var(--c-line)] bg-[var(--c-bg-2)] text-[var(--c-ink-2)] dark:bg-[#141619] dark:text-brand-silver">
      {/* Torch hairline at the seam so the strip reads as its own band, distinct
          from the (darker) nav below it. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
      <div className="container flex h-9 items-center justify-center gap-6 overflow-hidden text-[11px] font-medium uppercase tracking-[0.14em]">
        {ANNOUNCEMENT_MESSAGES.map((msg, i) => {
          const Icon = ICONS[i % ICONS.length];
          return (
            <span
              key={msg}
              className={cnHidden(i)}
            >
              <Icon className="h-3.5 w-3.5 text-primary" aria-hidden />
              {msg}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// Show only the first message on phones; reveal more as width allows.
function cnHidden(i: number) {
  const base = "inline-flex items-center gap-2 whitespace-nowrap";
  if (i === 0) return base;
  if (i === 1) return `${base} hidden sm:inline-flex`;
  return `${base} hidden min-[1400px]:inline-flex`;
}

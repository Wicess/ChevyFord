"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RailKey } from "@/lib/payment-rails";
import { PaymentMark, hasPaymentMark } from "./payment-mark";

export type PickerRail = { key: RailKey; label: string; isCrypto: boolean };

/**
 * One-row payment picker (checkout + order page). Every method sits on a single
 * line — logo over a short label — instead of a tall column of cards.
 *
 * Motion, each with a job:
 *  • entrance: chips rise in with a 45ms stagger the moment the rails load;
 *  • selection: one highlight frame glides to the chosen chip (shared layout,
 *    soft spring) so the change reads as movement, not a flicker, and the
 *    chosen mark settles slightly larger with a check;
 *  • press: 0.97 scale for instant feedback;
 *  • glint: the chosen mark catches the light once in a while.
 * Reduced motion → instant highlight, no glide, no glint.
 */
export function RailPicker({
  rails,
  value,
  onChange,
  busyKey,
  disabled,
}: {
  rails: PickerRail[];
  value: RailKey | null;
  onChange: (key: RailKey) => void;
  /** Shows a spinner on this chip (order page: request in flight). */
  busyKey?: RailKey | null;
  disabled?: boolean;
}) {
  const reduce = useReducedMotion();
  const layoutGroup = useId();

  return (
    <div
      role="radiogroup"
      aria-label="Payment method"
      className="grid gap-1.5 sm:gap-2"
      style={{ gridTemplateColumns: `repeat(${rails.length}, minmax(0, 1fr))` }}
    >
      {rails.map((r, i) => {
        const active = value === r.key;
        return (
          <button
            key={r.key}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(r.key)}
            style={{ animationDelay: `${i * 45}ms` }}
            className={cn(
              "pay-chip group relative flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border bg-background px-1 pb-2 pt-2.5 sm:pb-2.5 sm:pt-3",
              "outline-none transition-[border-color,background-color,transform] duration-150 ease-out active:scale-[0.97] disabled:opacity-60",
              "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              active ? "border-transparent" : "border-border hover:border-foreground/25",
            )}
          >
            {active && (
              <motion.span
                layoutId={`rail-pill-${layoutGroup}`}
                aria-hidden
                className="absolute inset-0 rounded-xl border-2 border-primary bg-primary/[0.06] shadow-[0_6px_18px_-8px_hsl(var(--primary)/0.55)]"
                transition={reduce ? { duration: 0 } : { type: "spring", duration: 0.42, bounce: 0.16 }}
              />
            )}

            <motion.span
              className="relative flex h-6 items-center justify-center sm:h-7"
              animate={{ scale: active ? 1.08 : 1 }}
              transition={reduce ? { duration: 0 } : { type: "spring", duration: 0.35, bounce: 0.25 }}
            >
              {busyKey === r.key ? (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              ) : hasPaymentMark(r.key) ? (
                <PaymentMark
                  rail={r.key}
                  label={r.label}
                  uid={`${layoutGroup.replace(/:/g, "")}-${r.key}`}
                  sheen={active}
                  sheenDelay={0.5}
                  className="h-full w-auto max-w-full text-foreground"
                />
              ) : r.key === "stripe-card" ? (
                <CreditCard className="h-5 w-5 text-foreground" />
              ) : (
                <ShieldCheck className="h-5 w-5 text-foreground" />
              )}
            </motion.span>

            <span
              className={cn(
                "relative w-full truncate text-center text-[10px] font-semibold leading-none tracking-tight transition-colors duration-150 sm:text-[11px]",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {r.label}
            </span>

            {active && (
              <motion.span
                aria-hidden
                initial={reduce ? false : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", duration: 0.3, bounce: 0.3 }}
                className="absolute right-1 top-1 grid size-3.5 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm"
              >
                <Check className="size-2" strokeWidth={4} />
              </motion.span>
            )}
          </button>
        );
      })}
    </div>
  );
}

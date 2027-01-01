"use client";

import { useEffect, useRef, useState } from "react";
import { CreditCard } from "lucide-react";
import type { RailKey } from "@/lib/payment-rails";
import { PaymentMark, hasPaymentMark } from "./payment-mark";

/**
 * Footer "We accept" row: bare brand marks that rise in with a short stagger
 * the first time the row scrolls into view, then catch a light glint in turn
 * every few seconds. Entrance = CSS transitions (compositor-only: opacity,
 * transform, a small blur); glint = SVG-native animation inside each mark.
 */
export function AcceptedPayments({ rails }: { rails: { key: RailKey; label: string }[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -40px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <ul
      ref={ref}
      data-in={inView ? "" : undefined}
      className="pay-row mt-4 flex flex-wrap items-center gap-x-6 gap-y-4 max-md:justify-center"
    >
      {rails.map((r, i) => (
        <li key={r.key} className="pay-item" style={{ transitionDelay: `${i * 70}ms` }} title={r.label}>
          <span className="pay-lift flex h-7 items-center">
            {hasPaymentMark(r.key) ? (
              <PaymentMark
                rail={r.key}
                label={r.label}
                uid={`ft-${r.key}`}
                sheen
                // First glint lands just after the entrance, then travels
                // left → right across the row on every cycle.
                sheenDelay={1.1 + i * 0.32}
                className="h-full w-auto text-neutral-900 dark:text-white"
              />
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-brand-silver">
                <CreditCard className="h-5 w-5" strokeWidth={1.9} />
                Cards
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

"use client";

import { useEffect, useRef } from "react";

/**
 * Submits the enclosing form once on mount, so tapping a notification link
 * flows straight through the POST sign-in without a manual click. Guarded so it
 * fires only once; the visible submit button is the fallback if JS is off.
 */
export function AutoSubmit() {
  const done = useRef(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const form = ref.current?.closest("form");
    form?.requestSubmit();
  }, []);

  return <span ref={ref} aria-hidden className="hidden" />;
}

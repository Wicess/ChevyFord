"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** "YYYY-MM-DDTHH:mm" in the browser's own time zone. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

/**
 * A datetime-local picker that means the owner's local time.
 *
 * A bare `<input type="datetime-local">` posts "2027-01-05T17:00" with no
 * zone, and the server (UTC on Vercel) reads it as 17:00 UTC, which is noon
 * in New York. This component keeps the visible picker and posts a full ISO
 * instant in a hidden field of the same `name`, converted in the browser, so
 * the server's `new Date(value)` lands on the moment that was meant.
 *
 * `defaultValue` is an ISO string. It is turned into local time after mount
 * so the server render (UTC) can't cause a hydration mismatch.
 */
export function LocalDateTimeInput({
  name,
  defaultValue,
  id,
  className,
}: {
  name: string;
  defaultValue?: string | null;
  id?: string;
  className?: string;
}) {
  const [local, setLocal] = useState("");
  useEffect(() => {
    if (defaultValue) setLocal(toLocalInput(defaultValue));
  }, [defaultValue]);

  const iso = local ? new Date(local).toISOString() : "";
  return (
    <>
      <input
        id={id}
        type="datetime-local"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        className={cn(
          "h-10 w-full rounded-md border border-input bg-background px-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-torch/30 sm:text-sm",
          className,
        )}
      />
      <input type="hidden" name={name} value={iso} />
    </>
  );
}

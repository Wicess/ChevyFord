"use client";

import { useEffect, useState } from "react";

const STYLES = {
  date: { month: "short", day: "numeric", year: "numeric" },
  datetime: { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
  full: { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

/**
 * A date shown in the viewer's own time zone. Server components run in UTC on
 * Vercel, so a time formatted there reads hours off for a US owner. This renders
 * the UTC text first (no hydration mismatch) and swaps in local time after mount.
 */
export function LocalTime({ iso, style = "datetime" }: { iso: string; style?: keyof typeof STYLES }) {
  const fmt = (tz?: string) => new Intl.DateTimeFormat("en-US", { ...STYLES[style], timeZone: tz }).format(new Date(iso));
  const [text, setText] = useState(() => fmt("UTC"));
  useEffect(() => {
    setText(fmt());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iso, style]);
  return <time dateTime={iso}>{text}</time>;
}

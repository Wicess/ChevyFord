"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";

export type PromoBandData = {
  id: string;
  title: string;
  message: string;
  link: string | null;
};

const KEY = "amp-dismissed-announcement";

/**
 * Dynamic, dismissible announcement band driven by the admin Announcements
 * feature. Sits above the static trust strip. Dismissal is remembered per
 * announcement id in localStorage, so a new announcement shows again.
 */
export function PromoBand({ data }: { data: PromoBandData }) {
  const [dismissed, setDismissed] = useState(true); // start hidden to avoid a flash before we read storage

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(KEY) === data.id);
    } catch {
      setDismissed(false);
    }
  }, [data.id]);

  if (dismissed) return null;

  const inner = (
    <>
      <span className="font-semibold">{data.title}</span>
      <span className="opacity-90">· {data.message}</span>
    </>
  );

  return (
    <div className="relative bg-primary text-primary-foreground">
      <div className="container flex min-h-9 items-center justify-center gap-2 py-1.5 pr-10 text-center text-xs sm:text-sm">
        {data.link ? (
          <Link href={data.link} className="inline-flex flex-wrap items-center justify-center gap-1.5 hover:underline">
            {inner}
          </Link>
        ) : (
          <Link
            href={`/announcements/${data.id}`}
            className="inline-flex flex-wrap items-center justify-center gap-1.5 hover:underline"
          >
            {inner}
          </Link>
        )}
      </div>
      <button
        type="button"
        aria-label="Dismiss announcement"
        onClick={() => {
          try {
            window.localStorage.setItem(KEY, data.id);
          } catch {
            /* ignore */
          }
          setDismissed(true);
        }}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-primary-foreground/80 transition-colors hover:bg-black/10 hover:text-primary-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

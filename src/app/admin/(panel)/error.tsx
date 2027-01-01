"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Database } from "lucide-react";

/**
 * Admin-scoped error boundary. Almost every admin page throws for one reason:
 * the database is briefly unreachable — Neon waking from idle-suspend, a
 * connection blip, or the project's compute quota being exhausted. Instead of
 * the scary generic crash screen, show a calm "temporarily unavailable" state
 * that explains the likely cause and offers a one-tap retry (plus one silent
 * auto-retry, since a suspended Neon compute usually answers within seconds).
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    // One automatic retry after a short beat — covers the common case where
    // Neon was merely asleep and is awake by the time we try again.
    const t = setTimeout(() => {
      setRetrying(true);
      reset();
    }, 4000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6 font-sans">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-zinc-100">
          <Database className="size-6 text-zinc-500" />
        </span>
        <h1 className="mt-5 text-xl font-semibold tracking-tight text-zinc-900">
          Dashboard temporarily unavailable
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          We couldn&rsquo;t reach the database just now. This is usually the
          database waking from sleep or hitting its plan&rsquo;s compute limit —
          not lost data. It typically clears on its own in a few seconds.
        </p>

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setRetrying(true);
              reset();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
          >
            <RefreshCw className={`size-4 ${retrying ? "animate-spin" : ""}`} />
            {retrying ? "Retrying…" : "Try again"}
          </button>
          <Link
            href="/"
            className="inline-flex items-center rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            Back to site
          </Link>
        </div>

        {error?.digest && (
          <p className="mt-5 text-[11px] text-zinc-400">Ref: {error.digest}</p>
        )}
      </div>
    </div>
  );
}

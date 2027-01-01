"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Loader2, RefreshCw, Send, Trash2 } from "lucide-react";

export type CampaignRow = {
  id: string;
  subject: string;
  heading: string;
  status: string;
  shiftSize: number;
  createdAt: string;
  partName: string | null;
  progress: {
    totalMailable: number;
    sent: number;
    remaining: number;
    delivered: number;
    opened: number;
    clicked: number;
    bounced: number;
    failed: number;
  };
};

/** Campaign cards (ported from WHAM's shift list): progress, "Send next N",
 *  "Verify delivery" against Brevo, delete. */
export function EmailBlastCampaigns({ rows, brevoReady }: { rows: CampaignRow[]; brevoReady: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function act(id: string, action: "send-next" | "verify" | "delete") {
    if (action === "delete" && !confirm("Delete this campaign and its send history?")) return;
    setBusy(`${id}:${action}`);
    try {
      const res = await fetch(`/api/admin/email-blast/${id}`, {
        method: action === "delete" ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: action === "delete" ? undefined : JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "That didn't work — try again.");
        return;
      }
      if (action === "send-next") {
        const s = data.shift as { sent: number; failed: number; remaining: number };
        toast.success(`Sent ${s.sent} more${s.failed ? `, ${s.failed} failed` : ""}.`, {
          description: s.remaining > 0 ? `${s.remaining} left.` : "That was the last shift — campaign complete.",
        });
      } else if (action === "verify") {
        toast.success(`Delivery synced from Brevo — ${data.matched} recipient${data.matched === 1 ? "" : "s"} updated.`);
      } else {
        toast.success("Campaign deleted");
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  if (rows.length === 0) {
    return (
      <p className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground">
        No campaigns yet. Compose one above.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {rows.map((b) => {
        const p = b.progress;
        const pct = p.totalMailable > 0 ? Math.min(100, Math.round((p.sent / p.totalMailable) * 100)) : 0;
        const done = b.status === "complete" || p.remaining === 0;
        const next = Math.min(b.shiftSize, p.remaining);
        return (
          <li key={b.id} className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="font-semibold leading-snug">{b.subject}</p>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                  {b.heading}
                  {b.partName ? ` · ${b.partName}` : ""}
                </p>
              </div>
              <span
                className={`order-first self-start whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold sm:order-none ${
                  done
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"
                }`}
              >
                {done ? (
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="size-3" /> Complete
                  </span>
                ) : (
                  "In progress"
                )}
              </span>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-brand-torch transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{p.sent}</span> / {p.totalMailable} sent ·{" "}
              <span className="font-semibold text-foreground">{p.remaining}</span> left · started{" "}
              {new Date(b.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <Chip tone="emerald">{p.delivered} delivered</Chip>
              <Chip tone="sky">{p.opened} opened</Chip>
              <Chip tone="torch">{p.clicked} clicked</Chip>
              {p.bounced > 0 ? <Chip tone="rose">{p.bounced} bounced/blocked</Chip> : null}
              {p.failed > 0 ? <Chip tone="rose">{p.failed} failed (retried next shift)</Chip> : null}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void act(b.id, "send-next")}
                disabled={!!busy || done || !brevoReady}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-torch px-4 text-xs font-bold text-white transition-[background-color,transform] duration-150 hover:bg-brand-torch-dark active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === `${b.id}:send-next` ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                {done ? "All sent" : `Send next ${next}`}
              </button>
              <button
                type="button"
                onClick={() => void act(b.id, "verify")}
                disabled={!!busy || p.sent === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
              >
                {busy === `${b.id}:verify` ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                Verify delivery
              </button>
              <button
                type="button"
                onClick={() => void act(b.id, "delete")}
                disabled={!!busy}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
              >
                <Trash2 className="size-3.5" /> Delete
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const TONES = {
  emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400",
  sky: "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400",
  torch: "bg-brand-torch/10 text-brand-torch",
  rose: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400",
} as const;

function Chip({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={`rounded-full px-2 py-0.5 ${TONES[tone]}`}>{children}</span>;
}

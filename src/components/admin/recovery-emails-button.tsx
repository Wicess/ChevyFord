"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MailWarning, Eye, Send } from "lucide-react";
import { toast } from "sonner";

type RecoveryOrder = {
  number: string;
  email: string;
  totalCents: number;
  status: "would-send" | "sent" | "send-failed";
  error?: string;
};

type RecoveryResult = {
  processed: number;
  sent: number;
  skipped: number;
  dryRun: boolean;
  orders: RecoveryOrder[];
};

const fmt = (c: number) => `$${(c / 100).toFixed(2)}`;

/**
 * "Send recovery emails" control for /admin/orders. Defaults to a safe preview
 * (dry run) that lists which UNPAID orders WOULD be nudged; the real send is
 * behind a separate, confirmed button. Calls POST /api/cron/order-recovery.
 */
export function RecoveryEmailsButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<null | "preview" | "send">(null);

  function run(dryRun: boolean) {
    if (pending) return;
    if (!dryRun) {
      const ok = confirm(
        "Send the recovery email to every eligible UNPAID order now?\n\n" +
          "Each order is emailed at most once (de-duped). Run a Preview first if unsure.",
      );
      if (!ok) return;
    }
    setMode(dryRun ? "preview" : "send");
    start(async () => {
      try {
        const res = await fetch("/api/cron/order-recovery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dryRun }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error ?? "Request failed");
        const r = data.data as RecoveryResult;

        if (r.dryRun) {
          if (r.processed === 0) {
            toast.info("No eligible UNPAID orders to recover right now.");
          } else {
            const lines = r.orders
              .slice(0, 8)
              .map((o) => `#${o.number} · ${o.email} · ${fmt(o.totalCents)}`)
              .join("\n");
            toast.success(`Preview: ${r.processed} order${r.processed === 1 ? "" : "s"} would be emailed`, {
              description: lines + (r.orders.length > 8 ? `\n…and ${r.orders.length - 8} more` : ""),
              duration: 12000,
            });
          }
        } else {
          toast.success(`Sent ${r.sent} recovery email${r.sent === 1 ? "" : "s"}`, {
            description:
              r.skipped > 0 ? `${r.skipped} skipped (send failed / no email key)` : undefined,
          });
          router.refresh();
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Request failed");
      } finally {
        setMode(null);
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/60 px-3 py-2">
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-amber-700">
        <MailWarning className="size-3.5" /> Recovery
      </span>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(true)}
        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-900 disabled:opacity-50"
      >
        <Eye className="size-3.5" />
        {pending && mode === "preview" ? "Previewing…" : "Preview (dry run)"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(false)}
        className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
      >
        <Send className="size-3.5" />
        {pending && mode === "send" ? "Sending…" : "Send recovery emails"}
      </button>
    </div>
  );
}

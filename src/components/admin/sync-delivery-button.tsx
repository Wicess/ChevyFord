"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";

export function SyncDeliveryButton() {
  const router = useRouter();
  const [pending, start] = useTransition();

  function sync() {
    start(async () => {
      const res = await fetch("/api/admin/newsletter/sync-delivery", { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error || "Sync failed");
        return;
      }
      // Reconciles to the FULL list: N have real delivery data, the rest were
      // simply never emailed (they show ⚪ Not sent yet) — so the number now
      // adds up to the total instead of looking like some went missing.
      const total = data.total ?? data.updated;
      const never = data.neverSent ?? 0;
      toast.success(
        never > 0
          ? `Delivery synced — ${data.updated}/${total} have delivery data · ${never} never emailed`
          : `Delivery synced — ${data.updated}/${total} subscribers`,
      );
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={sync}
      disabled={pending}
      title="Pull the latest delivered / opened / bounced / suppressed status from Brevo. Does not send any email."
      className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
    >
      <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} />
      {pending ? "Syncing…" : "Sync delivery status"}
    </button>
  );
}

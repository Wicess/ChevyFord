"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";

/**
 * Fires a silent push to every active subscription. Browsers return 410 Gone
 * for endpoints whose owning PWA was uninstalled — those rows are pruned and
 * the linked install is marked uninstalled. This is the only reliable way to
 * detect uninstalls.
 */
export function VerifyInstallsButton() {
  const router = useRouter();
  const [pending, start] = useTransition();

  function run() {
    if (
      !confirm(
        "Send a silent check to every subscriber? Nobody sees a notification. Devices that no longer have the app are pruned. (iPhones are skipped: Safari penalises silent pushes.)",
      )
    )
      return;
    start(async () => {
      const res = await fetch("/api/admin/subscribers/verify", { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "Verify failed");
        return;
      }
      toast.success(
        `Verified · ${data.data.alive} live · ${data.data.pruned} pruned` +
          (data.data.skippedApple ? ` · ${data.data.skippedApple} iPhone skipped` : ""),
      );
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={run}
      disabled={pending}
      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-emerald-700 transition-colors hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-50"
    >
      <ShieldCheck className="size-3.5" />
      {pending ? "Verifying…" : "Verify installs"}
    </button>
  );
}

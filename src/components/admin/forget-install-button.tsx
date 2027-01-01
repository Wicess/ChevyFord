"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

/**
 * Removes a PwaInstall row from the count. Used for orphaned installs that
 * never enabled notifications — there's no push endpoint we can verify,
 * so the row would otherwise sit in the "Unverified" bucket forever.
 */
export function ForgetInstallButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function go() {
    if (!confirm("Forget this install? It will be removed from the count.")) return;
    start(async () => {
      const res = await fetch(`/api/admin/installs/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "Couldn't forget install");
        return;
      }
      toast.success("Install forgotten");
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={go}
      disabled={pending}
      aria-label="Forget this install"
      className="grid size-6 place-items-center rounded text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
    >
      <Trash2 className="size-3" />
    </button>
  );
}

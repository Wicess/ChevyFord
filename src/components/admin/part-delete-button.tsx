"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deletePartAction } from "@/app/admin/(panel)/parts/actions";

export function PartDeleteButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function onClick() {
    if (
      !confirm(
        `Delete "${name}"? If this part has orders or reviews it will be unpublished instead (hidden from the store but kept for records).`,
      )
    )
      return;
    start(async () => {
      const res = await deletePartAction(id).catch(() => null);
      if (!res?.ok) {
        toast.error(res?.error ?? "Failed to delete");
        return;
      }
      toast.success(res.action === "archived" ? "Unpublished (kept for order history)" : "Deleted");
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-label={`Delete ${name}`}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
    >
      <Trash2 className="size-3.5" />
      {pending ? "…" : "Delete"}
    </button>
  );
}

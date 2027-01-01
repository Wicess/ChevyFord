"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteCategory } from "@/app/admin/(panel)/categories/actions";

export function CategoryDeleteButton({ id, name, parts }: { id: string; name: string; parts: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function onClick() {
    const note = parts
      ? ` Its ${parts} part${parts === 1 ? "" : "s"} will be kept but left without a category.`
      : "";
    if (!confirm(`Delete the "${name}" category?${note}`)) return;
    start(async () => {
      const res = await deleteCategory(id).catch(() => null);
      if (!res?.ok) {
        toast.error(res?.error ?? "Failed to delete");
        return;
      }
      toast.success(res.moved ? `Deleted — ${res.moved} parts are now uncategorised` : "Deleted");
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-label={`Delete ${name}`}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
    >
      <Trash2 className="size-3.5" />
      {pending ? "…" : "Delete"}
    </button>
  );
}

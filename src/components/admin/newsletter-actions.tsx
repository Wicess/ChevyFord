"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, ToggleLeft, ToggleRight, Trash2 } from "lucide-react";
import { toast } from "sonner";

export function NewsletterEditButton({ id, email }: { id: string; email: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function edit() {
    const next = window.prompt("Edit subscriber email:", email)?.trim();
    if (!next || next.toLowerCase() === email.toLowerCase()) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
      toast.error("Enter a valid email address");
      return;
    }
    start(async () => {
      const res = await fetch(`/api/admin/newsletter/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: next }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "Update failed");
        return;
      }
      toast.success("Email updated");
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={edit}
      disabled={pending}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-zinc-600 transition-colors hover:bg-zinc-200 disabled:opacity-50"
    >
      <Pencil className="size-3.5" />
      {pending ? "…" : "Edit"}
    </button>
  );
}

export function NewsletterToggleButton({
  id,
  active,
}: {
  id: string;
  active: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function toggle() {
    start(async () => {
      const res = await fetch(`/api/admin/newsletter/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !active }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error("Update failed");
        return;
      }
      toast.success(active ? "Unsubscribed" : "Reactivated");
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
        active
          ? "text-emerald-700 hover:bg-emerald-500/10"
          : "text-zinc-500 hover:bg-zinc-200"
      }`}
    >
      {active ? <ToggleRight className="size-3.5" /> : <ToggleLeft className="size-3.5" />}
      {active ? "Active" : "Inactive"}
    </button>
  );
}

export function NewsletterDeleteButton({
  id,
  email,
}: {
  id: string;
  email: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function remove() {
    if (!confirm(`Delete ${email}?`)) return;
    start(async () => {
      const res = await fetch(`/api/admin/newsletter/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error("Delete failed");
        return;
      }
      toast.success("Deleted");
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={remove}
      disabled={pending}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
    >
      <Trash2 className="size-3.5" />
      {pending ? "…" : "Delete"}
    </button>
  );
}

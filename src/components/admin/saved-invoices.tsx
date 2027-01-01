"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Eye, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";
import { EDIT_INVOICE_EVENT } from "@/components/admin/manual-invoice-builder";
import type { InvoiceData } from "@/lib/invoice-doc";

export type SavedInvoiceRow = {
  id: string;
  number: string;
  clientName: string;
  clientEmail: string | null;
  totalCents: number;
  createdAt: string;
  /** The stored invoice, loaded back into the builder on Edit. */
  data: InvoiceData;
};

/** Saved standalone invoices — view, download again, or remove. */
export function SavedInvoices({ rows }: { rows: SavedInvoiceRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  function edit(r: SavedInvoiceRow) {
    window.dispatchEvent(new CustomEvent(EDIT_INVOICE_EVENT, { detail: r.data }));
  }

  async function remove(r: SavedInvoiceRow) {
    if (!window.confirm(`Delete invoice ${r.number} for ${r.clientName}? This can't be undone.`)) return;
    setBusy(r.id);
    try {
      const res = await fetch(`/api/admin/invoices/saved/${r.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Invoice deleted");
      router.refresh();
    } catch {
      toast.error("Couldn't delete the invoice");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rounded-2xl border bg-card shadow-sm">
      <div className="border-b px-4 py-3 sm:px-5">
        <h2 className="text-base font-bold">Saved invoices</h2>
        <p className="text-xs text-muted-foreground">
          Every invoice you save, download or send lands here — download it again any time.
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground">No saved invoices yet.</p>
      ) : (
        <ul className="divide-y">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <p className="truncate font-semibold">{r.clientName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  <span className="font-mono">{r.number}</span>
                  {" · "}
                  {new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  {r.clientEmail ? ` · ${r.clientEmail}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="mr-1 font-bold tabular-nums">{formatPrice(r.totalCents)}</span>
                <Button asChild size="sm" variant="outline" className="gap-1.5">
                  <a href={`/api/admin/invoices/saved/${r.id}`} target="_blank" rel="noopener noreferrer">
                    <Eye className="size-3.5" /> View
                  </a>
                </Button>
                <Button asChild size="sm" className="gap-1.5">
                  <a href={`/api/admin/invoices/saved/${r.id}?download=1`}>
                    <Download className="size-3.5" /> Download
                  </a>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => edit(r)}
                  aria-label={`Edit invoice ${r.number}`}
                  className="gap-1.5"
                >
                  <Pencil className="size-3.5" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy === r.id}
                  onClick={() => remove(r)}
                  aria-label={`Delete invoice ${r.number}`}
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

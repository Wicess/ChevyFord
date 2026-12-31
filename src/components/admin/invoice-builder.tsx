"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveInvoiceAction } from "@/app/admin/(panel)/invoices/actions";

type Line = { name: string; quantity: string; price: string };

const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

function toCents(v: string): number {
  const n = Number(String(v).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
}

/**
 * Standalone invoice builder. Collects client details + repeatable line items,
 * serializes the items to a hidden JSON field, and posts to saveInvoiceAction,
 * which persists a SavedInvoice and renders a downloadable PNG via the shared
 * invoice renderer.
 */
export function InvoiceBuilder() {
  const [lines, setLines] = useState<Line[]>([{ name: "", quantity: "1", price: "" }]);
  const [shippingDollars, setShipping] = useState("0");
  const [taxDollars, setTax] = useState("0");
  const [discountDollars, setDiscount] = useState("0");

  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + toCents(l.price) * (parseInt(l.quantity, 10) || 0), 0),
    [lines],
  );
  const total = Math.max(
    0,
    subtotal + toCents(shippingDollars) + toCents(taxDollars) - toCents(discountDollars),
  );

  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  return (
    <form action={saveInvoiceAction} className="space-y-5 rounded-lg border bg-card p-5">
      <input type="hidden" name="items" value={JSON.stringify(lines)} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Client name *</span>
          <input name="clientName" required className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Client email (optional)</span>
          <input name="clientEmail" type="email" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-muted-foreground">Ship / billing address (optional)</span>
          <input name="line1" placeholder="Street" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">City</span>
          <input name="city" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">State</span>
          <input name="state" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">ZIP</span>
          <input name="postal" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Status</span>
          <select name="status" defaultValue="DETAILS_SENT" className="h-10 rounded-md border border-input bg-background px-3 text-sm">
            <option value="DETAILS_SENT">Awaiting payment</option>
            <option value="PROOF_SUBMITTED">Under review</option>
            <option value="PAID">Paid</option>
          </select>
        </label>
      </div>

      {/* Line items */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Line items</span>
          <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setLines((l) => [...l, { name: "", quantity: "1", price: "" }])}>
            <Plus className="h-3.5 w-3.5" /> Add line
          </Button>
        </div>
        {lines.map((l, i) => (
          <div key={i} className="flex items-end gap-2">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs">
              {i === 0 ? <span className="text-muted-foreground">Description</span> : null}
              <input value={l.name} onChange={(e) => setLine(i, { name: e.target.value })} placeholder="Part or service" className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm" />
            </label>
            <label className="flex w-16 flex-col gap-1 text-xs">
              {i === 0 ? <span className="text-muted-foreground">Qty</span> : null}
              <input value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} inputMode="numeric" className="h-9 rounded-md border border-input bg-background px-2 text-sm tabular-nums" />
            </label>
            <label className="flex w-28 flex-col gap-1 text-xs">
              {i === 0 ? <span className="text-muted-foreground">Unit price</span> : null}
              <input value={l.price} onChange={(e) => setLine(i, { price: e.target.value })} inputMode="decimal" placeholder="0.00" className="h-9 rounded-md border border-input bg-background px-2 text-sm tabular-nums" />
            </label>
            <button type="button" aria-label="Remove line" onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))} className="mb-1.5 rounded-md p-1.5 text-muted-foreground hover:text-destructive" disabled={lines.length === 1}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Adjustments + totals */}
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Shipping ($)</span>
          <input name="shippingDollars" value={shippingDollars} onChange={(e) => setShipping(e.target.value)} inputMode="decimal" className="h-10 rounded-md border border-input bg-background px-3 text-sm tabular-nums" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Tax ($)</span>
          <input name="taxDollars" value={taxDollars} onChange={(e) => setTax(e.target.value)} inputMode="decimal" className="h-10 rounded-md border border-input bg-background px-3 text-sm tabular-nums" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Discount ($)</span>
          <input name="discountDollars" value={discountDollars} onChange={(e) => setDiscount(e.target.value)} inputMode="decimal" className="h-10 rounded-md border border-input bg-background px-3 text-sm tabular-nums" />
        </label>
      </div>

      <div className="flex items-center justify-between border-t pt-4">
        <div className="text-sm text-muted-foreground">
          Subtotal {money(subtotal)} · <span className="font-semibold text-foreground">Total {money(total)}</span>
        </div>
        <Button type="submit">Save invoice</Button>
      </div>
    </form>
  );
}

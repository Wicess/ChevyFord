"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, FileImage, RotateCcw, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPrice } from "@/lib/utils";
import { encodeInvoiceDraft, type InvoiceDraft } from "@/lib/invoice-draft";

// unit in dollars; the ids/image are carried from the original order items so a
// "Save to order" keeps each line tied to its catalog product (new custom lines
// leave them undefined).
type LineDraft = {
  name: string;
  qty: string;
  unit: string;
  partId?: string | null;
  sku?: string | null;
  imageUrl?: string | null;
};

/** The client's details as stored on the order — "Save to order" writes them back. */
export type ClientDraft = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
};

export type InvoiceInitial = {
  orderNumber: string;
  client: ClientDraft;
  /** A tracking label already exists — it carries the address it was made with. */
  hasTracking: boolean;
  paymentLabel: string;
  shippingDollars: string;
  discountDollars: string;
  taxDollars: string;
  lines: LineDraft[];
};

const toCents = (v: string) => Math.max(0, Math.round((parseFloat(v) || 0) * 100));

export function OrderInvoiceBuilder({ initial }: { initial: InvoiceInitial }) {
  const router = useRouter();
  const [lines, setLines] = useState<LineDraft[]>(initial.lines);
  const [shipping, setShipping] = useState(initial.shippingDollars);
  const [discount, setDiscount] = useState(initial.discountDollars);
  const [tax, setTax] = useState(initial.taxDollars);
  const [payment, setPayment] = useState(initial.paymentLabel);
  const [client, setClient] = useState<ClientDraft>(initial.client);
  const setField = (k: keyof ClientDraft) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setClient((c) => ({ ...c, [k]: e.target.value }));
  const clientChanged = (Object.keys(client) as (keyof ClientDraft)[]).some(
    (k) => client[k].trim() !== initial.client[k].trim(),
  );
  const [note, setNote] = useState("");

  const subtotalCents = useMemo(
    () => lines.reduce((s, l) => s + toCents(l.unit) * Math.max(0, parseInt(l.qty || "0", 10)), 0),
    [lines],
  );
  const totalCents = Math.max(0, subtotalCents + toCents(shipping) + toCents(tax) - toCents(discount));

  function setLine(i: number, patch: Partial<LineDraft>) {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }
  function addLine() {
    setLines((ls) => [...ls, { name: "", qty: "1", unit: "0.00" }]);
  }
  function removeLine(i: number) {
    setLines((ls) => ls.filter((_, idx) => idx !== i));
  }
  function reset() {
    setLines(initial.lines);
    setShipping(initial.shippingDollars);
    setDiscount(initial.discountDollars);
    setTax(initial.taxDollars);
    setPayment(initial.paymentLabel);
    setClient(initial.client);
    setNote("");
  }

  function build(): InvoiceDraft {
    return {
      orderNumber: initial.orderNumber,
      client: {
        name: `${client.firstName} ${client.lastName}`.trim(),
        email: client.email.trim(),
        phone: client.phone.trim(),
        line1: client.line1.trim(),
        line2: client.line2.trim(),
        city: client.city.trim(),
        state: client.state.trim(),
        postalCode: client.postalCode.trim(),
      },
      lines: lines
        .filter((l) => l.name.trim())
        .map((l) => ({
          name: l.name.trim(),
          qty: Math.max(0, parseInt(l.qty || "0", 10)),
          unitCents: toCents(l.unit),
        })),
      shippingCents: toCents(shipping),
      discountCents: toCents(discount),
      taxCents: toCents(tax),
      paymentLabel: payment.trim(),
      note: note.trim(),
    };
  }

  function openInvoice() {
    const url = `/api/admin/orders/${encodeURIComponent(initial.orderNumber)}/invoice?d=${encodeInvoiceDraft(build())}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const [sending, setSending] = useState(false);
  // Sends the invoice image + the "received & reserved" message straight into
  // the customer's chat thread.
  async function sendToCustomer() {
    setSending(true);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(initial.orderNumber)}/invoice/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ d: encodeInvoiceDraft(build()) }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "Couldn't send the invoice");
        return;
      }
      toast.success("Invoice sent to the customer's chat");
    } catch {
      toast.error("Couldn't send the invoice");
    } finally {
      setSending(false);
    }
  }

  const [saving, setSaving] = useState(false);
  // Persist the edits to the REAL order — items + totals — so the order, the
  // customer's /account/orders, and the paid receipt all show the new amount.
  async function saveToOrder() {
    const payload = {
      lines: lines
        .filter((l) => l.name.trim())
        .map((l) => ({
          name: l.name.trim(),
          qty: Math.max(0, parseInt(l.qty || "0", 10)),
          unitCents: toCents(l.unit),
          partId: l.partId ?? null,
          sku: l.sku ?? null,
          imageUrl: l.imageUrl ?? null,
        })),
      shippingCents: toCents(shipping),
      discountCents: toCents(discount),
      taxCents: toCents(tax),
      // Only when edited, so saving prices never rewrites an address it didn't touch.
      ...(clientChanged ? { contact: client } : {}),
    };
    if (payload.lines.length === 0) {
      toast.error("Add at least one line before saving");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(initial.orderNumber)}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "Couldn't save the order");
        return;
      }
      toast.success(
        clientChanged
          ? "Order updated — new total and client details saved"
          : "Order updated — the customer now sees the new total",
      );
      if (data.trackingStale) {
        toast.warning(
          "This order already has tracking with the old address — check the package label uses the new details.",
          { duration: 12000 },
        );
      }
      router.refresh();
    } catch {
      toast.error("Couldn't save the order");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Edit order &amp; invoice</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Edit line items or prices (e.g. after renegotiating), then{" "}
            <strong>Save to order</strong> — the order, the customer&rsquo;s receipt and their
            order page all update. Or just generate an image to send.
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-accent"
        >
          <RotateCcw className="size-3.5" /> Reset
        </button>
      </div>

      {/* Line items */}
      <div className="mt-4 space-y-2">
        <div className="hidden grid-cols-[1fr_64px_92px_92px_32px] gap-2 px-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:grid">
          <span>Item</span>
          <span className="text-center">Qty</span>
          <span className="text-right">Unit $</span>
          <span className="text-right">Amount</span>
          <span />
        </div>
        {lines.map((l, i) => {
          const amount = toCents(l.unit) * Math.max(0, parseInt(l.qty || "0", 10));
          return (
            <div
              key={i}
              className="grid grid-cols-[1fr_56px_80px] items-center gap-2 sm:grid-cols-[1fr_64px_92px_92px_32px]"
            >
              <Input
                value={l.name}
                onChange={(e) => setLine(i, { name: e.target.value })}
                placeholder="Product / description"
                className="h-9"
              />
              <Input
                value={l.qty}
                onChange={(e) => setLine(i, { qty: e.target.value.replace(/[^\d]/g, "") })}
                inputMode="numeric"
                className="h-9 text-center"
              />
              <Input
                value={l.unit}
                onChange={(e) => setLine(i, { unit: e.target.value.replace(/[^\d.]/g, "") })}
                inputMode="decimal"
                className="h-9 text-right"
              />
              <span className="hidden text-right text-sm font-semibold tabular-nums sm:block">
                {formatPrice(amount)}
              </span>
              <button
                type="button"
                onClick={() => removeLine(i)}
                aria-label="Remove item"
                className="hidden size-8 place-items-center rounded-md text-red-600 hover:bg-red-50 sm:grid"
              >
                <Trash2 className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => removeLine(i)}
                aria-label="Remove item"
                className="col-span-3 -mt-1 text-left text-[11px] font-semibold text-red-600 sm:hidden"
              >
                Remove
              </button>
            </div>
          );
        })}
        <Button type="button" variant="outline" size="sm" onClick={addLine} className="gap-1">
          <Plus className="size-4" /> Add item
        </Button>
      </div>

      {/* Adjustments */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="text-xs">Shipping ($)</Label>
          <Input value={shipping} onChange={(e) => setShipping(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" className="mt-1 h-9" />
        </div>
        <div>
          <Label className="text-xs">Discount ($)</Label>
          <Input value={discount} onChange={(e) => setDiscount(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" className="mt-1 h-9" />
        </div>
        <div>
          <Label className="text-xs">Tax ($)</Label>
          <Input value={tax} onChange={(e) => setTax(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" className="mt-1 h-9" />
        </div>
        <div>
          <Label className="text-xs">Payment method</Label>
          <Input value={payment} onChange={(e) => setPayment(e.target.value)} className="mt-1 h-9" />
        </div>
        <div className="sm:col-span-2">
          <Label className="text-xs">Note (optional)</Label>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Price matched" className="mt-1 h-9" />
        </div>
      </div>

      {/* Client */}
      <details className="mt-4 rounded-xl border" open={clientChanged || undefined}>
        <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold">
          Client &amp; shipping address{clientChanged ? " · edited" : ""}
        </summary>
        <div className="space-y-3 px-4 pb-4">
          <p className="text-xs text-muted-foreground">
            <strong>Save to order</strong> writes these onto the order: the order page, the
            customer&rsquo;s order page, the invoice and the chat inbox all use them.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">First name</Label><Input value={client.firstName} onChange={setField("firstName")} autoComplete="off" className="mt-1 h-9" /></div>
            <div><Label className="text-xs">Last name</Label><Input value={client.lastName} onChange={setField("lastName")} autoComplete="off" className="mt-1 h-9" /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label className="text-xs">Email</Label><Input value={client.email} onChange={setField("email")} type="email" autoComplete="off" className="mt-1 h-9" /></div>
            <div><Label className="text-xs">Phone</Label><Input value={client.phone} onChange={setField("phone")} inputMode="tel" autoComplete="off" className="mt-1 h-9" /></div>
          </div>
          <div><Label className="text-xs">Street address</Label><Input value={client.line1} onChange={setField("line1")} autoComplete="off" className="mt-1 h-9" /></div>
          <div><Label className="text-xs">Apt / suite (optional)</Label><Input value={client.line2} onChange={setField("line2")} autoComplete="off" className="mt-1 h-9" /></div>
          <div className="grid grid-cols-[1fr_72px_96px] gap-2 sm:gap-3">
            <div><Label className="text-xs">City</Label><Input value={client.city} onChange={setField("city")} autoComplete="off" className="mt-1 h-9" /></div>
            <div><Label className="text-xs">State</Label><Input value={client.state} onChange={setField("state")} maxLength={40} autoComplete="off" className="mt-1 h-9 uppercase" /></div>
            <div><Label className="text-xs">ZIP</Label><Input value={client.postalCode} onChange={setField("postalCode")} inputMode="numeric" autoComplete="off" className="mt-1 h-9" /></div>
          </div>
          {initial.hasTracking && clientChanged && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              This order already has tracking, made with the old address. After saving, make sure
              the package label uses the new details.
            </p>
          )}
        </div>
      </details>

      {/* Total + generate */}
      <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm">
          <span className="text-muted-foreground">Total due: </span>
          <span className="text-lg font-bold">{formatPrice(totalCents)}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={saveToOrder} disabled={saving} className="gap-2">
            <Save className="size-4" /> {saving ? "Saving…" : "Save to order"}
          </Button>
          <Button type="button" variant="outline" onClick={openInvoice} className="gap-2">
            <FileImage className="size-4" /> Preview image
          </Button>
          <Button type="button" variant="outline" onClick={sendToCustomer} disabled={sending} className="gap-2">
            <Send className="size-4" /> {sending ? "Sending…" : "Send to customer"}
          </Button>
        </div>
      </div>
    </div>
  );
}

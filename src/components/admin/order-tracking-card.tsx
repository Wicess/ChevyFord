"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, ExternalLink, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CARRIERS = ["UPS", "FedEx", "USPS", "DHL", "Freight"];

/** Public tracking page for the big carriers, so the owner can check it in one tap. */
function carrierUrl(carrier: string | null, n: string): string | null {
  const c = (carrier ?? "").toLowerCase();
  const q = encodeURIComponent(n);
  if (c.includes("ups")) return `https://www.ups.com/track?tracknum=${q}`;
  if (c.includes("fedex")) return `https://www.fedex.com/fedextrack/?trknbr=${q}`;
  if (c.includes("usps")) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${q}`;
  if (c.includes("dhl")) return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${q}`;
  return null;
}

/**
 * Shipment tracking. Parts ship on the owner's own carrier account, so this is
 * a manual carrier + number entry (saving it marks the order SHIPPED). Once
 * tracked it shows as a card with copy / open / remove.
 */
export function OrderTrackingCard({
  orderNumber,
  carrier,
  trackingNumber,
  trackingUrl,
  shippedAt,
}: {
  orderNumber: string;
  carrier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  shippedAt: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(!trackingNumber);
  const [c, setC] = useState(carrier ?? "UPS");
  const [n, setN] = useState(trackingNumber ?? "");
  const [copied, setCopied] = useState(false);

  function patch(body: Record<string, string>, msg: string) {
    start(async () => {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderNumber)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!data?.ok) {
        toast.error(data?.error ?? "Save failed");
        return;
      }
      toast.success(msg);
      router.refresh();
    });
  }

  const link = trackingNumber ? trackingUrl || carrierUrl(carrier, trackingNumber) : null;

  if (trackingNumber && !editing) {
    return (
      <div className="rounded-2xl border bg-card p-5">
        <h3 className="flex items-center gap-2 font-bold uppercase">
          <Truck className="size-4 text-brand-torch" /> Shipment tracking
        </h3>
        <div className="mt-3 rounded-xl bg-muted/50 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{carrier || "Carrier"}</p>
          <p className="mt-0.5 break-all font-mono text-sm font-semibold">{trackingNumber}</p>
          {shippedAt && (
            <p className="mt-1 text-[11px] text-muted-foreground">Shipped {new Date(shippedAt).toLocaleString("en-US")}</p>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={async () => {
              await navigator.clipboard.writeText(trackingNumber).catch(() => {});
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            }}
          >
            {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
            {copied ? "Copied" : "Copy"}
          </Button>
          {link && (
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <a href={link} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-3.5" /> Track
              </a>
            </Button>
          )}
          <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
            Edit
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            className="ml-auto text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            onClick={() => {
              if (confirm("Remove the tracking from this order?"))
                patch({ trackingNumber: "", carrier: "", trackingUrl: "" }, "Tracking removed");
            }}
          >
            Remove
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-dashed bg-card p-5">
      <h3 className="flex items-center gap-2 font-bold uppercase">
        <Truck className="size-4 text-muted-foreground" /> Shipment tracking
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {trackingNumber ? "Update the carrier or number." : "No tracking yet. Add it and the order is marked shipped."}
      </p>
      <div className="mt-3 space-y-3">
        <div>
          <Label>Carrier</Label>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {CARRIERS.map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setC(x)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  c === x ? "border-brand-torch bg-brand-torch text-white" : "hover:bg-accent"
                }`}
              >
                {x}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label htmlFor="trk">Tracking number</Label>
          <Input id="trk" value={n} onChange={(e) => setN(e.target.value)} placeholder="1Z…" className="mt-1 font-mono" />
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            className="flex-1"
            disabled={pending || !n.trim()}
            onClick={() => patch({ carrier: c, trackingNumber: n.trim() }, "Tracking saved — order marked shipped")}
          >
            {pending ? "Saving…" : "Save tracking"}
          </Button>
          {trackingNumber && (
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

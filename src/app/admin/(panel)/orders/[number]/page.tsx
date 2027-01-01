import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { PageHeader, StatusPill } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type InstructionSnapshot,
  RAIL_FROM_ENUM,
  railLabel,
  isManualRail,
  isCryptoRail,
} from "@/lib/payment-rails";
import { railConfig } from "@/lib/payment-methods";
import {
  confirmPaymentAction,
  updateStatusAction,
  setTrackingAction,
  messageInvoiceAction,
} from "../actions";
import { PaymentDetailsComposer } from "./payment-details-composer";

export const dynamic = "force-dynamic";

const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  await requirePath("/admin/orders");
  const { number } = await params;

  const order = await db.order.findUnique({
    where: { number },
    include: { items: true, payments: { orderBy: { createdAt: "desc" } } },
  });
  if (!order) notFound();

  const snap = order.paymentInstructions as InstructionSnapshot | null;
  const canConfirm = ["DETAILS_SENT", "PROOF_SUBMITTED"].includes(order.paymentDetailsState);

  // The manual rail the buyer chose (if any) + its saved config, used to
  // prefill the "send payment details" composer.
  const chosenRailKey = order.rail ? RAIL_FROM_ENUM[order.rail] ?? null : null;
  const chosenManualRail = chosenRailKey && isManualRail(chosenRailKey) ? chosenRailKey : null;
  const chosenCfg = chosenManualRail ? await railConfig(chosenManualRail) : null;
  const showComposer = !!chosenManualRail && order.paymentDetailsState !== "PAID";

  return (
    <div>
      <PageHeader
        title={`Order ${order.number}`}
        subtitle={order.createdAt.toLocaleString("en-US")}
        action={
          <Link href="/admin/orders" className="text-sm text-primary hover:underline">
            ← All orders
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <StatusPill status={order.paymentDetailsState} />
        <StatusPill status={order.status} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Items + totals */}
        <div className="lg:col-span-2">
          <div className="overflow-hidden rounded-lg border bg-card">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Item</th>
                  <th className="px-4 py-2.5 font-medium">Qty</th>
                  <th className="px-4 py-2.5 text-right font-medium">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {order.items.map((it) => (
                  <tr key={it.id}>
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{it.name}</div>
                      {it.sku ? (
                        <div className="text-xs text-muted-foreground">{it.sku}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">{it.quantity}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatPrice(it.priceCents * it.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 rounded-lg border bg-card p-4">
            <Field label="Subtotal" value={formatPrice(order.subtotalCents)} />
            {order.discountCents > 0 ? (
              <Field label="Discount" value={`−${formatPrice(order.discountCents)}`} />
            ) : null}
            <Field label="Shipping" value={formatPrice(order.shippingCents)} />
            {order.taxCents > 0 ? <Field label="Tax" value={formatPrice(order.taxCents)} /> : null}
            <div className="mt-2 flex justify-between border-t pt-2 text-base font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatPrice(order.totalCents)}</span>
            </div>
          </div>
        </div>

        {/* Right column: customer, payment, actions */}
        <div className="space-y-6">
          <div className="rounded-lg border bg-card p-4">
            <h2 className="mb-2 font-display text-sm uppercase tracking-wide">Customer</h2>
            <Field label="Email" value={order.email} />
            {order.phone ? <Field label="Phone" value={order.phone} /> : null}
            {order.shipFullName ? (
              <div className="mt-3 border-t pt-3 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">{order.shipFullName}</p>
                <p>{order.shipLine1}</p>
                {order.shipLine2 ? <p>{order.shipLine2}</p> : null}
                <p>
                  {order.shipCity}, {order.shipState} {order.shipPostal}
                </p>
              </div>
            ) : null}
          </div>

          {/* Invoice */}
          <div className="rounded-lg border bg-card p-4">
            <h2 className="mb-2 font-display text-sm uppercase tracking-wide">Invoice</h2>
            <p className="mb-3 text-xs text-muted-foreground">
              Sent to the customer&apos;s chat and email automatically at checkout. Re-send it here
              after edits, or if email was configured later.
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`/orders/${order.number}/invoice`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center rounded-md border px-3 text-sm hover:bg-accent"
              >
                Preview invoice
              </a>
              <form action={messageInvoiceAction}>
                <input type="hidden" name="number" value={order.number} />
                <Button type="submit" size="sm" variant="outline">
                  Message invoice to customer
                </Button>
              </form>
            </div>
          </div>

          {/* Payment */}
          <div className="rounded-lg border bg-card p-4">
            <h2 className="mb-2 font-display text-sm uppercase tracking-wide">Payment</h2>
            {snap ? (
              <>
                <Field label="Method" value={snap.label} />
                <Field label="Destination" value={snap.destination} />
                {snap.network ? <Field label="Network" value={snap.network} /> : null}
                <p className="mt-1 text-xs text-muted-foreground">
                  Details sent {new Date(snap.sentAt).toLocaleString("en-US")}.
                </p>
              </>
            ) : chosenManualRail ? (
              <p className="text-sm">
                Customer chose{" "}
                <span className="font-semibold text-foreground">{railLabel(chosenManualRail)}</span>
                {" — "}send them the details below.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">No payment method selected yet.</p>
            )}

            {showComposer && chosenManualRail ? (
              <PaymentDetailsComposer
                orderNumber={order.number}
                railLabel={railLabel(chosenManualRail)}
                isCrypto={isCryptoRail(chosenManualRail)}
                defaultDestination={chosenCfg?.destination ?? ""}
                defaultAccountName={chosenCfg?.accountName ?? ""}
                defaultNetwork={chosenCfg?.network ?? ""}
                defaultInstructions={chosenCfg?.instructions ?? ""}
                alreadySent={!!snap}
              />
            ) : null}

            {order.proofImageUrl ? (
              <div className="mt-3">
                <p className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">
                  Proof of payment
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <a href={order.proofImageUrl} target="_blank" rel="noopener noreferrer">
                  <img
                    src={order.proofImageUrl}
                    alt={`Payment proof for ${order.number}`}
                    className="max-h-64 w-full rounded-md border object-contain"
                  />
                </a>
              </div>
            ) : null}

            {canConfirm ? (
              <div className="mt-4 flex gap-2">
                <form action={confirmPaymentAction} className="flex-1">
                  <input type="hidden" name="number" value={order.number} />
                  <input type="hidden" name="decision" value="PAID" />
                  <Button type="submit" className="w-full">
                    Mark paid
                  </Button>
                </form>
                <form action={confirmPaymentAction} className="flex-1">
                  <input type="hidden" name="number" value={order.number} />
                  <input type="hidden" name="decision" value="REJECTED" />
                  <Button type="submit" variant="outline" className="w-full">
                    Reject
                  </Button>
                </form>
              </div>
            ) : order.paidAt ? (
              <p className="mt-3 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                Paid {order.paidAt.toLocaleDateString("en-US")}
              </p>
            ) : null}
          </div>

          {/* Fulfillment */}
          <div className="rounded-lg border bg-card p-4">
            <h2 className="mb-3 font-display text-sm uppercase tracking-wide">Fulfillment</h2>

            <form action={updateStatusAction} className="mb-4 space-y-2">
              <input type="hidden" name="number" value={order.number} />
              <Label htmlFor="status">Order status</Label>
              <div className="flex gap-2">
                <select
                  id="status"
                  name="status"
                  defaultValue={order.status}
                  className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.toLowerCase()}
                    </option>
                  ))}
                </select>
                <Button type="submit" variant="outline" size="sm">
                  Save
                </Button>
              </div>
            </form>

            <form action={setTrackingAction} className="space-y-2">
              <input type="hidden" name="number" value={order.number} />
              <Label htmlFor="carrier">Carrier</Label>
              <Input id="carrier" name="carrier" defaultValue={order.carrier ?? ""} placeholder="e.g. UPS" />
              <Label htmlFor="trackingNumber">Tracking number</Label>
              <Input
                id="trackingNumber"
                name="trackingNumber"
                defaultValue={order.trackingNumber ?? ""}
                placeholder="1Z…"
              />
              <Button type="submit" variant="outline" size="sm" className="w-full">
                Save tracking &amp; mark shipped
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { adminApi } from "@/lib/admin-api";
import { alertOwner } from "@/lib/alerts";
import { cancelReasonMessage, DEFAULT_CANCEL_REASON_KEY } from "@/lib/order-cancel-reasons";

/** Admin order pages are dynamic; the customer's account + order pages are
 *  what would otherwise show a stale status. */
function revalidateOrderSurfaces(number: string) {
  revalidatePath("/admin/orders", "page");
  revalidatePath(`/admin/orders/${number}`);
  revalidatePath("/account/orders", "page");
  revalidatePath(`/orders/${number}`);
}

const updateSchema = z.object({
  status: z
    .enum(["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"])
    .optional(),
  trackingNumber: z.string().trim().max(120).optional(),
  carrier: z.string().trim().max(60).optional(),
  trackingUrl: z.string().trim().max(500).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const gate = await adminApi("/admin/orders");
  if (gate instanceof NextResponse) return gate;
  const { number } = await params;
  const parsed = updateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid" }, { status: 422 });

  const current = await db.order.findUnique({
    where: { number },
    select: { id: true, number: true, totalCents: true, rail: true, paymentDetailsState: true, paidAt: true },
  });
  if (!current) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

  // Confirming an order means the money is in, so the payment side moves with
  // it — otherwise the customer's order page would keep asking them to pay for
  // an order the owner already confirmed. Moving back to Pending undoes only a
  // confirmation, never invents a details state.
  const s = parsed.data.status;
  const firstConfirmation = s === "CONFIRMED" && current.paymentDetailsState !== "PAID";
  const data: Record<string, unknown> = { ...parsed.data };
  // Blank tracking fields clear them (the "Remove tracking" path).
  for (const k of ["trackingNumber", "carrier", "trackingUrl"] as const) {
    if (parsed.data[k] !== undefined) data[k] = parsed.data[k] || null;
  }
  // Adding a tracking number ships the order; removing it takes that back.
  if (parsed.data.trackingNumber !== undefined && !s) {
    if (parsed.data.trackingNumber) {
      data.status = "SHIPPED";
      data.shippedAt = new Date();
      data.trackingCreatedAt = new Date();
    } else {
      data.shippedAt = null;
      data.trackingCreatedAt = null;
    }
  }
  if (s === "CONFIRMED" && firstConfirmation) {
    data.paymentDetailsState = "PAID";
    data.paidAt = current.paidAt ?? new Date();
    data.payments = {
      create: {
        rail: current.rail ?? "MANUAL_CASHAPP",
        amountCents: current.totalCents,
        note: "Confirmed by owner from the orders list",
      },
    };
  } else if (s === "REFUNDED") {
    data.refundedAt = new Date();
  } else if (s === "PENDING" && current.paymentDetailsState === "PAID") {
    data.paymentDetailsState = "DETAILS_SENT";
    data.paidAt = null;
  } else if (s === "SHIPPED") {
    data.shippedAt = new Date();
  } else if (s === "DELIVERED") {
    data.deliveredAt = new Date();
  } else if (s === "CANCELLED") {
    data.canceledAt = new Date();
  }

  const updated = await db.order.update({ where: { id: current.id }, data });
  revalidateOrderSurfaces(updated.number);
  if (firstConfirmation) {
    await alertOwner({
      title: `Order paid · ${updated.number}`,
      message: "Marked PAID. Generate tracking and ship.",
      tags: ["white_check_mark"],
      path: `/admin/orders/${updated.number}`,
    }).catch(() => {});
  }
  return NextResponse.json({ ok: true, data: { number: updated.number, status: updated.status } });
}

/**
 * "Delete" from the admin = soft-cancel with a preset reason. The buyer sees
 * WHY it was cancelled instead of finding it silently gone; hiddenFromStats
 * keeps it out of every list and total.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const gate = await adminApi("/admin/orders");
  if (gate instanceof NextResponse) return gate;
  const { number } = await params;
  const body = await req.json().catch(() => null);
  const reasonKey =
    (body && typeof body.reason === "string" && body.reason) || DEFAULT_CANCEL_REASON_KEY;

  const updated = await db.order
    .update({
      where: { number },
      data: {
        status: "CANCELLED",
        canceledAt: new Date(),
        cancellationReason: cancelReasonMessage(reasonKey),
        hiddenFromStats: true,
      },
      select: { number: true },
    })
    .catch(() => null);
  if (!updated) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

  revalidateOrderSurfaces(updated.number);
  return NextResponse.json({ ok: true });
}

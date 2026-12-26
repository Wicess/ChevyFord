"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { alertOwner } from "@/lib/alerts";

const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
] as const;

/** Owner confirms or rejects a manual payment. Mirrors the lifecycle in the
 *  /api/admin/orders/[number]/confirm route; both are gated by requireAdmin. */
export async function confirmPaymentAction(formData: FormData) {
  await requireAdmin();
  const number = String(formData.get("number") ?? "");
  const decision = z.enum(["PAID", "REJECTED"]).parse(formData.get("decision"));

  const order = await db.order.findUnique({
    where: { number },
    select: { id: true, number: true, totalCents: true, rail: true, paymentDetailsState: true },
  });
  if (!order) throw new Error("Order not found");
  if (order.paymentDetailsState === "PAID") return;

  if (decision === "PAID") {
    await db.order.update({
      where: { id: order.id },
      data: {
        paymentDetailsState: "PAID",
        status: "CONFIRMED",
        paidAt: new Date(),
        payments: {
          create: {
            rail: order.rail ?? "MANUAL_CASHAPP",
            amountCents: order.totalCents,
            note: "Manually confirmed by owner",
          },
        },
      },
    });
    await alertOwner({
      title: `Order paid · ${order.number}`,
      message: "Marked PAID. Generate tracking and ship.",
      tags: ["white_check_mark"],
    });
  } else {
    await db.order.update({
      where: { id: order.id },
      data: { paymentDetailsState: "REJECTED" },
    });
  }

  revalidatePath(`/admin/orders/${number}`);
  revalidatePath("/admin/orders");
}

/** Move an order through its fulfillment status. */
export async function updateStatusAction(formData: FormData) {
  await requireAdmin();
  const number = String(formData.get("number") ?? "");
  const status = z.enum(ORDER_STATUSES).parse(formData.get("status"));

  await db.order.update({ where: { number }, data: { status } });
  revalidatePath(`/admin/orders/${number}`);
  revalidatePath("/admin/orders");
}

/** Attach carrier + tracking number; marks the order SHIPPED. */
export async function setTrackingAction(formData: FormData) {
  await requireAdmin();
  const number = String(formData.get("number") ?? "");
  const carrier = String(formData.get("carrier") ?? "").trim() || null;
  const trackingNumber = String(formData.get("trackingNumber") ?? "").trim() || null;

  await db.order.update({
    where: { number },
    data: {
      carrier,
      trackingNumber,
      shippedAt: trackingNumber ? new Date() : null,
      status: trackingNumber ? "SHIPPED" : undefined,
    },
  });
  revalidatePath(`/admin/orders/${number}`);
}

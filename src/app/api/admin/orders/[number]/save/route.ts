import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { adminApi } from "@/lib/admin-api";
import { adminOrderContactSchema, contactData, syncBuyerName } from "@/lib/order-contact";

export const runtime = "nodejs";

/**
 * Persist the owner's edits to the REAL order (after a renegotiation), so the
 * order, the customer's order page and the paid receipt all show the new lines
 * and total — not just the invoice image. Lines are rewritten from the edited
 * rows; a line carried from the original order keeps its part link and photo,
 * a new custom line has no part (OrderItem.partId is optional).
 */
const lineSchema = z.object({
  name: z.string().trim().min(1).max(200),
  qty: z.number().int().min(0).max(100000),
  unitCents: z.number().int().min(0).max(100000000),
  partId: z.string().optional().nullable(),
  sku: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
});

const saveSchema = z.object({
  lines: z.array(lineSchema).min(1).max(100),
  shippingCents: z.number().int().min(0).max(100000000),
  discountCents: z.number().int().min(0).max(100000000),
  taxCents: z.number().int().min(0).max(100000000).optional(),
  contact: adminOrderContactSchema.optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const gate = await adminApi("/admin/orders");
  if (gate instanceof NextResponse) return gate;
  const { number } = await params;

  const parsed = saveSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const error = issue?.path[0] === "contact" ? issue.message : "Invalid order edit.";
    return NextResponse.json({ ok: false, error }, { status: 422 });
  }
  const { lines, shippingCents, discountCents, contact } = parsed.data;

  const order = await db.order.findUnique({
    where: { number },
    select: { id: true, number: true, trackingNumber: true, taxCents: true },
  });
  if (!order) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });

  // Only keep part links that still exist — a deleted part would fail the FK.
  const partIds = [...new Set(lines.map((l) => l.partId).filter((x): x is string => !!x))];
  const live = new Set(
    partIds.length
      ? (await db.part.findMany({ where: { id: { in: partIds } }, select: { id: true } })).map((p) => p.id)
      : [],
  );

  const taxCents = parsed.data.taxCents ?? order.taxCents;
  const subtotalCents = lines.reduce((s, l) => s + l.unitCents * l.qty, 0);
  const totalCents = Math.max(0, subtotalCents + shippingCents + taxCents - discountCents);

  await db.$transaction(async (tx) => {
    await tx.orderItem.deleteMany({ where: { orderId: order.id } });
    await tx.orderItem.createMany({
      data: lines.map((l) => ({
        orderId: order.id,
        partId: l.partId && live.has(l.partId) ? l.partId : null,
        name: l.name,
        sku: l.sku ?? null,
        quantity: l.qty,
        priceCents: l.unitCents,
        imageUrl: l.imageUrl ?? null,
      })),
    });
    await tx.order.update({
      where: { id: order.id },
      data: {
        subtotalCents,
        shippingCents,
        discountCents,
        taxCents,
        totalCents,
        ...(contact ? contactData(contact) : {}),
      },
    });
  });

  // The chat inbox shows the corrected name too.
  if (contact) await syncBuyerName(order.number);

  revalidatePath("/admin/orders", "page");
  revalidatePath(`/admin/orders/${order.number}`);
  revalidatePath("/account/orders", "page");
  revalidatePath(`/orders/${order.number}`);

  // A label already made carries the old address; say so.
  return NextResponse.json({ ok: true, totalCents, trackingStale: Boolean(contact && order.trackingNumber) });
}

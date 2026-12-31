import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { alertOwner } from "@/lib/alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Owner confirms (or rejects) a manual payment, driving the lifecycle
 * AWAITING_DETAILS → DETAILS_SENT → PROOF_SUBMITTED → PAID | REJECTED.
 *
 * Gated by requireAdmin() (Auth.js v5 session). The admin order-detail UI calls
 * the equivalent server action (orders/actions.ts); this route exists for
 * programmatic/automation use and shares the same guard.
 */
const schema = z.object({ decision: z.enum(["PAID", "REJECTED"]) });

export async function POST(req: NextRequest, ctx: { params: Promise<{ number: string }> }) {
  const { number } = await ctx.params;

  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "decision must be PAID or REJECTED" }, { status: 400 });
  }
  const { decision } = parsed.data;

  const order = await db.order.findUnique({
    where: { number },
    select: { id: true, number: true, totalCents: true, rail: true },
  });
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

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
      message: `Marked PAID. Generate tracking and ship.`,
      tags: ["white_check_mark"],
      path: `/admin/orders/${order.number}`,
    });
  } else {
    await db.order.update({
      where: { id: order.id },
      data: { paymentDetailsState: "REJECTED" },
    });
  }

  return NextResponse.json({ ok: true, decision });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { alertOwner } from "@/lib/alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Owner confirms (or rejects) a manual payment.
 *
 * TEMPORARY guard: a bearer token equal to ADMIN_PASSWORD. This exists so the
 * manual-rail lifecycle (AWAITING_DETAILS → DETAILS_SENT → PROOF_SUBMITTED →
 * PAID | REJECTED) can complete end-to-end now. Step 20 replaces this with the
 * full Auth.js v5 RBAC admin, at which point this route moves behind
 * requireAdmin() and the token check is removed.
 */
const schema = z.object({ decision: z.enum(["PAID", "REJECTED"]) });

export async function POST(req: NextRequest, ctx: { params: Promise<{ number: string }> }) {
  const { number } = await ctx.params;

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!env.ADMIN_PASSWORD || token !== env.ADMIN_PASSWORD) {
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
    });
  } else {
    await db.order.update({
      where: { id: order.id },
      data: { paymentDetailsState: "REJECTED" },
    });
  }

  return NextResponse.json({ ok: true, decision });
}

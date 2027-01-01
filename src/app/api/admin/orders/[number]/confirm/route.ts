import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/auth";
import { markOrderPaid, rejectOrderPayment } from "@/lib/order-payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Owner confirms (or rejects) a manual payment, driving the lifecycle
 * AWAITING_DETAILS → DETAILS_SENT → PROOF_SUBMITTED → PAID | REJECTED.
 *
 * Gated by requireAdmin() (Auth.js v5 session). The admin order-detail UI calls
 * the shared lib/order-payment helpers (same as the payment panel); this route exists for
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

  const r = decision === "PAID" ? await markOrderPaid(number) : await rejectOrderPayment(number);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ ok: true, decision });
}

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/auth";
import { postPaymentDetails } from "@/lib/order-payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  // The owner types the handle / $cashtag / email / wallet address to pay.
  destination: z.string().trim().min(1).max(400),
  accountName: z.string().trim().max(160).optional(),
  network: z.string().trim().max(160).optional(),
  // Optional override; blank → auto-filled from the chosen rail's template.
  instructions: z.string().trim().max(4000).optional(),
});

/** Owner sends the payment details for the buyer's chosen rail — see
 *  lib/order-payment → postPaymentDetails. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ number: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const { number } = await ctx.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Enter the payment details." }, { status: 422 });
  }
  const r = await postPaymentDetails(number, parsed.data);
  if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: r.status });
  return NextResponse.json({ ok: true, snapshot: r.snapshot, isCrypto: r.isCrypto });
}

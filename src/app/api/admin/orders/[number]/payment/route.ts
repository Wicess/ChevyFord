import { NextResponse } from "next/server";
import { z } from "zod";
import { adminApi } from "@/lib/admin-api";
import { markOrderPaid, postPaymentDetails, rejectOrderPayment } from "@/lib/order-payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("post-details"),
    destination: z.string().trim().min(1).max(400),
    accountName: z.string().trim().max(160).optional(),
    network: z.string().trim().max(160).optional(),
    instructions: z.string().trim().max(4000).optional(),
    qrUrl: z.string().trim().url().max(1000).optional(),
  }),
  z.object({ action: z.literal("mark-paid") }),
  z.object({ action: z.literal("reject") }),
]);

/** The admin payment panel: post details, mark paid, or reject the proof. */
export async function POST(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const gate = await adminApi("/admin/orders");
  if (gate instanceof NextResponse) return gate;
  const { number } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Enter the payment details." }, { status: 422 });

  const body = parsed.data;
  const r =
    body.action === "post-details"
      ? await postPaymentDetails(number, body)
      : body.action === "mark-paid"
        ? await markOrderPaid(number)
        : await rejectOrderPayment(number);
  if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: r.status });
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { uploadObject } from "@/lib/r2";
import { alertOwner } from "@/lib/alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 12 * 1024 * 1024; // 12 MB raw upload cap

export async function POST(req: NextRequest, ctx: { params: Promise<{ number: string }> }) {
  const { number } = await ctx.params;

  const order = await db.order.findUnique({
    where: { number },
    select: { id: true, number: true, totalCents: true, paymentDetailsState: true },
  });
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.paymentDetailsState === "PAID") {
    return NextResponse.json({ error: "This order is already paid." }, { status: 409 });
  }

  // R2 must be configured to accept uploads; degrade clearly if not.
  if (!env.R2_ACCESS_KEY_ID || !env.R2_BUCKET) {
    return NextResponse.json(
      { error: "Uploads aren't available right now — please email your receipt." },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Attach a screenshot of your payment." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image must be under 12 MB." },
      { status: 400 },
    );
  }

  let webp: Buffer;
  try {
    const input = Buffer.from(await file.arrayBuffer());
    webp = await sharp(input)
      .rotate()
      .resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    return NextResponse.json(
      { error: "That file isn't a readable image." },
      { status: 400 },
    );
  }

  // Unguessable key: order number + random. Proofs carry payment info, so the
  // path is never derived from the order number alone.
  const key = `proofs/${order.number}-${randomBytes(6).toString("hex")}.webp`;
  const { publicUrl } = await uploadObject({
    key,
    body: webp,
    contentType: "image/webp",
    cacheControl: "private, max-age=0, no-store",
  });

  await db.order.update({
    where: { id: order.id },
    data: { proofImageUrl: publicUrl, paymentDetailsState: "PROOF_SUBMITTED" },
  });

  await alertOwner({
    title: `Proof submitted · ${order.number}`,
    message: `Payment proof uploaded. Review and confirm in the admin to mark paid and ship.`,
    tags: ["receipt"],
    path: `/admin/orders/${order.number}`,
  });

  return NextResponse.json({ ok: true });
}

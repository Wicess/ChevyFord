import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminApi } from "@/lib/admin-api";

export const runtime = "nodejs";

/** Download the buyer's payment screenshot with a real filename (?i=index). */
export async function GET(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const gate = await adminApi("/admin/orders");
  if (gate instanceof NextResponse) return gate;
  const { number } = await params;
  const order = await db.order.findUnique({
    where: { number },
    select: { number: true, proofImageUrl: true, paymentProofUrls: true },
  });
  const shots = order?.paymentProofUrls?.length
    ? order.paymentProofUrls
    : order?.proofImageUrl
      ? [order.proofImageUrl]
      : [];
  const i = Math.max(0, Number(new URL(req.url).searchParams.get("i") ?? 0) || 0);
  const url = shots[i];
  if (!order || !url) return NextResponse.json({ ok: false, error: "No proof on this order" }, { status: 404 });

  const res = await fetch(url).catch(() => null);
  if (!res?.ok) return NextResponse.redirect(url);
  const type = res.headers.get("content-type") ?? "image/jpeg";
  const ext = type.split("/")[1]?.split(";")[0] || "jpg";
  return new NextResponse(res.body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="proof-${order.number}${shots.length > 1 ? `-${i + 1}` : ""}.${ext}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

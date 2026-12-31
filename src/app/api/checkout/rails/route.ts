import { NextRequest, NextResponse } from "next/server";
import { offeredRailsForSubtotal } from "@/lib/payment-methods";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Payment rails offered for a given cart subtotal, so the checkout page can show the
 * method picker inline (WHAM-style) before the order is created. Mirrors exactly what the
 * order page computes server-side via `offeredRailsForSubtotal`. No order minimums — every
 * enabled, configured rail is offered at any subtotal.
 */
export async function GET(req: NextRequest) {
  const raw = Number(req.nextUrl.searchParams.get("subtotal") ?? "0");
  const subtotal = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  const rails = await offeredRailsForSubtotal(subtotal);
  return NextResponse.json({ rails });
}

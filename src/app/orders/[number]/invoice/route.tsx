import { NextResponse } from "next/server";
import { loadInvoiceOrder, renderInvoice } from "@/lib/invoice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * On-demand invoice PNG for an order, addressed by its (unguessable-ish) order
 * number — same public-by-number model as the order page, and under /orders/
 * which robots.txt disallows, so it is never indexed. Regenerated each request;
 * no storage needed.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ number: string }> }) {
  const { number } = await ctx.params;
  const order = await loadInvoiceOrder(number);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  return renderInvoice(order);
}

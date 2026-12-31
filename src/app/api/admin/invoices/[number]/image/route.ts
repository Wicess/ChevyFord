import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { renderInvoice, type InvoiceOrder } from "@/lib/invoice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin-only PNG of a saved invoice, rendered on demand via the shared renderer. */
export async function GET(_req: Request, ctx: { params: Promise<{ number: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { number } = await ctx.params;
  const inv = await db.savedInvoice.findUnique({ where: { number } });
  if (!inv) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  const raw = inv.data as unknown as InvoiceOrder;
  const order: InvoiceOrder = { ...raw, createdAt: new Date(raw.createdAt) };
  return renderInvoice(order);
}

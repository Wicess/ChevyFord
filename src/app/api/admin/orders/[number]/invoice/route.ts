import { NextResponse } from "next/server";
import { adminApi } from "@/lib/admin-api";
import { renderInvoice } from "@/lib/invoice";
import { decodeInvoiceDraft } from "@/lib/invoice-draft";
import { draftToInvoiceOrder } from "@/lib/order-invoice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Preview PNG of the admin's edited invoice (?d=<encoded draft>). Changes nothing. */
export async function GET(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const gate = await adminApi("/admin/orders");
  if (gate instanceof NextResponse) return gate;
  const { number } = await params;
  const d = new URL(req.url).searchParams.get("d");
  const draft = d ? decodeInvoiceDraft(d) : null;
  if (!draft) return NextResponse.json({ ok: false, error: "Invalid invoice data" }, { status: 400 });
  const inv = await draftToInvoiceOrder(number, draft);
  if (!inv) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
  return renderInvoice(inv);
}

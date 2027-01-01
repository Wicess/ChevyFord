import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminApi } from "@/lib/admin-api";
import { normalizeInvoice } from "@/lib/invoice-doc";
import { invoiceDownload, renderInvoiceDoc } from "@/lib/invoice-doc-render";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET [?download=1] — a saved invoice as a PNG, rendered from its stored data. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await adminApi("/admin/invoices");
  if (gate instanceof NextResponse) return gate;
  const { id } = await params;
  const row = await db.savedInvoice.findUnique({ where: { id }, select: { data: true } });
  const data = row ? normalizeInvoice(row.data) : null;
  if (!data) return new Response("Not found", { status: 404 });
  const img = renderInvoiceDoc(data);
  return new URL(req.url).searchParams.get("download") === "1" ? invoiceDownload(img, data.orderNumber) : img;
}

/** DELETE — remove it from the saved list. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await adminApi("/admin/invoices");
  if (gate instanceof NextResponse) return gate;
  const { id } = await params;
  await db.savedInvoice.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}

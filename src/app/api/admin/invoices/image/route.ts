import { NextResponse } from "next/server";
import { adminApi } from "@/lib/admin-api";
import { decodeInvoice } from "@/lib/invoice-doc";
import { invoiceDownload, renderInvoiceDoc } from "@/lib/invoice-doc-render";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET ?d=<encoded>[&download=1] — a standalone invoice as a PNG. */
export async function GET(req: Request) {
  const gate = await adminApi("/admin/invoices");
  if (gate instanceof NextResponse) return gate;
  const url = new URL(req.url);
  const raw = url.searchParams.get("d");
  const data = raw ? decodeInvoice(raw) : null;
  if (!data) return new Response("Invalid invoice data", { status: 400 });
  const img = renderInvoiceDoc(data);
  return url.searchParams.get("download") === "1" ? invoiceDownload(img, data.orderNumber) : img;
}

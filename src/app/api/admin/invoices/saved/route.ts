import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { adminApi } from "@/lib/admin-api";
import { decodeInvoice, invoiceTotalCents } from "@/lib/invoice-doc";

export const dynamic = "force-dynamic";

/** POST { d } — keep an invoice to download again. Same number → updated in place. */
export async function POST(req: Request) {
  const gate = await adminApi("/admin/invoices");
  if (gate instanceof NextResponse) return gate;
  const body = (await req.json().catch(() => null)) as { d?: unknown } | null;
  const data = typeof body?.d === "string" ? decodeInvoice(body.d) : null;
  if (!data || data.lines.length === 0) {
    return NextResponse.json({ ok: false, error: "Add at least one item first" }, { status: 400 });
  }
  const fields = {
    clientName: data.client.name || data.client.email || "Unnamed client",
    clientEmail: data.client.email || null,
    totalCents: invoiceTotalCents(data),
    data: data as unknown as Prisma.InputJsonValue,
  };
  const row = await db.savedInvoice.upsert({
    where: { number: data.orderNumber },
    update: fields,
    create: { number: data.orderNumber, ...fields },
    select: { id: true },
  });
  return NextResponse.json({ ok: true, id: row.id });
}

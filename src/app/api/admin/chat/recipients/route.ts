import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminApi } from "@/lib/admin-api";

export const dynamic = "force-dynamic";

/**
 * People the owner can start a conversation with — the Customer directory
 * (anyone who ordered or wrote in). Existing threads are flagged so the
 * composer says "continue" rather than "start".
 */
export async function GET(req: Request) {
  const gate = await adminApi("/admin/chat");
  if (gate instanceof NextResponse) return gate;
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  const customers = await db.customer.findMany({
    where: q
      ? {
          OR: [
            { email: { contains: q, mode: "insensitive" } },
            { name: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
          ],
        }
      : {},
    orderBy: [{ lastOrderAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    take: 40,
    select: { email: true, name: true, phone: true, orderCount: true, totalSpentCents: true, lastOrderAt: true },
  });
  const emails = customers.map((c) => c.email);
  const existing = emails.length
    ? await db.chatThread.findMany({ where: { email: { in: emails } }, select: { email: true, publicId: true } })
    : [];
  const byEmail = new Map(existing.map((t) => [t.email ?? "", t.publicId]));
  return NextResponse.json(
    {
      ok: true,
      recipients: customers.map((c) => ({
        ...c,
        lastOrderAt: c.lastOrderAt?.toISOString() ?? null,
        threadId: byEmail.get(c.email) ?? null,
        publicId: byEmail.get(c.email) ?? null,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

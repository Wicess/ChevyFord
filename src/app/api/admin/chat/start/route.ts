import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { adminApi } from "@/lib/admin-api";
import { adminPostToThread, getOrCreateThread } from "@/lib/chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  body: z.string().trim().min(1).max(4000),
});

/**
 * Owner starts (or continues) a conversation with a specific customer. Reuses
 * the thread that person already has (identity resolution is lib/chat's, email
 * first), so messaging from their profile lands in the SAME conversation they
 * see in the widget — never a parallel one. Delivery goes through the same path
 * as an inbox reply, so push/unread behave identically.
 */
export async function POST(req: Request) {
  const gate = await adminApi("/admin/chat");
  if (gate instanceof NextResponse) return gate;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Write a message first." }, { status: 422 });
  const { email, body } = parsed.data;

  // Borrow the person's most recent device so a first owner-initiated message
  // can still reach them on the device they browse with.
  const visitor = await db.visitor.findFirst({
    where: { email },
    orderBy: { lastSeenAt: "desc" },
    select: { sessionId: true },
  });
  const customer = await db.customer.findUnique({ where: { email }, select: { name: true } });
  const thread = await getOrCreateThread(
    { sessionId: visitor?.sessionId ?? null, userId: null, email, name: customer?.name ?? null },
    { email, name: customer?.name ?? null },
  );
  const res = await adminPostToThread(thread.publicId, { body });
  if (!res.ok) return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, threadId: thread.publicId, publicId: thread.publicId });
}

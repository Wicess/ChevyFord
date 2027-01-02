import { NextResponse } from "next/server";
import { z } from "zod";
import { recordCustomerEngage } from "@/lib/chat";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  messageId: z.string().min(1).max(64),
  kind: z.enum(["copy", "link"]),
});

/**
 * Customer chat reports a copy / link open out of a shop message so the owner's
 * inbox can recolor it (WHAM parity). Best-effort: never an error the customer
 * sees, and at most one write per message+kind (see recordCustomerEngage).
 */
export async function POST(req: Request) {
  const limit = await enforceRateLimit({ name: "chat-engage", identifier: await getClientIp(), requests: 30, window: "1 m" });
  if (!limit.success) return NextResponse.json({ ok: true });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    await recordCustomerEngage(parsed.data.messageId, parsed.data.kind);
  } catch {
    /* best-effort */
  }
  return NextResponse.json({ ok: true });
}

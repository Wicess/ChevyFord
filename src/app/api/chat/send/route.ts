import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendCustomerMessage } from "@/lib/chat";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  body: z.string().min(1).max(4000),
  email: z.string().email().optional().or(z.literal("")),
  name: z.string().max(80).optional(),
});

export async function POST(req: NextRequest) {
  // Light anti-spam: 20 messages / minute per IP (no-op without Upstash).
  const ip = await getClientIp().catch(() => "unknown");
  const limit = await enforceRateLimit({
    name: "chat-send",
    identifier: `ip:${ip}`,
    requests: 20,
    window: "1 m",
  });
  if (!limit.success) {
    return NextResponse.json({ error: "Slow down a moment." }, { status: 429 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  const { publicId } = await sendCustomerMessage({
    body: parsed.data.body,
    email: parsed.data.email || null,
    name: parsed.data.name || null,
  });
  return NextResponse.json({ ok: true, publicId });
}

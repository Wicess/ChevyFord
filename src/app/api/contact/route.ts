import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { sendCustomerMessage } from "@/lib/chat";
import { sendContactEmails } from "@/lib/email";
import { upsertCustomerFromContact } from "@/lib/customers";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().email(),
  subject: z.string().trim().max(120).optional(),
  message: z.string().trim().min(1).max(4000),
});

/**
 * Contact form → the chat system. Routing a contact message through
 * sendCustomerMessage means it lands in the same per-person thread as any live
 * chat (unified by email), shows up in the admin inbox, and fires an owner
 * alert — no separate "contact" silo to monitor.
 */
export async function POST(req: NextRequest) {
  const ip = await getClientIp().catch(() => "unknown");
  const limit = await enforceRateLimit({
    name: "contact",
    identifier: `ip:${ip}`,
    requests: 6,
    window: "10 m",
  });
  if (!limit.success) {
    return NextResponse.json({ error: "Please wait a bit before sending again." }, { status: 429 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please fill in your name, email and message." }, { status: 400 });
  }
  const { name, email, subject, message } = parsed.data;

  const body = subject ? `[${subject}]\n${message}` : message;
  await sendCustomerMessage({ body, email, name });
  // Someone who writes in is a lead worth keeping in the CRM (never touches order counts).
  await upsertCustomerFromContact({ email, name }).catch(() => {});

  // Also email the sender an acknowledgement and notify the owner. Non-blocking;
  // no-ops until Resend is configured. The chat/admin-inbox path above always
  // works, so email is purely additive.
  after(async () => {
    await sendContactEmails({ name, email, subject, message });
  });

  return NextResponse.json({ ok: true });
}

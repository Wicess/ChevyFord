import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { uploadObject } from "@/lib/r2";
import { resolveIdentity, findThreadPublicId } from "@/lib/chat";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Small enough that a phone upload finishes on mobile data. */
const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "application/pdf",
]);

/**
 * Chat attachment upload, used by BOTH sides. Anyone may upload (a customer must
 * be able to send a payment screenshot without an account) — the guard rails are
 * the type allowlist, the size cap and a rate limit, not auth. Admins skip the
 * rate limit. Returns a URL only; the caller posts the message with it attached,
 * so a failed upload never strands an empty message.
 */
export async function POST(req: Request) {
  const session = await auth().catch(() => null);
  const isAdmin = ["ADMIN", "SUPERADMIN", "STAFF"].includes(session?.user?.role ?? "");

  if (!isAdmin) {
    const ip = await getClientIp().catch(() => "unknown");
    const limit = await enforceRateLimit({
      name: "chat-upload",
      identifier: `ip:${ip}`,
      requests: 12,
      window: "10 m",
    });
    if (!limit.success) {
      return NextResponse.json({ ok: false, error: "Too many uploads. Try again shortly." }, { status: 429 });
    }
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "No file" }, { status: 422 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: "File is larger than 8MB" }, { status: 413 });
  }
  const type = (file.type || "").toLowerCase();
  if (!ALLOWED.has(type)) {
    return NextResponse.json({ ok: false, error: "Images or PDF only" }, { status: 415 });
  }

  // Scope the key to a thread so attachments are traceable to a conversation.
  let threadKey = "admin";
  if (!isAdmin) {
    const pid = await findThreadPublicId(await resolveIdentity());
    if (pid) threadKey = pid;
  } else {
    const t = form?.get("threadPublicId");
    if (typeof t === "string" && t.trim()) threadKey = t.trim().slice(0, 24);
  }

  const safeName = (file.name || "upload").toLowerCase().replace(/[^a-z0-9.\-_]/g, "-").slice(-60);
  const key = `chat/${threadKey}/${Date.now().toString(36)}-${safeName}`;

  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const { publicUrl } = await uploadObject({ key, body: buf, contentType: type });
    return NextResponse.json({
      ok: true,
      url: publicUrl,
      type,
      name: file.name?.slice(0, 200) ?? safeName,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Upload failed — attachments aren't available right now." }, { status: 503 });
  }
}

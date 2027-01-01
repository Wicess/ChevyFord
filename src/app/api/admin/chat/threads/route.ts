import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { adminApi } from "@/lib/admin-api";
import { listAdminThreads } from "@/lib/chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin inbox thread list. `?q=` searches name/email/code/message; `?closed=1`
 *  includes muted/closed threads; `?before=<iso>` pages back to older ones. */
export async function GET(req: NextRequest) {
  const gate = await adminApi("/admin/chat");
  if (gate instanceof NextResponse) return gate;
  const url = new URL(req.url);
  const query = url.searchParams.get("q") ?? undefined;
  const includeMuted = url.searchParams.get("closed") === "1";
  const beforeRaw = url.searchParams.get("before");
  const { threads, hasMore } = await listAdminThreads({
    query,
    includeMuted,
    before: beforeRaw ? new Date(beforeRaw) : null,
  });
  return NextResponse.json({ threads, hasMore }, { headers: { "Cache-Control": "no-store" } });
}

/** Bulk-delete conversations (the inbox multi-select). Hard delete, cascading to
 *  messages, same as deleting one; capped so a crafted request can't ask for an
 *  unbounded list. */
export async function DELETE(req: NextRequest) {
  const gate = await adminApi("/admin/chat");
  if (gate instanceof NextResponse) return gate;
  const body = (await req.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids)
    ? body.ids.filter((x): x is string => typeof x === "string" && x.length > 0).slice(0, 200)
    : [];
  if (ids.length === 0) return NextResponse.json({ ok: false, error: "No conversations selected" }, { status: 400 });
  const res = await db.chatThread.deleteMany({ where: { publicId: { in: ids } } }).catch(() => ({ count: 0 }));
  return NextResponse.json({ ok: true, deleted: res.count });
}

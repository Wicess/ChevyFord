import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/auth";
import { listAdminThreads } from "@/lib/chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin inbox thread list. `?q=` searches name/email/code/message; `?closed=1`
 *  includes muted/closed threads. */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const url = new URL(req.url);
  const query = url.searchParams.get("q") ?? undefined;
  const includeMuted = url.searchParams.get("closed") === "1";
  const threads = await listAdminThreads({ query, includeMuted });
  return NextResponse.json({ threads });
}

import { NextResponse } from "next/server";
import { getCustomerUnread } from "@/lib/chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Non-mutating unread probe for the chat widget's auto-open-on-return check.
 *  Does NOT mark messages read (that only happens when the panel polls). */
export async function GET() {
  const result = await getCustomerUnread();
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}

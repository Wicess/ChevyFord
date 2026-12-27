import { NextResponse } from "next/server";
import { pollCustomerThread } from "@/lib/chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const result = await pollCustomerThread();
  return NextResponse.json(result);
}

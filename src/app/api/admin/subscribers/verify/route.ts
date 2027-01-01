import { NextResponse } from "next/server";
import { requirePath } from "@/lib/admin-guard";
import { pushConfigured, verifyAllSubscriptions } from "@/lib/webpush";

/**
 * Silent probe to every active (non-Apple) subscription; 404/410 rows are
 * deactivated and their installs marked uninstalled. See verifyAllSubscriptions
 * for why iPhones are skipped.
 */
export async function POST() {
  await requirePath("/admin/pwa");
  if (!pushConfigured()) {
    return NextResponse.json({ ok: false, error: "Push is not configured (set the VAPID keys)" }, { status: 400 });
  }
  const result = await verifyAllSubscriptions();
  return NextResponse.json({ ok: true, data: result });
}

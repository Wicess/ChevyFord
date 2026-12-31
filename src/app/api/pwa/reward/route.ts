import { NextResponse } from "next/server";
import { getPwaReward } from "@/lib/pwa-reward.server";
import { PWA_APP_DISCOUNT_CODE } from "@/lib/pwa-reward";

export const runtime = "nodejs";

/** Public, cacheable read of the app-install reward config, for the client
 *  install prompts / iOS guide. The value is itself cached+tagged server-side
 *  (getPwaReward), so this never wakes Neon on a cache hit. */
export async function GET() {
  const reward = await getPwaReward();
  return NextResponse.json(
    { ...reward, code: PWA_APP_DISCOUNT_CODE },
    { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } },
  );
}

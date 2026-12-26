import { env } from "@/lib/env";

export const dynamic = "force-static";

/**
 * Serves the IndexNow key as the `keyLocation` the ping references. Returns 404
 * until a key is configured, so there's never an empty/invalid key file.
 */
export function GET() {
  const key = env.INDEXNOW_KEY;
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

import "server-only";
import { env } from "@/lib/env";
import { SITE_URL, SITE_DOMAIN } from "@/lib/constants";

/**
 * IndexNow — instantly tells Bing/Yandex/Seznam (and, via shared protocol,
 * others) that URLs changed, so new or updated pages are crawled sooner.
 * No-ops without INDEXNOW_KEY, so the app runs without it. Best-effort: a down
 * endpoint must never fail the publish that triggered it.
 *
 * The key is served at /indexnow.txt (the `keyLocation`), so the key value need
 * not be the filename.
 */
export async function pingIndexNow(urls: string | string[]): Promise<void> {
  const key = env.INDEXNOW_KEY;
  if (!key) return;
  const list = (Array.isArray(urls) ? urls : [urls])
    .map((u) => (u.startsWith("http") ? u : `${SITE_URL}${u}`))
    .slice(0, 10_000);
  if (!list.length) return;

  try {
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: SITE_DOMAIN,
        key,
        keyLocation: `${SITE_URL}/indexnow.txt`,
        urlList: list,
      }),
    });
  } catch {
    // best-effort
  }
}

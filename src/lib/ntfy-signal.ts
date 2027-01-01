import "server-only";

/**
 * Content-free "something changed" pings over ntfy.sh — the realtime backbone
 * for chat (ported from WHAM's lib/ntfy.ts).
 *
 * A browser holds ONE EventSource to an HMAC-derived topic (see lib/chat.ts)
 * and asks our server for messages only when a ping lands — so an idle tab
 * never touches Vercel or Neon (the cost rule). The body is a bare "1": the
 * topic is the only identifier and it's an HMAC nobody can derive without
 * AUTH_SECRET, so a leaked ping reveals only "something happened somewhere".
 *
 * Always ntfy.sh (never NTFY_SERVER): the storefront CSP allowlists only
 * https://ntfy.sh in connect-src and the browser subscribes anonymously.
 * NTFY_TOKEN, when set, makes the publish count against the owner's ntfy
 * account rather than the shared IP limits of a serverless egress address.
 *
 * Never throws — a lost ping is covered by each widget's slow safety poll.
 */
export async function publishNtfySignal(topic: string, timeoutMs = 2500): Promise<void> {
  if (!topic) return;
  const token = process.env.NTFY_TOKEN?.trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const publish = (auth?: string) =>
    fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain",
        ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      },
      body: "1",
      signal: controller.signal,
    });
  try {
    const res = await publish(token);
    // A token scoped to other topics (or revoked) must not cost the ping.
    if (token && (res.status === 401 || res.status === 403)) await publish();
  } catch {
    /* best-effort — the widget's safety poll catches a lost ping */
  } finally {
    clearTimeout(timer);
  }
}

import { requireAdmin } from "@/auth";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A part video can take a while to stream through.
export const maxDuration = 60;

/** Only our own bucket — this must never become an open download proxy. */
function allowed(u: URL): boolean {
  if (u.protocol !== "https:") return false;
  if (/^pub-[a-z0-9]+\.r2\.dev$/.test(u.host)) return true;
  if (!env.R2_PUBLIC_URL) return false;
  try {
    return u.host === new URL(env.R2_PUBLIC_URL).host;
  } catch {
    return false;
  }
}

/**
 * GET /api/admin/media/download?u=<R2 file URL>&name=<file name>
 *
 * Downloads a part photo or video at full quality. Uploads go to R2
 * untouched (no resizing or re-encoding), so the stored file IS the original,
 * and it's passed through byte for byte. The route exists because browsers
 * ignore `<a download>` on another origin — a direct link would just open the
 * file — so it's served from our own origin with an attachment header.
 */
export async function GET(req: Request) {
  await requireAdmin();
  const params = new URL(req.url).searchParams;
  let src: URL;
  try {
    src = new URL(params.get("u") ?? "");
  } catch {
    return new Response("Bad file URL", { status: 400 });
  }
  if (!allowed(src)) return new Response("Not allowed", { status: 403 });

  const upstream = await fetch(src, { cache: "no-store" }).catch(() => null);
  if (!upstream?.ok || !upstream.body) return new Response("File not found", { status: 404 });

  const fallback = decodeURIComponent(src.pathname.split("/").pop() || "download");
  const name = (params.get("name") || fallback).replace(/[^\w.\- ]+/g, "-").slice(0, 120);
  const headers = new Headers({
    "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream",
    "Content-Disposition": `attachment; filename="${name}"`,
    "Cache-Control": "no-store",
  });
  const length = upstream.headers.get("content-length");
  if (length) headers.set("Content-Length", length);
  return new Response(upstream.body, { headers });
}

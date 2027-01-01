import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { countryName } from "@/lib/country-names";

export const dynamic = "force-dynamic";

function csvEscape(v: string | null | undefined): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // Also neutralise spreadsheet formula injection (=, +, -, @ at the start).
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function GET(req: Request) {
  await requirePath("/admin/newsletter");
  const url = new URL(req.url);
  const status = url.searchParams.get("status"); // active | inactive | all
  const q = url.searchParams.get("q") ?? "";

  const subscribers = await db.newsletterSubscriber.findMany({
    where: {
      ...(status === "active" ? { active: true } : {}),
      ...(status === "inactive" ? { active: false } : {}),
      ...(q ? { email: { contains: q, mode: "insensitive" as const } } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  const header = ["email", "name", "active", "source", "city", "region", "country", "country_code", "delivery", "createdAt", "unsubscribedAt"];
  const lines = [header.join(",")];
  for (const s of subscribers) {
    lines.push(
      [
        csvEscape(s.email),
        csvEscape(s.name),
        s.active ? "true" : "false",
        csvEscape(s.source),
        csvEscape(s.ipCity),
        csvEscape(s.ipRegion),
        csvEscape(s.ipCountry ? countryName(s.ipCountry) : null),
        csvEscape(s.ipCountry),
        csvEscape(s.deliveryStatus),
        s.createdAt.toISOString(),
        s.unsubscribedAt ? s.unsubscribedAt.toISOString() : "",
      ].join(","),
    );
  }

  const filename = `amp-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(lines.join("\n") + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

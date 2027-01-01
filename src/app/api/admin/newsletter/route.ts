import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(200),
  name: z.string().trim().max(120).optional().default(""),
  // Location is free text, stored in the same fields signup geo uses so it
  // shows in the table and the CSV export.
  city: z.string().trim().max(120).optional().default(""),
  region: z.string().trim().max(120).optional().default(""),
  country: z.string().trim().max(120).optional().default(""),
});

/** Add a subscriber by hand (phone signups, in-person buyers). Re-adding an
 *  unsubscribed address reactivates it. */
export async function POST(req: Request) {
  await requirePath("/admin/newsletter");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 422 });
  }
  const { name, city, region, country } = parsed.data;
  const email = parsed.data.email.toLowerCase();
  const ipCity = city || null;
  const ipRegion = region || null;
  // A 2-letter country is stored as an ISO code so countryName() resolves it.
  const ipCountry = country ? (country.length === 2 ? country.toUpperCase() : country) : null;

  const sub = await db.newsletterSubscriber.upsert({
    where: { email },
    create: { email, name: name || null, source: "manual", active: true, ipCity, ipRegion, ipCountry },
    update: {
      active: true,
      unsubscribedAt: null,
      ...(name ? { name } : {}),
      ...(ipCity ? { ipCity } : {}),
      ...(ipRegion ? { ipRegion } : {}),
      ...(ipCountry ? { ipCountry } : {}),
    },
  });
  return NextResponse.json({ ok: true, id: sub.id });
}

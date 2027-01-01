import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/auth";
import { db } from "@/lib/db";
import { slugify } from "@/lib/utils";

/**
 * Promoters = the people you hand referral links to. Creating a promoter also
 * auto-creates their personal tracking link (a Campaign that resolves through
 * /r/<code>), so the promoter walks away with a shareable URL immediately.
 *
 * Everything downstream is already wired: /r/<code> logs a CampaignClick and
 * drops the 30-day `amp_attr` cookie (so returning visitors are recognised),
 * and orderAttribution stamps promoterId + promoterSnapshotName onto any order
 * that results — so each sale is unambiguously tied to the right promoter.
 */
const schema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().max(160).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  // Optional custom link code (defaults to a slug of the name).
  code: z.string().max(60).optional().nullable(),
});

export async function POST(req: Request) {
  await requireAdmin();
  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid payload", meta: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const d = parsed.data;
  const slug = slugify(d.code || d.name);
  if (!slug) {
    return NextResponse.json({ ok: false, error: "Enter a name for the promoter." }, { status: 422 });
  }

  if (await db.promoter.findUnique({ where: { slug } })) {
    return NextResponse.json(
      { ok: false, error: `A promoter with the code "${slug}" already exists — pick a different name or code.` },
      { status: 409 },
    );
  }

  // The tracking link (Campaign) needs its own unique slug; reuse the promoter
  // code, suffixing only if that campaign slug is somehow already taken.
  let linkSlug = slug;
  if (await db.campaign.findUnique({ where: { slug: linkSlug } })) linkSlug = `${slug}-ref`;
  if (await db.campaign.findUnique({ where: { slug: linkSlug } })) {
    linkSlug = `${slug}-${Date.now().toString(36)}`;
  }

  try {
    const promoter = await db.promoter.create({
      data: {
        slug,
        name: d.name.trim(),
        email: d.email?.trim() || null,
        notes: d.notes?.trim() || null,
      },
    });
    await db.campaign.create({
      data: {
        name: `${d.name.trim()} — referral link`,
        slug: linkSlug,
        destination: "/",
        utmSource: slug,
        utmMedium: "referral",
        utmCampaign: slug,
        promoterId: promoter.id,
      },
    });
    return NextResponse.json({ ok: true, data: { id: promoter.id, slug } });
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { ok: false, error: "That code is already in use — try a different one." },
        { status: 409 },
      );
    }
    console.error("[admin/promoters POST] create failed:", err);
    return NextResponse.json({ ok: false, error: "Could not create the promoter. Try again." }, { status: 500 });
  }
}

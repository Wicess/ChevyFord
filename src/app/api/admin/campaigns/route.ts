import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { slugify } from "@/lib/utils";

const schema = z.object({
  name: z.string().min(1).max(120),
  slug: z.string().min(1).max(80).optional(),
  purpose: z.string().max(2000).optional().nullable(),
  destination: z.string().min(1).max(500),
  utmSource: z.string().min(1).max(80),
  utmMedium: z.string().min(1).max(80),
  utmCampaign: z.string().max(80).optional().nullable(),
  utmContent: z.string().max(80).optional().nullable(),
  utmTerm: z.string().max(80).optional().nullable(),
  promoterId: z.string().optional().nullable(),
  archived: z.boolean().optional(),
});

export async function GET() {
  await requireAdmin();
  const campaigns = await db.campaign.findMany({
    orderBy: [{ archived: "asc" }, { createdAt: "desc" }],
    include: {
      promoter: { select: { id: true, slug: true, name: true } },
      _count: { select: { clicks: true, orders: true } },
    },
  });
  return NextResponse.json({ ok: true, data: campaigns });
}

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
  const slug = slugify(parsed.data.slug ?? parsed.data.name);
  const existing = await db.campaign.findUnique({ where: { slug } });
  if (existing) {
    return NextResponse.json(
      { ok: false, error: `Slug "${slug}" is already taken` },
      { status: 409 },
    );
  }
  const campaign = await db.campaign.create({
    data: {
      name: parsed.data.name.trim(),
      slug,
      purpose: parsed.data.purpose?.trim() || null,
      destination: parsed.data.destination.trim(),
      utmSource: parsed.data.utmSource.trim(),
      utmMedium: parsed.data.utmMedium.trim(),
      utmCampaign: parsed.data.utmCampaign?.trim() || null,
      utmContent: parsed.data.utmContent?.trim() || null,
      utmTerm: parsed.data.utmTerm?.trim() || null,
      promoterId: parsed.data.promoterId || null,
      archived: parsed.data.archived ?? false,
    },
  });
  return NextResponse.json({ ok: true, data: campaign });
}

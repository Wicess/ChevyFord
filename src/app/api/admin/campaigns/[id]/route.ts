import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { slugify } from "@/lib/utils";

const schema = z.object({
  name: z.string().min(1).max(120).optional(),
  slug: z.string().min(1).max(80).optional(),
  purpose: z.string().max(2000).optional().nullable(),
  destination: z.string().min(1).max(500).optional(),
  utmSource: z.string().min(1).max(80).optional(),
  utmMedium: z.string().min(1).max(80).optional(),
  utmCampaign: z.string().max(80).optional().nullable(),
  utmContent: z.string().max(80).optional().nullable(),
  utmTerm: z.string().max(80).optional().nullable(),
  promoterId: z.string().optional().nullable(),
  archived: z.boolean().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireAdmin();
  const { id } = await params;
  const campaign = await db.campaign.findUnique({
    where: { id },
    include: {
      promoter: true,
      _count: { select: { clicks: true, orders: true } },
    },
  });
  if (!campaign) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, data: campaign });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireAdmin();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 422 });
  }
  const data: Record<string, unknown> = {};
  if (parsed.data.name) data.name = parsed.data.name.trim();
  if (parsed.data.slug) {
    const slug = slugify(parsed.data.slug);
    const dup = await db.campaign.findFirst({ where: { slug, NOT: { id } } });
    if (dup) {
      return NextResponse.json(
        { ok: false, error: `Slug "${slug}" is already taken` },
        { status: 409 },
      );
    }
    data.slug = slug;
  }
  if (parsed.data.purpose !== undefined) data.purpose = parsed.data.purpose?.trim() || null;
  if (parsed.data.destination) data.destination = parsed.data.destination.trim();
  if (parsed.data.utmSource) data.utmSource = parsed.data.utmSource.trim();
  if (parsed.data.utmMedium) data.utmMedium = parsed.data.utmMedium.trim();
  if (parsed.data.utmCampaign !== undefined) data.utmCampaign = parsed.data.utmCampaign?.trim() || null;
  if (parsed.data.utmContent !== undefined) data.utmContent = parsed.data.utmContent?.trim() || null;
  if (parsed.data.utmTerm !== undefined) data.utmTerm = parsed.data.utmTerm?.trim() || null;
  if (parsed.data.promoterId !== undefined) data.promoterId = parsed.data.promoterId || null;
  if (parsed.data.archived !== undefined) data.archived = parsed.data.archived;

  const campaign = await db.campaign.update({ where: { id }, data });
  return NextResponse.json({ ok: true, data: campaign });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireAdmin();
  const { id } = await params;
  await db.campaign.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

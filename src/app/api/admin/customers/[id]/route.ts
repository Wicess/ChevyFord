import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { adminApi } from "@/lib/admin-api";

const nn = (max: number) => z.string().trim().max(max).nullable().optional();

const schema = z.object({
  name: nn(120),
  email: z.string().trim().email().max(200).optional(),
  phone: nn(40),
  city: nn(120),
  region: nn(120),
  country: nn(8),
  smsConsent: z.boolean().optional(),
  notes: nn(2000),
});

// Edit a contact. Email stays the dedupe key — changing it is allowed but must
// not collide with another contact.
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const gate = await adminApi("/admin/customers");
  if (gate instanceof NextResponse) return gate;
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid input" }, { status: 400 });
  }
  const data = parsed.data;

  const patch: Record<string, unknown> = {};
  if (data.name !== undefined) patch.name = data.name || null;
  if (data.phone !== undefined) patch.phone = data.phone || null;
  if (data.city !== undefined) patch.city = data.city || null;
  if (data.region !== undefined) patch.region = data.region || null;
  if (data.country !== undefined) patch.country = (data.country || null)?.toUpperCase() ?? null;
  if (data.notes !== undefined) patch.notes = data.notes || null;
  if (data.smsConsent !== undefined) patch.smsConsent = data.smsConsent;
  if (data.email !== undefined) patch.email = data.email.toLowerCase();

  try {
    const updated = await db.customer.update({ where: { id }, data: patch });
    return NextResponse.json({ ok: true, data: updated });
  } catch (e) {
    const msg = (e as { code?: string }).code === "P2002"
      ? "Another contact already uses that email."
      : "Update failed.";
    return NextResponse.json({ ok: false, error: msg }, { status: 409 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const gate = await adminApi("/admin/customers");
  if (gate instanceof NextResponse) return gate;
  const { id } = await params;
  try {
    await db.customer.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Delete failed." }, { status: 400 });
  }
}

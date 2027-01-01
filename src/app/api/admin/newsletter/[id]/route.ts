import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";

const patchSchema = z
  .object({
    active: z.boolean().optional(),
    email: z.string().trim().email().max(200).optional(),
  })
  .refine((v) => v.active !== undefined || v.email !== undefined, { message: "Nothing to update" });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await requirePath("/admin/newsletter");
  const { id } = await params;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid" }, { status: 422 });

  const data: { active?: boolean; unsubscribedAt?: Date | null; email?: string; deliveryStatus?: null } = {};
  if (parsed.data.active !== undefined) {
    data.active = parsed.data.active;
    data.unsubscribedAt = parsed.data.active ? null : new Date();
  }
  if (parsed.data.email !== undefined) {
    data.email = parsed.data.email.toLowerCase();
    // A new address has no delivery history; the old status belonged to the old one.
    data.deliveryStatus = null;
  }
  try {
    await db.newsletterSubscriber.update({ where: { id }, data });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = (e as { code?: string }).code === "P2002" ? "That email is already subscribed." : "Update failed";
    return NextResponse.json({ ok: false, error: msg }, { status: 409 });
  }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await requirePath("/admin/newsletter");
  const { id } = await params;
  await db.newsletterSubscriber.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}

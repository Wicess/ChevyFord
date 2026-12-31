"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { slugify } from "@/lib/utils";

function dollarsToCents(v: FormDataEntryValue | null): number {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
}
function intOrNull(v: FormDataEntryValue | null): number | null {
  const n = parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
function dateOrNull(v: FormDataEntryValue | null): Date | null {
  const s = String(v ?? "").trim();
  return s ? new Date(s) : null;
}
function back(msg?: string) {
  redirect(`/admin/promotions${msg ? `?error=${encodeURIComponent(msg)}` : "?saved=1"}`);
}

// ── Coupons ──────────────────────────────────────────────
export async function createCouponAction(formData: FormData) {
  await requireAdmin();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (!code) back("Code is required.");
  const type = String(formData.get("type") ?? "PERCENT") === "FIXED" ? "FIXED" : "PERCENT";
  const value = type === "PERCENT"
    ? Math.max(0, Math.min(100, parseInt(String(formData.get("value") ?? "0"), 10) || 0))
    : dollarsToCents(formData.get("value"));
  if (value <= 0) back("Enter a discount value.");
  if (await db.coupon.findUnique({ where: { code }, select: { id: true } })) back("That code already exists.");
  const appliesTo = String(formData.get("appliesTo") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  await db.coupon.create({
    data: {
      code,
      type,
      value,
      minSubtotalCents: dollarsToCents(formData.get("minSubtotal")),
      maxRedemptions: intOrNull(formData.get("maxRedemptions")),
      perUserLimit: intOrNull(formData.get("perUserLimit")) ?? 1,
      startsAt: dateOrNull(formData.get("startsAt")),
      endsAt: dateOrNull(formData.get("endsAt")),
      appliesTo,
      isActive: formData.get("isActive") === "on",
    },
  });
  revalidatePath("/admin/promotions");
  back();
}

export async function toggleCouponAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const next = formData.get("isActive") === "true";
  await db.coupon.update({ where: { id }, data: { isActive: next } });
  revalidatePath("/admin/promotions");
}

export async function deleteCouponAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await db.coupon.delete({ where: { id } });
  revalidatePath("/admin/promotions");
}

// ── Promoters ────────────────────────────────────────────
export async function createPromoterAction(formData: FormData) {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) back("Promoter name is required.");
  let slug = slugify(String(formData.get("slug") ?? "") || name) || "promoter";
  if (await db.promoter.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }
  await db.promoter.create({
    data: {
      name,
      slug,
      email: String(formData.get("email") ?? "").trim() || null,
      notes: String(formData.get("notes") ?? "").trim() || null,
    },
  });
  revalidatePath("/admin/promotions");
  redirect("/admin/promotions?tab=promoters&saved=1");
}

export async function archivePromoterAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const next = formData.get("archived") === "true";
  await db.promoter.update({ where: { id }, data: { archived: next } });
  revalidatePath("/admin/promotions");
}

// ── Campaigns (UTM links) ────────────────────────────────
export async function createCampaignAction(formData: FormData) {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect(`/admin/promotions?tab=campaigns&error=${encodeURIComponent("Campaign name is required.")}`);
  let slug = slugify(String(formData.get("slug") ?? "") || name) || "campaign";
  if (await db.campaign.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }
  await db.campaign.create({
    data: {
      name,
      slug,
      purpose: String(formData.get("purpose") ?? "").trim() || null,
      destination: String(formData.get("destination") ?? "/").trim() || "/",
      utmSource: String(formData.get("utmSource") ?? "").trim() || "direct",
      utmMedium: String(formData.get("utmMedium") ?? "").trim() || "referral",
      utmCampaign: String(formData.get("utmCampaign") ?? "").trim() || slug,
      utmContent: String(formData.get("utmContent") ?? "").trim() || null,
      promoterId: String(formData.get("promoterId") ?? "") || null,
    },
  });
  revalidatePath("/admin/promotions");
  redirect("/admin/promotions?tab=campaigns&saved=1");
}

export async function archiveCampaignAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const next = formData.get("archived") === "true";
  await db.campaign.update({ where: { id }, data: { archived: next } });
  revalidatePath("/admin/promotions");
}

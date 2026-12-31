"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import bcrypt from "bcryptjs";
import { requireAdmin } from "@/auth";
import { db } from "@/lib/db";
import { saveShippingRates, SETTINGS_TAG, type ShippingRates } from "@/lib/store-settings";
import { savePwaReward } from "@/lib/pwa-reward.server";
import { saveSocialLinks } from "@/lib/social-links.server";
import { SOCIAL_KEYS, type SocialLinks } from "@/lib/social-links";

function dollars(v: FormDataEntryValue | null, fallback: number): number {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : fallback;
}

export async function saveShippingAction(formData: FormData) {
  await requireAdmin();
  // Flat-rate model: one knob drives every tier so the server calc (which may
  // fall back to freight on oversized items) always charges the same amount.
  const flat = dollars(formData.get("standard"), 3000);
  const rates: ShippingRates = {
    free_threshold_cents: Number.MAX_SAFE_INTEGER, // flat rate: never free by threshold
    standard_cents: flat,
    expedited_cents: flat,
    freight_cents: flat,
  };
  await saveShippingRates(rates);
  revalidateTag(SETTINGS_TAG);
  revalidatePath("/admin/settings");
  revalidatePath("/checkout");
}

export async function savePwaRewardAction(formData: FormData) {
  await requireAdmin();
  const enabled = formData.get("pwa_reward_enabled") === "on";
  const pct = Number(String(formData.get("pwa_reward_pct") ?? "").replace(/[^0-9.]/g, ""));
  await savePwaReward({ enabled, pct });
  revalidatePath("/admin/settings");
}

export async function saveSocialLinksAction(formData: FormData) {
  await requireAdmin();
  const links: SocialLinks = {};
  for (const key of SOCIAL_KEYS) {
    const v = String(formData.get(`social_${key}`) ?? "").trim();
    if (v) links[key] = v;
  }
  await saveSocialLinks(links);
  // The footer reads these on every page, so refresh the whole site, not just admin.
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");
}

export type PasswordActionState = { ok: boolean; message: string };

/**
 * Let a signed-in admin change their own login password from the panel.
 * Verifies the current password, enforces a minimum length, and stores only a
 * fresh bcrypt hash. Used with useActionState so the form shows inline feedback.
 */
export async function changeAdminPasswordAction(
  _prev: PasswordActionState,
  formData: FormData,
): Promise<PasswordActionState> {
  const admin = await requireAdmin();
  const current = String(formData.get("current_password") ?? "");
  const next = String(formData.get("new_password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");

  if (!current || !next || !confirm) {
    return { ok: false, message: "Fill in all three password fields." };
  }
  if (next.length < 8) {
    return { ok: false, message: "New password must be at least 8 characters." };
  }
  if (next !== confirm) {
    return { ok: false, message: "New password and confirmation don't match." };
  }

  const user = await db.user.findUnique({
    where: { id: admin.id },
    select: { hashedPassword: true },
  });
  if (!user?.hashedPassword) {
    return { ok: false, message: "This account has no password set. Contact the developer." };
  }
  const valid = await bcrypt.compare(current, user.hashedPassword);
  if (!valid) {
    return { ok: false, message: "Your current password is incorrect." };
  }
  if (await bcrypt.compare(next, user.hashedPassword)) {
    return { ok: false, message: "New password must be different from the current one." };
  }

  const hashedPassword = await bcrypt.hash(next, 12);
  await db.user.update({ where: { id: admin.id }, data: { hashedPassword } });
  return { ok: true, message: "Password updated. Use it next time you sign in." };
}

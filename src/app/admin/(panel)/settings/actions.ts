"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/auth";
import { saveShippingRates, SETTINGS_TAG, type ShippingRates } from "@/lib/store-settings";
import { savePwaReward } from "@/lib/pwa-reward.server";

function dollars(v: FormDataEntryValue | null, fallback: number): number {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : fallback;
}

export async function saveShippingAction(formData: FormData) {
  await requireAdmin();
  const rates: ShippingRates = {
    free_threshold_cents: dollars(formData.get("free_threshold"), 9900),
    standard_cents: dollars(formData.get("standard"), 1299),
    expedited_cents: dollars(formData.get("expedited"), 2499),
    freight_cents: dollars(formData.get("freight"), 7999),
  };
  await saveShippingRates(rates);
  revalidatePath("/admin/settings");
  revalidateTag(SETTINGS_TAG);
}

export async function savePwaRewardAction(formData: FormData) {
  await requireAdmin();
  const enabled = formData.get("pwa_reward_enabled") === "on";
  const pct = Number(String(formData.get("pwa_reward_pct") ?? "").replace(/[^0-9.]/g, ""));
  await savePwaReward({ enabled, pct });
  revalidatePath("/admin/settings");
}

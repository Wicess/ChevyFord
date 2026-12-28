"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/auth";
import { saveManualRails, type ManualRailConfig } from "@/lib/payment-methods";
import { SETTINGS_TAG } from "@/lib/store-settings";
import { MANUAL_RAIL_KEYS, type ManualRailKey } from "@/lib/payment-rails";

function dollarsToCents(v: FormDataEntryValue | null): number {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
}

/** Persist the manual-rail config from the payments editor form. */
export async function savePaymentsAction(formData: FormData) {
  await requireAdmin();

  const rails: Partial<Record<ManualRailKey, Partial<ManualRailConfig>>> = {};
  MANUAL_RAIL_KEYS.forEach((key, i) => {
    rails[key] = {
      accountName: String(formData.get(`${key}.accountName`) ?? "").trim(),
      destination: String(formData.get(`${key}.destination`) ?? "").trim(),
      network: String(formData.get(`${key}.network`) ?? "").trim() || null,
      instructions: String(formData.get(`${key}.instructions`) ?? "").trim(),
      enabled: formData.get(`${key}.enabled`) === "on",
      minSubtotalCents: dollarsToCents(formData.get(`${key}.minDollars`)),
      sortOrder: i,
    };
  });

  await saveManualRails(rails);
  revalidatePath("/admin/settings/payments");
  revalidateTag(SETTINGS_TAG);
}

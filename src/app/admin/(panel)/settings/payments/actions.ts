"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/auth";
import { saveManualRails, type ManualRailConfig } from "@/lib/payment-methods";
import { SETTINGS_TAG } from "@/lib/store-settings";
import { MANUAL_RAIL_KEYS, isCryptoRail, type ManualRailKey } from "@/lib/payment-rails";
import { bitcoinQrUrl } from "@/lib/crypto-qr";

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
      minSubtotalCents: 0, // no order minimums
      sortOrder: i,
    };
  });

  // Crypto rails get a hosted receive QR built from the address, so the buyer,
  // the chat message and the email all show a scannable code automatically.
  for (const key of MANUAL_RAIL_KEYS) {
    const r = rails[key];
    if (!r || !isCryptoRail(key)) continue;
    r.qrUrl = r.destination ? await bitcoinQrUrl(r.destination).catch(() => null) : null;
  }

  await saveManualRails(rails);
  revalidatePath("/admin/settings/payments");
  revalidateTag(SETTINGS_TAG);
}

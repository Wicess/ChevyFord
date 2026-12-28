import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { SHIPPING_RATES } from "@/lib/constants";

/** Cache tag for admin-editable Settings reads (shipping rates, payment rails).
 *  Saving any of them calls revalidateTag(SETTINGS_TAG) so changes show at once;
 *  the TTL is the safety net. Keeps checkout off Neon between edits. */
export const SETTINGS_TAG = "settings";
const SETTINGS_TTL = 300;

/**
 * Store-level, admin-editable config kept in the Setting table. Reads merge over
 * the code defaults (lib/constants) so the store works before anything is saved
 * and if the DB read fails. This is the WHAM "*FromSettings" pattern: move
 * hard-coded business values (shipping rates, free-ship threshold) into Settings
 * so the owner can change them without a deploy.
 */
const SHIPPING_KEY = "store.shipping";

export type ShippingRates = {
  free_threshold_cents: number;
  standard_cents: number;
  expedited_cents: number;
  freight_cents: number;
};

export async function getShippingRates(): Promise<ShippingRates> {
  return unstable_cache(
    async () => {
      const defaults: ShippingRates = { ...SHIPPING_RATES };
      try {
        const row = await db.setting.findUnique({ where: { key: SHIPPING_KEY } });
        if (row?.value && typeof row.value === "object") {
          const v = row.value as Partial<ShippingRates>;
          return {
            free_threshold_cents:
              typeof v.free_threshold_cents === "number"
                ? v.free_threshold_cents
                : defaults.free_threshold_cents,
            standard_cents:
              typeof v.standard_cents === "number" ? v.standard_cents : defaults.standard_cents,
            expedited_cents:
              typeof v.expedited_cents === "number" ? v.expedited_cents : defaults.expedited_cents,
            freight_cents:
              typeof v.freight_cents === "number" ? v.freight_cents : defaults.freight_cents,
          };
        }
      } catch {
        // DB down → defaults keep checkout working.
      }
      return defaults;
    },
    ["getShippingRates"],
    { tags: [SETTINGS_TAG], revalidate: SETTINGS_TTL },
  )();
}

export async function saveShippingRates(rates: ShippingRates): Promise<void> {
  await db.setting.upsert({
    where: { key: SHIPPING_KEY },
    create: { key: SHIPPING_KEY, value: rates },
    update: { value: rates },
  });
}

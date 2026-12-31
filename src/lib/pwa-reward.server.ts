import "server-only";
import { unstable_cache, revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import {
  PWA_APP_DISCOUNT_CODE,
  PWA_REWARD_SETTING_KEY,
  DEFAULT_PWA_REWARD,
  normalizePwaReward,
  type PwaReward,
} from "@/lib/pwa-reward";

export const PWA_REWARD_TAG = "pwa-reward";

/** Live reward config. Cached (tagged) so it doesn't wake Neon on every render;
 *  savePwaReward busts the tag. Falls back to the default if unset or malformed. */
export const getPwaReward = unstable_cache(
  async (): Promise<PwaReward> => {
    try {
      const row = await db.setting.findUnique({ where: { key: PWA_REWARD_SETTING_KEY } });
      if (!row) return DEFAULT_PWA_REWARD;
      return normalizePwaReward(row.value as Record<string, unknown>);
    } catch {
      return DEFAULT_PWA_REWARD;
    }
  },
  ["pwa-reward"],
  { tags: [PWA_REWARD_TAG], revalidate: 300 },
);

/**
 * Persist the reward config AND keep the AMPAPP5 coupon in lock-step so checkout
 * enforcement follows the admin's choice automatically: percent → coupon.value,
 * enabled → coupon.isActive. Turning the reward off deactivates the coupon, so
 * the code stops redeeming at checkout.
 */
export async function savePwaReward(input: { enabled: boolean; pct: number }): Promise<PwaReward> {
  const reward = normalizePwaReward(input);
  await db.$transaction(async (tx) => {
    await tx.setting.upsert({
      where: { key: PWA_REWARD_SETTING_KEY },
      create: { key: PWA_REWARD_SETTING_KEY, value: reward },
      update: { value: reward },
    });
    await tx.coupon.upsert({
      where: { code: PWA_APP_DISCOUNT_CODE },
      create: {
        code: PWA_APP_DISCOUNT_CODE,
        type: "PERCENT",
        value: reward.pct,
        isActive: reward.enabled,
        maxRedemptions: null,
        minSubtotalCents: 0,
        appliesTo: [],
        perUserLimit: 999,
      },
      update: { type: "PERCENT", value: reward.pct, isActive: reward.enabled },
    });
  });
  revalidateTag(PWA_REWARD_TAG);
  return reward;
}

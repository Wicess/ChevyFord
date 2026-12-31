/**
 * The app-install reward — a reusable %-off coupon revealed once the visitor
 * installs the PWA / adds AMP to their iPhone home screen. Mirrors WHAM's
 * WHAMAPP5. The reward is admin-configurable (on/off + percent) from
 * /admin/settings; the setting is kept in sync with the AMPAPP5 Coupon row so
 * it redeems through the normal checkout coupon flow (src/lib/coupons.ts).
 *
 * This module is CLIENT-SAFE (no db import). Server reads/writes live in
 * pwa-reward.server.ts; the client reads the live value via the
 * useDiscountRates() hook (→ /api/pwa/reward).
 */

/** Fixed coupon code for the reward (the percent & on/off are configurable). */
export const PWA_APP_DISCOUNT_CODE = "AMPAPP5";

/** Setting key for the reward config in the Setting key/value store. */
export const PWA_REWARD_SETTING_KEY = "pwa_reward";

export type PwaReward = {
  /** Whether prompts advertise the discount and the coupon is active. */
  enabled: boolean;
  /** Discount percent (1..90). */
  pct: number;
};

export const DEFAULT_PWA_REWARD: PwaReward = { enabled: true, pct: 5 };

/** Clamp/normalise admin input to a sane coupon percent. */
export function normalizePwaReward(input: { enabled?: unknown; pct?: unknown }): PwaReward {
  const pctNum = Math.round(Number(input.pct));
  const pct = Number.isFinite(pctNum) ? Math.min(90, Math.max(1, pctNum)) : DEFAULT_PWA_REWARD.pct;
  return { enabled: Boolean(input.enabled), pct };
}

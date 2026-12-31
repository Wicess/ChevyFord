/**
 * The app-install reward. A reusable 5%-off coupon code revealed once the
 * visitor installs the PWA (Android native prompt) or adds AMP to their iPhone
 * home screen. Mirrors WHAM's WHAMAPP5. The matching Coupon row (5% off,
 * unlimited redemptions) is seeded via scripts/seed-pwa-coupon.ts and redeems
 * through the normal checkout coupon flow (src/lib/coupons.ts).
 *
 * Change the code here AND re-seed the coupon to roll the campaign over.
 */
export const PWA_APP_DISCOUNT_CODE = "AMPAPP5";
export const PWA_APP_DISCOUNT_PCT = 5;
export const PWA_APP_DISCOUNT_LABEL = "5% off every order";

/**
 * Whether install prompts advertise the discount. Kept as a constant for now
 * (the coupon is always live); swap for an admin setting later if the reward is
 * ever paused. When false, prompts still drive installs but drop the "5% off"
 * copy.
 */
export const PWA_DISCOUNT_ENABLED = true;

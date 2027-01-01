/**
 * Payment rails — the db-free, CLIENT-SAFE half of the payment system.
 *
 * Kept free of `@/lib/db` and `@prisma/client` so client components (the order
 * page's payment panel, the future admin editor) can import rail keys, labels,
 * tier rules and expiry helpers without dragging the Postgres adapter into the
 * browser bundle. The server-only half (Settings-backed config, template
 * resolution, snapshotting) lives in `@/lib/payment-methods`.
 *
 * Manual rails are the DEFAULT path (Cash App / Apple Pay / Zelle / Chime /
 * Bitcoin). Stripe card is a secondary, admin-toggleable rail.
 */

export type RailKey = "cash-app" | "apple-pay" | "zelle" | "chime" | "bitcoin" | "stripe-card";

/** The manual rails, in display order. Stripe is handled separately. */
export const MANUAL_RAIL_KEYS = ["cash-app", "apple-pay", "zelle", "chime", "bitcoin"] as const;
export type ManualRailKey = (typeof MANUAL_RAIL_KEYS)[number];

export const ALL_RAIL_KEYS: RailKey[] = [...MANUAL_RAIL_KEYS, "stripe-card"];

/** Maps a rail key to the `PaymentRail` Prisma enum value (kept as a plain
 *  string so this module stays client-safe). */
export const RAIL_ENUM: Record<RailKey, string> = {
  "cash-app": "MANUAL_CASHAPP",
  "apple-pay": "MANUAL_APPLEPAY",
  zelle: "MANUAL_ZELLE",
  chime: "MANUAL_CHIME",
  bitcoin: "MANUAL_BITCOIN",
  "stripe-card": "STRIPE_CARD",
};

export const RAIL_FROM_ENUM: Record<string, RailKey> = Object.fromEntries(
  Object.entries(RAIL_ENUM).map(([k, v]) => [v, k as RailKey]),
) as Record<string, RailKey>;

export function railLabel(key: RailKey): string {
  return (
    {
      "cash-app": "Cash App",
      "apple-pay": "Apple Pay",
      zelle: "Zelle",
      chime: "Chime",
      bitcoin: "Bitcoin",
      "stripe-card": "Credit / Debit Card",
    } as Record<RailKey, string>
  )[key];
}

/** Brand logo path (in /public/payments) for each rail. `null` = no logo asset;
 *  the UI falls back to a generic icon. Logos read best on a light chip. */
export const RAIL_LOGO: Record<RailKey, string | null> = {
  "cash-app": "/payments/cashapp.svg",
  "apple-pay": "/payments/apple-pay.svg",
  zelle: "/payments/zelle.svg",
  chime: "/payments/chime.jpg",
  bitcoin: "/payments/bitcoin.svg",
  "stripe-card": null,
};

export function railBlurb(key: RailKey): string {
  return (
    {
      "cash-app": "Pay in seconds from the Cash App you already have.",
      "apple-pay": "Send instantly from Apple Pay / Apple Cash.",
      zelle: "Bank-to-bank transfer, no fees.",
      chime: "Pay from your Chime account.",
      bitcoin: "Pay on-chain — no handle rotation, no expiry.",
      "stripe-card": "Pay now with any Visa, Mastercard, Amex or debit card.",
    } as Record<RailKey, string>
  )[key];
}

export function isManualRail(key: RailKey): key is ManualRailKey {
  return (MANUAL_RAIL_KEYS as readonly string[]).includes(key);
}

export function isCryptoRail(key: RailKey): boolean {
  return key === "bitcoin";
}

// ── Per-rail order-size floors ────────────────────────────────────────────────
// A rail is only offered once the merchandise subtotal reaches its floor. The
// rails most easily frozen on small orders carry floors; the rest are $0. These
// are DEFAULTS — the real floors are admin-editable and flow in as `overrides`,
// so the owner can change, add, or drop a floor with no code change. Enforced on
// BOTH client and server so a crafted request can't bypass the rule.
export const RAIL_MIN_CENTS: Partial<Record<RailKey, number>> = {
  "apple-pay": 200_00,
  zelle: 300_00,
};

export function railMinCents(
  key: RailKey,
  overrides?: Partial<Record<RailKey, number>>,
): number {
  const o = overrides?.[key];
  if (typeof o === "number") return o;
  return RAIL_MIN_CENTS[key] ?? 0;
}

/** Is this rail offered at this subtotal? */
export function railAllowedForSubtotal(
  key: RailKey,
  subtotalCents: number,
  overrides?: Partial<Record<RailKey, number>>,
): boolean {
  return subtotalCents >= railMinCents(key, overrides);
}

// ── Details expiry (TTL) ──────────────────────────────────────────────────────
// Account-based handles (Cash App, Zelle, Chime, Apple Pay) get rotated, so the
// details posted to the buyer go stale: paying a retired handle sends money we
// can't reconcile. Crypto and Stripe never expire — a BTC address isn't an
// account rotated out from under the buyer, and Stripe is a live session.
export const PAYMENT_DETAILS_TTL_HOURS = 24;

export function railDetailsCanExpire(key: RailKey): boolean {
  return isManualRail(key) && !isCryptoRail(key);
}

export function detailsExpiryAt(sentAt: Date | string | null | undefined): Date | null {
  if (!sentAt) return null;
  const t = typeof sentAt === "string" ? new Date(sentAt) : sentAt;
  if (Number.isNaN(t.getTime())) return null;
  return new Date(t.getTime() + PAYMENT_DETAILS_TTL_HOURS * 3600_000);
}

export function detailsExpired(
  key: RailKey,
  sentAt: Date | string | null | undefined,
): boolean {
  if (!railDetailsCanExpire(key)) return false;
  const at = detailsExpiryAt(sentAt);
  return at ? Date.now() > at.getTime() : false;
}

/**
 * Deadline formatted for the buyer. Pinned to US Eastern on purpose: the string
 * is rendered server-side and hydrated on the client, so formatting against the
 * reader's own timezone would produce two different strings for one instant —
 * a hydration mismatch. Buyers are US-based, so ET is the zone they think in.
 */
export function formatExpiry(at: Date): string {
  return at.toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function expiryNote(deadline: string | null): string {
  const when = deadline
    ? `after ${deadline}`
    : `more than ${PAYMENT_DETAILS_TTL_HOURS} hours after receiving them`;
  return `These payment details are valid for ${PAYMENT_DETAILS_TTL_HOURS} hours. Do not send payment ${when} — request fresh details first. Payments sent to expired details cannot be confirmed or recovered.`;
}

// ── Instruction templates ─────────────────────────────────────────────────────
/** Fill a rail's instruction template. Supports {{amount}}, {{destination}},
 *  {{orderNumber}}. `amount` is a pre-formatted dollar string (e.g. "$1,000.00"). */
export function fillTemplate(
  template: string,
  vars: { amount: string; destination: string; orderNumber: string },
): string {
  return template
    .replaceAll("{{amount}}", vars.amount)
    .replaceAll("{{destination}}", vars.destination)
    .replaceAll("{{orderNumber}}", vars.orderNumber);
}

/** Shape snapshotted onto `Order.paymentInstructions` when details are sent. */
export type InstructionSnapshot = {
  railKey: RailKey;
  label: string;
  destination: string;
  network: string | null;
  instructions: string; // already template-filled
  sentAt: string; // ISO
  /** Optional QR / pay-screen image the owner attached (shown to the buyer). */
  qrUrl?: string | null;
  /** Account-holder name, kept separately for the admin edit form. */
  accountName?: string | null;
  /** The bare handle / address, without the "(account name)" suffix. */
  handle?: string | null;
};

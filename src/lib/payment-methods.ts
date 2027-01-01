import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { env, featureFlags } from "@/lib/env";
import { formatPrice } from "@/lib/utils";
import { SETTINGS_TAG } from "@/lib/store-settings";
import {
  MANUAL_RAIL_KEYS,
  type ManualRailKey,
  type RailKey,
  railLabel,
  type InstructionSnapshot,
  fillTemplate,
  isCryptoRail,
} from "@/lib/payment-rails";

/**
 * Server-only payment configuration.
 *
 * Manual rail destinations + instruction templates are admin-editable and
 * stored in a single `Setting` row (`payment.rails`); until the owner saves,
 * the canonical defaults below fill the admin editor and gate checkout. A rail
 * is only OFFERED to a buyer once it is enabled AND has a destination — an
 * unconfigured rail silently drops out rather than showing an empty handle.
 *
 * Stripe (card) is a secondary rail, gated by the `stripe` feature flag plus a
 * live secret key; it never needs a destination.
 */

const RAILS_SETTING_KEY = "payment.rails";

export type ManualRailConfig = {
  key: ManualRailKey;
  /** Account-holder / brand name shown with the handle. */
  accountName: string;
  /** The handle, $cashtag, email, phone or address the buyer pays. */
  destination: string;
  /** Crypto network label (e.g. "Bitcoin (BTC) — on-chain"); null otherwise. */
  network: string | null;
  /** Instruction template with {{amount}}/{{destination}}/{{orderNumber}}. */
  instructions: string;
  enabled: boolean;
  /** Per-rail order-size floor (cents). Overrides the code default when set. */
  minSubtotalCents: number;
  /** Hosted receive QR (crypto rails) — generated from the address on save. */
  qrUrl?: string | null;
  sortOrder: number;
};

/** Canonical defaults — shown in the admin editor and used until first saved. */
export const DEFAULT_MANUAL_RAILS: ManualRailConfig[] = [
  {
    key: "cash-app",
    accountName: "",
    destination: "",
    network: null,
    instructions:
      "To pay {{amount}}, send to our Cash App {{destination}} and put order {{orderNumber}} in the note. Then upload your payment screenshot below and we'll confirm and ship.",
    enabled: true,
    minSubtotalCents: 0,
    sortOrder: 0,
  },
  {
    key: "apple-pay",
    accountName: "",
    destination: "",
    network: null,
    instructions:
      "To pay {{amount}} with Apple Pay / Apple Cash, send to {{destination}} and reference order {{orderNumber}}. Upload your payment screenshot below so we can confirm and ship.",
    enabled: true,
    minSubtotalCents: 0,
    sortOrder: 1,
  },
  {
    key: "zelle",
    accountName: "",
    destination: "",
    network: null,
    instructions:
      "To pay {{amount}} with Zelle, send to {{destination}} and include order {{orderNumber}} in the memo. Upload your confirmation below so we can confirm and ship.",
    enabled: true,
    minSubtotalCents: 0,
    sortOrder: 2,
  },
  {
    key: "chime",
    accountName: "",
    destination: "",
    network: null,
    instructions:
      "To pay {{amount}} with Chime, send to {{destination}} and reference order {{orderNumber}}. Upload your payment screenshot below so we can confirm and ship.",
    enabled: true,
    minSubtotalCents: 0,
    sortOrder: 3,
  },
  {
    key: "bitcoin",
    accountName: "",
    destination: "",
    network: "Bitcoin (BTC) — on-chain",
    instructions:
      "To pay {{amount}} in Bitcoin, send the BTC equivalent of {{amount}} to {{destination}} — scan the QR code or copy the address. Then upload your transaction screenshot below. On-chain payments have no expiry; we confirm and ship once the transaction confirms.",
    enabled: true,
    minSubtotalCents: 0,
    sortOrder: 4,
  },
];

/** Read the saved manual-rail config, merged over the canonical defaults. */
export async function getManualRails(): Promise<ManualRailConfig[]> {
  // Cached (SETTINGS_TAG) so checkout/order pages read rails from cache instead
  // of waking Neon on every view; saveManualRails busts the tag. All fields are
  // plain JSON (no Date), so caching is serialize-safe.
  return unstable_cache(
    async () => {
      let saved: Partial<Record<ManualRailKey, Partial<ManualRailConfig>>> = {};
      try {
        const row = await db.setting.findUnique({ where: { key: RAILS_SETTING_KEY } });
        if (row?.value && typeof row.value === "object") {
          saved = row.value as typeof saved;
        }
      } catch {
        // DB unavailable → fall back to defaults so the page still renders.
      }
      return DEFAULT_MANUAL_RAILS.map((d) => {
        const s = saved[d.key] ?? {};
        return {
          ...d,
          ...s,
          key: d.key, // key is never overridable
          minSubtotalCents:
            typeof s.minSubtotalCents === "number" ? s.minSubtotalCents : d.minSubtotalCents,
        };
      }).sort((a, b) => a.sortOrder - b.sortOrder);
    },
    ["getManualRails"],
    { tags: [SETTINGS_TAG], revalidate: 300 },
  )();
}

/** Persist the manual-rail config (admin). Keyed by rail. */
export async function saveManualRails(
  rails: Partial<Record<ManualRailKey, Partial<ManualRailConfig>>>,
): Promise<void> {
  await db.setting.upsert({
    where: { key: RAILS_SETTING_KEY },
    create: { key: RAILS_SETTING_KEY, value: rails },
    update: { value: rails },
  });
}

/** Is the Stripe card rail usable? Feature flag on AND a live secret key set. */
export function stripeEnabled(): boolean {
  return featureFlags.stripe && !!env.STRIPE_SECRET_KEY;
}

export type OfferedRail = {
  key: RailKey;
  label: string;
  /** For manual rails with a destination we show it; Stripe has none. */
  isCrypto: boolean;
};

/**
 * The rails offered to a buyer: every ENABLED rail, regardless of whether a
 * destination is pre-configured. The buyer picks a method at checkout; the
 * owner then sends the actual payment details manually from the order page
 * (admin → order → "Send payment details"), which fills the buyer's chat +
 * email with the real handle/address. So a rail needs no saved destination to
 * be selectable — an empty handle is never shown to the buyer. No order
 * minimums. Stripe is appended when enabled. `subtotalCents` is kept in the
 * signature for callers/compat but doesn't gate which rails show.
 */
export async function offeredRailsForSubtotal(
  _subtotalCents: number,
): Promise<OfferedRail[]> {
  const rails = await getManualRails();

  const offered: OfferedRail[] = rails
    .filter((r) => r.enabled)
    .map((r) => ({ key: r.key, label: railLabel(r.key), isCrypto: isCryptoRail(r.key) }));

  if (stripeEnabled()) {
    offered.push({ key: "stripe-card", label: railLabel("stripe-card"), isCrypto: false });
  }
  return offered;
}

/** A rail's saved config, for prefilling the admin "send details" composer. */
export async function railConfig(railKey: ManualRailKey): Promise<ManualRailConfig | null> {
  const rails = await getManualRails();
  return rails.find((r) => r.key === railKey) ?? null;
}

/**
 * Build the instruction snapshot for a manual rail at send time, filling the
 * template with this order's amount / destination / number. Returns null if the
 * rail isn't a usable manual rail (unconfigured, disabled, or not manual).
 */
export async function resolveManualRailSnapshot(
  railKey: RailKey,
  order: { number: string; totalCents: number },
): Promise<InstructionSnapshot | null> {
  if (!(MANUAL_RAIL_KEYS as readonly string[]).includes(railKey)) return null;
  const rails = await getManualRails();
  const r = rails.find((x) => x.key === railKey);
  if (!r || !r.enabled || !r.destination.trim()) return null;

  const destination = r.accountName.trim()
    ? `${r.destination.trim()} (${r.accountName.trim()})`
    : r.destination.trim();

  return {
    railKey,
    label: railLabel(railKey),
    destination,
    network: r.network,
    instructions: fillTemplate(r.instructions, {
      amount: formatPrice(order.totalCents),
      destination,
      orderNumber: order.number,
    }),
    sentAt: new Date().toISOString(),
  };
}

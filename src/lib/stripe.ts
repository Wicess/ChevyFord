import "server-only";
import Stripe from "stripe";
import { env } from "@/lib/env";

/**
 * Lazy Stripe client. Stripe is the SECONDARY, admin-toggleable rail — the app
 * must build and run with no Stripe keys, so we never construct the client at
 * import time. Callers gate on `stripeEnabled()` (lib/payment-methods) first;
 * this throws only if called without a key, which the gate prevents.
 */
let _stripe: Stripe | null = null;

export function stripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not set — Stripe rail is disabled.");
  }
  if (!_stripe) {
    // Pin to the account's default API version (omit the literal so the client
    // version drives it — avoids a brittle version-string type mismatch).
    _stripe = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return _stripe;
}

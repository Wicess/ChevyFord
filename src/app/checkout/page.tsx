import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { getShippingRates } from "@/lib/store-settings";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

// Read the admin-configured flat rate so the summary estimate matches what the
// server actually charges (repriceCart reads the same Setting).
export default async function CheckoutPage() {
  const rates = await getShippingRates();
  return (
    <CheckoutForm
      shippingCents={rates.standard_cents}
      freeThresholdCents={rates.free_threshold_cents}
    />
  );
}

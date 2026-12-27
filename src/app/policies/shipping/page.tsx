import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { SITE, CONTACT_EMAIL } from "@/lib/constants";
import { TrustPage } from "@/components/legal/trust-page";

export const metadata: Metadata = pageMeta({
  title: "Shipping Policy — Fast, Tracked Delivery to All 50 States",
  description:
    "How American Muscle Parts Direct ships: processing times, free shipping over $99, tracked delivery to every US state, and oversized/freight handling.",
  path: "/policies/shipping",
});

export default function ShippingPolicyPage() {
  return (
    <TrustPage
      title="Shipping Policy"
      intro="We ship road-tested Chevrolet and Ford parts to all 50 states with tracking on every order."
      updated="December 2026"
    >
      <h2>Where we ship</h2>
      <p>
        {SITE.name} ships to all 50 US states, including Alaska and Hawaii. Every order moves with a
        carrier tracking number so you can follow it to your door.
      </p>

      <h2>Processing time</h2>
      <p>
        In-stock parts are prepared for dispatch within 1–2 business days of a confirmed order.
        Once your payment is confirmed we generate your tracking and hand the package to the carrier.
        You&apos;ll get the tracking number by email and in your account.
      </p>

      <h2>Shipping cost</h2>
      <ul>
        <li>Orders of $99 or more ship free (standard ground).</li>
        <li>Standard ground shipping applies to orders under the free-shipping threshold.</li>
        <li>Expedited service is available at checkout where offered.</li>
        <li>
          Oversized or heavy items (body panels, large assemblies) ship by freight; the rate is shown
          at checkout before you pay.
        </li>
      </ul>

      <h2>Delivery estimates</h2>
      <p>
        Standard ground typically arrives in 2–7 business days depending on your location. Freight and
        oversized items may take longer and the carrier will coordinate delivery for larger shipments.
        Estimates are not guarantees — carrier delays outside our control can happen.
      </p>

      <h2>Tracking your order</h2>
      <p>
        Every shipment includes tracking. If you checked out as a guest, the tracking link is emailed
        to you; if you have an account, it appears under your orders.
      </p>

      <h2>Questions</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or use the chat button on any
        page and we&apos;ll help with shipping questions, delivery windows, or freight scheduling.
      </p>
    </TrustPage>
  );
}

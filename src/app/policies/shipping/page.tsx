import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { SITE, CONTACT_EMAIL } from "@/lib/constants";
import { TrustPage } from "@/components/legal/trust-page";

export const metadata: Metadata = pageMeta({
  title: "Shipping Policy — Fast, Tracked Delivery to All 50 States",
  description:
    "How American Muscle Parts Direct ships: processing times, flat $30 shipping, tracked delivery to every US state, and oversized/freight handling.",
  path: "/policies/shipping",
});

export default function ShippingPolicyPage() {
  return (
    <TrustPage
      title="Shipping Policy"
      intro="We ship road-tested Chevrolet and Ford parts to all 50 states with tracking on every order — and internationally on request."
      updated="December 2026"
    >
      <h2>Where we ship</h2>
      <p>
        {SITE.name} ships to all 50 US states, including Alaska and Hawaii. Every order moves with a
        carrier tracking number so you can follow it to your door. The US is our home market, so our
        flat $30 rate and fastest delivery windows are built around it.
      </p>

      <h2>International shipping</h2>
      <p>
        We ship internationally too. Online checkout is set up for US addresses, so for an order
        outside the US, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or use the chat
        button with your parts and delivery address — we&apos;ll confirm an international shipping
        quote and arrange payment and dispatch directly. International rates, duties and delivery
        times vary by destination and are quoted before you pay.
      </p>

      <h2>Processing time</h2>
      <p>
        In-stock parts are prepared for dispatch within 1–2 business days of a confirmed order.
        Once your payment is confirmed we generate your tracking and hand the package to the carrier.
        You&apos;ll get the tracking number by email and in your account.
      </p>

      <h2>Shipping cost</h2>
      <ul>
        <li>Flat $30 shipping on every order — one simple rate, no surprises at checkout.</li>
        <li>The $30 rate applies to all 50 states, including Alaska and Hawaii.</li>
        <li>
          Oversized or heavy items (body panels, large assemblies) still ship on the same flat $30
          rate; if an item needs special freight coordination we&apos;ll contact you first.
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

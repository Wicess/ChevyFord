import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { SITE, CONTACT_EMAIL } from "@/lib/constants";
import { TrustPage } from "@/components/legal/trust-page";

export const metadata: Metadata = pageMeta({
  title: "Returns & Warranty — 30-Day Returns on Corvette & Ford Parts",
  description:
    "Returns and warranty at American Muscle Parts Direct: 30-day returns on unused parts, how to start a return, warranty coverage, and fitment guarantees.",
  path: "/policies/returns",
});

export default function ReturnsPolicyPage() {
  return (
    <TrustPage
      title="Returns & Warranty"
      intro="Buy with confidence: a 30-day return window on unused parts and a straightforward warranty process."
      updated="December 2026"
    >
      <h2>30-day returns</h2>
      <p>
        You can return most parts within 30 days of delivery for a refund of the item price, provided
        they are unused, uninstalled, and in their original packaging with all hardware and
        documentation. Start a return by contacting us with your order number.
      </p>

      <h2>How to start a return</h2>
      <ol>
        <li>
          Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or use chat with your order
          number and the item you&apos;d like to return.
        </li>
        <li>We&apos;ll confirm eligibility and send return instructions.</li>
        <li>Ship the part back in its original packaging; we refund once it&apos;s received and inspected.</li>
      </ol>

      <h2>Fitment guarantee</h2>
      <p>
        We list verified fitment by year, make, model and (where it matters) engine and trim. If a part
        we confirmed as compatible doesn&apos;t fit your listed vehicle, contact us — we&apos;ll make it
        right.
      </p>

      <h2>Warranty</h2>
      <p>
        Parts are covered by the manufacturer&apos;s warranty where applicable; the coverage for a given
        part is noted on its product page. Warranty claims cover defects in materials or workmanship and
        do not cover normal wear, improper installation, racing/off-road abuse, or modification.
      </p>

      <h2>Non-returnable items</h2>
      <ul>
        <li>Installed or used parts, or parts with removed/altered packaging.</li>
        <li>Electrical components once installed, for safety reasons.</li>
        <li>Special-order or custom items, where noted on the product page.</li>
      </ul>

      <h2>Refunds</h2>
      <p>
        Approved refunds are issued to your original payment method or arrangement once the returned
        part is received and inspected. Original shipping is non-refundable unless the return is due to
        our error or a defective part.
      </p>

      <h2>Questions</h2>
      <p>
        Reach {SITE.shortName} at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or via chat and
        we&apos;ll walk you through it.
      </p>
    </TrustPage>
  );
}

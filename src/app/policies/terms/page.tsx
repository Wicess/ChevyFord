import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { SITE, CONTACT_EMAIL, TRADEMARK_DISCLAIMER } from "@/lib/constants";
import { TrustPage } from "@/components/legal/trust-page";

export const metadata: Metadata = pageMeta({
  title: "Terms of Service",
  description: `The terms that govern your use of ${SITE.name} and your purchases.`,
  path: "/policies/terms",
});

export default function TermsPage() {
  return (
    <TrustPage
      title="Terms of Service"
      intro={`These terms govern your use of ${SITE.name}.`}
      updated="December 2026"
    >
      <h2>Agreement</h2>
      <p>
        By using {SITE.name} ({SITE.domain}) or placing an order, you agree to these terms. If you
        don&apos;t agree, please don&apos;t use the site.
      </p>

      <h2>Products &amp; fitment</h2>
      <p>
        We work hard to describe parts and their vehicle compatibility accurately, including fitment by
        year, make, model, engine and trim. Confirm your vehicle details before ordering. Compatibility
        statements indicate that a part fits the named vehicle — they do not imply any affiliation with
        or endorsement by the vehicle&apos;s manufacturer.
      </p>

      <h2>Pricing &amp; orders</h2>
      <p>
        Prices are in US dollars. We may correct errors in price or description and cancel affected
        orders with a full refund of anything paid. An order is a request to buy; we confirm it once
        payment is verified.
      </p>

      <h2>Payment</h2>
      <p>
        Orders are paid through the payment options offered at checkout. For manually confirmed
        payments, your order is reserved once you submit payment details and is finalized when we verify
        receipt.
      </p>

      <h2>Emissions &amp; off-road parts</h2>
      <p>
        Some performance and emissions-related parts are labeled <em>off-road use only</em> or may require
        a CARB Executive Order for street use in California and other states that follow its standards.
        Where a part carries such a restriction it is marked on its product page. You are responsible for
        complying with the laws that apply where you drive.
      </p>

      <h2>Returns &amp; warranty</h2>
      <p>
        Returns and warranty are covered in our{" "}
        <a href="/policies/returns">Returns &amp; Warranty policy</a>, which forms part of these terms.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        To the fullest extent permitted by law, {SITE.name} is not liable for indirect or consequential
        damages, or for improper installation or use of parts. Installation should be performed by a
        qualified technician.
      </p>

      <h2>Trademarks</h2>
      <p>{TRADEMARK_DISCLAIMER}</p>

      <h2>Contact</h2>
      <p>
        Questions about these terms? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </TrustPage>
  );
}

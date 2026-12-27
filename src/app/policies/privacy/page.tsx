import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { SITE, CONTACT_EMAIL } from "@/lib/constants";
import { TrustPage } from "@/components/legal/trust-page";

export const metadata: Metadata = pageMeta({
  title: "Privacy Policy",
  description:
    "How American Muscle Parts Direct collects, uses, and protects your information when you shop with us.",
  path: "/policies/privacy",
});

export default function PrivacyPolicyPage() {
  return (
    <TrustPage
      title="Privacy Policy"
      intro={`How ${SITE.name} handles your information.`}
      updated="December 2026"
    >
      <h2>Information we collect</h2>
      <ul>
        <li>
          <strong>Order information</strong> — name, email, phone, and shipping address you provide at
          checkout, plus the items you buy.
        </li>
        <li>
          <strong>Account information</strong> — if you create an account, your email and a securely
          hashed password.
        </li>
        <li>
          <strong>Usage information</strong> — pages viewed and approximate location (city/region/country
          from your connection), tied to an anonymous site cookie so we can understand and improve the
          store. We filter out automated bot traffic.
        </li>
        <li>
          <strong>Messages</strong> — anything you send us through chat, contact forms, or email.
        </li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To process and ship your orders and provide support.</li>
        <li>To confirm payments and prevent fraud.</li>
        <li>To improve the store, our fitment data, and our content.</li>
        <li>To send order updates, and — only if you opt in — occasional promotions you can unsubscribe from anytime.</li>
      </ul>

      <h2>Sharing</h2>
      <p>
        We don&apos;t sell your personal information. We share it only with the service providers needed
        to run the store — shipping carriers, payment facilitators, email delivery, and hosting — and
        where required by law.
      </p>

      <h2>Cookies</h2>
      <p>
        We use a first-party cookie to keep your cart and recognize your session for support and
        analytics. You can clear or block cookies in your browser; some features (like your cart) need
        them to work.
      </p>

      <h2>Your choices</h2>
      <p>
        You can request access to, correction of, or deletion of your personal information, and you can
        unsubscribe from marketing email at any time. Email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> to make a request.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about this policy? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </TrustPage>
  );
}

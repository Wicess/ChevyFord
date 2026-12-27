import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { CONTACT_EMAIL, SITE } from "@/lib/constants";
import { ContactForm } from "@/components/contact/contact-form";

export const metadata: Metadata = pageMeta({
  title: "Contact — Chevy & Ford Parts Help, Fitment & Orders",
  description:
    "Get in touch with American Muscle Parts Direct for fitment help, availability, order status, or anything else. We reply fast.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
      <h1 className="font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
        Contact us
      </h1>
      <p className="mt-3 text-base leading-relaxed text-muted-foreground">
        Questions about fitment, availability, or an order? Send us a message and we&apos;ll get right
        back to you. You can also email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent hover:underline">
          {CONTACT_EMAIL}
        </a>{" "}
        or use the chat button on any page.
      </p>

      <div className="mt-8">
        <ContactForm />
      </div>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
        {SITE.name} is an independent parts retailer. We usually reply within one business day.
      </p>
    </div>
  );
}

import type { Metadata } from "next";
import { Mail, MessagesSquare, Clock, Truck, ShieldCheck, BadgeCheck } from "lucide-react";
import { pageMeta } from "@/lib/seo";
import { CONTACT_EMAIL, SITE } from "@/lib/constants";
import { ContactForm } from "@/components/contact/contact-form";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbSchema } from "@/lib/schema";

export const metadata: Metadata = pageMeta({
  title: "Contact — Corvette & Ford Parts Help, Fitment & Orders",
  description:
    "Get in touch with American Muscle Parts Direct for fitment help, availability, order status, or anything else. We reply fast.",
  path: "/contact",
});

const METHODS = [
  {
    icon: Mail,
    title: "Email us",
    value: CONTACT_EMAIL,
    href: `mailto:${CONTACT_EMAIL}`,
    note: "Replies within one business day.",
  },
  {
    icon: MessagesSquare,
    title: "Live chat",
    value: "Chat button, any page",
    href: null,
    note: "Real-time fitment help, bottom-right.",
  },
  {
    icon: Clock,
    title: "Order help",
    value: "Have your order number ready",
    href: null,
    note: "Track status at /orders anytime.",
  },
] as const;

const TRUST = [
  { icon: Truck, label: "Ships to all 50 states" },
  { icon: BadgeCheck, label: "Verified fitment" },
  { icon: ShieldCheck, label: "Independent specialist" },
] as const;

export default function ContactPage() {
  return (
    <div className="relative isolate overflow-hidden bg-[var(--c-bg)]">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />
      {/* quiet torch glow, no stock photo */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-[-6%] top-[-10%] h-72 w-72 rounded-full bg-primary/15 blur-[130px]" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[var(--c-bg)] to-transparent" />
      </div>

      <div className="container py-12 md:py-16 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.92fr_1.08fr] lg:gap-16">
          {/* ── Left: pitch + ways to reach us ── */}
          <div className="rise">
            {/* Mobile drops the red kicker (looked AI-templated); kept on md+. */}
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[color:var(--c-ink-3)] max-md:hidden">
              Talk to a specialist
            </p>
            <h1 className="mt-4 font-display text-4xl font-bold uppercase leading-[0.92] tracking-[-0.02em] text-balance max-md:text-center md:text-5xl">
              Get in <span className="chrome-text animate-sheen">touch.</span>
            </h1>
            {/* Mobile: centered torch wave under the (centered) title. */}
            <span className="title-wave mt-5 md:hidden" aria-hidden />
            <p className="mt-5 max-w-md text-pretty text-base leading-relaxed text-[color:var(--c-ink-2)] max-md:mx-auto max-md:text-justify">
              Questions about fitment, availability, or an order? Send a message and we&apos;ll get
              right back to you — or email{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-primary hover:underline">
                {CONTACT_EMAIL}
              </a>{" "}
              or use the chat button on any page.
            </p>

            <div className="mt-8 space-y-3">
              {METHODS.map(({ icon: Icon, title, value, href, note }, i) => {
                const inner = (
                  <>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[color:var(--c-ink-3)]">
                        {title}
                      </span>
                      <span className="truncate font-medium text-[color:var(--c-ink)]">{value}</span>
                      <span className="text-xs text-[color:var(--c-ink-3)]">{note}</span>
                    </span>
                  </>
                );
                const cls =
                  "flex items-center gap-4 rounded-2xl border border-[color:var(--c-line)] bg-[var(--c-panel)] p-4 transition-colors hover:border-primary/40 max-md:opacity-0 max-md:animate-fade-in max-md:active:scale-[0.98]";
                // Mobile-only staggered entrance (opacity-0 base prevents the
                // pre-delay flash; fade-in's `forwards` leaves it visible, and
                // under reduced-motion it completes instantly). Desktop: inert.
                const style = { animationDelay: `${i * 90}ms` };
                return href ? (
                  <a key={title} href={href} className={cls} style={style}>
                    {inner}
                  </a>
                ) : (
                  <div key={title} className={cls} style={style}>
                    {inner}
                  </div>
                );
              })}
            </div>

            <div
              className="mt-6 flex flex-wrap gap-2.5 max-md:justify-center max-md:opacity-0 max-md:animate-fade-in"
              style={{ animationDelay: "320ms" }}
            >
              {TRUST.map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--c-line)] bg-[var(--c-panel-2)] px-3 py-1 text-xs font-medium text-[color:var(--c-ink-2)]"
                >
                  <Icon className="h-3.5 w-3.5 text-primary" />
                  {label}
                </span>
              ))}
            </div>
          </div>

          {/* ── Right: the form, framed as a premium card ── */}
          <div className="rise [animation-delay:120ms]">
            <div className="rounded-[1.5rem] border border-[color:var(--c-line)] bg-[var(--c-panel-92)] p-6 shadow-soft-xl backdrop-blur-xl md:p-8">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold uppercase tracking-tight text-[color:var(--c-ink)]">
                  Send a message
                </h2>
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                  Fast reply
                </span>
              </div>
              <ContactForm />
              <p className="mt-6 text-xs leading-relaxed text-[color:var(--c-ink-3)]">
                {SITE.name} is an independent parts retailer. We usually reply within one business
                day; your message also reaches us in live chat.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

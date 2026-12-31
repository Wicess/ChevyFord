import Link from "next/link";
import Image from "next/image";
import { ShieldCheck, Truck, MapPin, CreditCard } from "lucide-react";
import { SITE, FOOTER_LINKS, TRADEMARK_DISCLAIMER, MAKES } from "@/lib/constants";
import { InstallPWA } from "@/components/pwa/install-pwa";
import { getGenerationHubLinks } from "@/lib/part-links";
import type { LinkItem } from "@/lib/part-links";
import { getManualRails, stripeEnabled } from "@/lib/payment-methods";
import { RAIL_LOGO, railLabel, type RailKey } from "@/lib/payment-rails";
import { getSocialLinks } from "@/lib/social-links.server";
import { SOCIAL_KEYS, SOCIAL_META, socialHref } from "@/lib/social-links";
import { SocialIcon } from "@/components/layout/social-icons";
import { Reveal } from "@/components/motion/reveal";

// Year range from a generation link's detail ("2020–present · 5 parts" → "2020–present").
const genYears = (detail?: string) => detail?.split("·")[0]?.trim() ?? "";

const COLUMNS: { heading: string; links: readonly { label: string; href: string }[] }[] = [
  { heading: "Shop", links: FOOTER_LINKS.shop },
  { heading: "Help", links: FOOTER_LINKS.help },
  { heading: "Legal", links: FOOTER_LINKS.legal },
];

const TRUST = [
  { icon: ShieldCheck, label: "Road-tested quality" },
  { icon: Truck, label: "$30 flat-rate US shipping" },
  { icon: MapPin, label: "All 50 states + international" },
] as const;

// Short chip label: the generation name without the trailing " parts".
const chipLabel = (l: LinkItem) => l.label.replace(/\s+parts$/i, "");

export async function Footer() {
  const year = new Date().getFullYear();
  // Only indexable generation hubs (>= 3 fitting parts) come back, so these never go thin.
  // Cached under the catalogue tag (5-min TTL) → shared across every page, no per-request DB cost.
  const [corvetteGens, mustangGens, manualRails, social] = await Promise.all([
    getGenerationHubLinks("corvette"),
    getGenerationHubLinks("mustang"),
    getManualRails(),
    getSocialLinks(),
  ]);
  const genMarques = [
    { marque: "Corvette", items: corvetteGens },
    { marque: "Mustang", items: mustangGens },
  ].filter((g) => g.items.length > 0);

  // Payment brands we actually accept → enabled rails with a destination set,
  // plus the card rail when Stripe is live. Logos surface the brand marks.
  const acceptedRails: { key: RailKey; label: string; logo: string | null }[] = manualRails
    .filter((r) => r.enabled && r.destination.trim().length > 0)
    .map((r) => ({ key: r.key, label: railLabel(r.key), logo: RAIL_LOGO[r.key] }));
  if (stripeEnabled()) {
    acceptedRails.push({
      key: "stripe-card",
      label: railLabel("stripe-card"),
      logo: RAIL_LOGO["stripe-card"],
    });
  }

  // Social/contact links the owner has set — each only shows once configured.
  const socialItems = SOCIAL_KEYS.filter((k) => social[k]).map((k) => ({
    key: k,
    href: socialHref(k, social[k]!),
    label: SOCIAL_META[k].label,
    external: k !== "phone",
  }));

  return (
    <footer className="relative isolate overflow-hidden border-t border-black/10 bg-[#e7e9ee] text-neutral-700 dark:border-white/10 dark:bg-brand-ink dark:text-brand-silver">
      {/* Giant wordmark watermark — a dark-mode flourish; it can't read on a light base */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-[-14%] z-0 hidden justify-center dark:flex"
        aria-hidden
      >
        <Image
          src="/brand/amp-wordmark-stacked.webp"
          alt=""
          width={459}
          height={297}
          className="footer-bip w-[min(1280px,150%)] max-w-none select-none blur-[1.5px]"
        />
      </div>
      {/* Light-waves drifting across the base at different speeds */}
      <div className="footer-wave" aria-hidden />
      {/* Torch top seam + wash */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-px bg-gradient-to-r from-transparent via-primary/55 to-transparent"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute left-1/2 top-0 z-0 h-44 w-[72%] -translate-x-1/2 bg-[radial-gradient(60%_100%_at_50%_0%,hsl(var(--primary)/0.12),transparent_72%)]"
        aria-hidden
      />

      <div className="container relative z-10 pt-16 pb-28 lg:pb-16">
        <Reveal className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          {/* Brand blurb + trust row — centered as one block on mobile */}
          <div className="max-md:flex max-md:flex-col max-md:items-center max-md:text-center">
            {/* Chrome stacked wordmark sits on a dark plate in light mode so it stays legible */}
            <Link
              href="/"
              aria-label="American Muscle Parts Direct — home"
              className="inline-block w-fit rounded-2xl bg-[#0a0b0d] p-4 leading-[0] dark:bg-transparent dark:p-0"
            >
              <Image
                src="/brand/amp-wordmark-stacked.webp"
                alt="American Muscle Parts Direct"
                width={99}
                height={64}
                className="block h-16 w-[99px] max-w-none select-none"
              />
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-neutral-600 dark:text-brand-chrome/80">
              Road-tested {MAKES.join(" & ")} performance and restoration parts, matched to your
              exact vehicle and shipped to all 50 states.
            </p>
            <ul className="mt-6 space-y-2.5">
              {TRUST.map((t) => (
                <li
                  key={t.label}
                  className="flex items-center gap-2.5 text-xs text-neutral-600 max-md:justify-center dark:text-brand-chrome/70"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/12 text-primary ring-1 ring-inset ring-primary/20">
                    <t.icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                  </span>
                  {t.label}
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <InstallPWA />
            </div>
          </div>

          {/* On mobile these three become a balanced 2-col index (Legal centred
              across the base). md:contents dissolves the wrapper so desktop keeps
              the original 4-column grid exactly. */}
          <div className="max-md:grid max-md:grid-cols-2 max-md:gap-x-6 max-md:gap-y-9 max-md:[&>*:last-child]:col-span-2 md:contents">
            {COLUMNS.map((col) => (
              <nav key={col.heading} aria-label={col.heading} className="max-md:text-center">
                <h2 className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-neutral-900 dark:text-brand-chrome">
                  {col.heading}
                </h2>
                <span className="mt-3 block h-px w-8 bg-primary/40 max-md:mx-auto" aria-hidden />
                <ul className="mt-4 space-y-2.5 max-md:text-center">
                  {col.links.map((lnk) => (
                    <li key={lnk.href}>
                      <Link
                        href={lnk.href}
                        className="group/link inline-flex items-center text-sm text-neutral-600 transition-colors hover:text-neutral-900 dark:text-brand-chrome/70 dark:hover:text-brand-silver"
                      >
                        <span className="mr-0 h-px w-0 bg-primary transition-all duration-300 ease-smooth group-hover/link:mr-2 group-hover/link:w-4" />
                        {lnk.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </Reveal>

        {/* Shop by generation — the enthusiast search surface, linked site-wide. */}
        {genMarques.length > 0 && (
          <Reveal
            delay={60}
            className="mt-12 border-t border-black/10 pt-8 dark:border-white/10"
          >
            <h2 className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-neutral-900 max-md:text-center dark:text-brand-chrome">
              Shop by generation
            </h2>
            <span className="mt-3 block h-px w-8 bg-primary/40 max-md:mx-auto" aria-hidden />

            {/* Desktop (md+): the original pill index — unchanged. */}
            <div className="mt-5 hidden gap-6 sm:grid-cols-2 md:grid">
              {genMarques.map((g) => (
                <nav key={g.marque} aria-label={`${g.marque} by generation`}>
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-neutral-500 dark:text-brand-chrome/60">
                    {g.marque}
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {g.items.map((it) => (
                      <li key={it.href}>
                        <Link
                          href={it.href}
                          className="inline-flex items-center rounded-full border border-black/10 bg-black/[0.03] px-3 py-1 text-xs text-neutral-700 transition-colors hover:border-primary/40 hover:text-neutral-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-brand-chrome/80 dark:hover:border-primary/50 dark:hover:text-brand-silver"
                        >
                          {chipLabel(it)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>

            {/* Mobile: a classic editorial index — marque heading over
                hairline-ruled rows (generation name · year range). */}
            <div className="mt-7 space-y-8 md:hidden">
              {genMarques.map((g) => (
                <nav key={g.marque} aria-label={`${g.marque} by generation`}>
                  <p className="text-center text-[11px] font-medium uppercase tracking-[0.3em] text-neutral-500 dark:text-brand-chrome/60">
                    {g.marque}
                  </p>
                  <ul className="mt-3 divide-y divide-black/[0.07] border-y border-black/[0.07] dark:divide-white/[0.07] dark:border-white/[0.07]">
                    {g.items.map((it) => (
                      <li key={it.href}>
                        <Link
                          href={it.href}
                          className="group flex items-baseline justify-between gap-4 py-2.5 text-sm text-neutral-700 transition-colors hover:text-primary active:scale-[0.99] dark:text-brand-chrome/85 dark:hover:text-primary"
                        >
                          <span className="font-display font-medium tracking-wide">
                            {chipLabel(it)}
                          </span>
                          {genYears(it.detail) && (
                            <span className="shrink-0 font-mono text-[11px] tracking-wide text-neutral-400 transition-colors group-hover:text-primary/80 dark:text-brand-chrome/45">
                              {genYears(it.detail)}
                            </span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </Reveal>
        )}

        {/* Accepted payments + social — each only renders once the owner sets it. */}
        {(acceptedRails.length > 0 || socialItems.length > 0) && (
          <Reveal
            delay={100}
            className="mt-12 flex flex-col gap-8 border-t border-black/10 pt-8 dark:border-white/10 max-md:items-center md:flex-row md:items-start md:justify-between"
          >
            {acceptedRails.length > 0 && (
              <div className="max-md:text-center">
                <h2 className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-neutral-900 max-md:text-center dark:text-brand-chrome">
                  We accept
                </h2>
                <span className="mt-3 block h-px w-8 bg-primary/40 max-md:mx-auto" aria-hidden />
                <ul className="mt-4 flex flex-wrap items-center gap-2 max-md:justify-center">
                  {acceptedRails.map((r) => (
                    <li key={r.key}>
                      {r.logo ? (
                        <span
                          className="flex h-9 w-14 items-center justify-center rounded-md bg-white ring-1 ring-black/10"
                          title={r.label}
                        >
                          <Image
                            src={r.logo}
                            alt={r.label}
                            width={48}
                            height={28}
                            className="h-5 w-auto object-contain"
                          />
                        </span>
                      ) : (
                        <span
                          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-medium text-neutral-700 ring-1 ring-black/10"
                          title={r.label}
                        >
                          <CreditCard className="h-4 w-4" strokeWidth={1.9} />
                          Cards
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {socialItems.length > 0 && (
              <div className="max-md:text-center md:text-right">
                <h2 className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-neutral-900 max-md:text-center dark:text-brand-chrome">
                  Follow us
                </h2>
                <span className="mt-3 block h-px w-8 bg-primary/40 max-md:mx-auto md:ml-auto" aria-hidden />
                <ul className="mt-4 flex flex-wrap items-center gap-2.5 max-md:justify-center md:justify-end">
                  {socialItems.map((s) => (
                    <li key={s.key}>
                      <a
                        href={s.href}
                        {...(s.external
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                        aria-label={s.key === "phone" ? `Call us: ${social.phone}` : s.label}
                        className="group flex h-10 w-10 items-center justify-center rounded-xl bg-black/[0.04] text-neutral-600 ring-1 ring-inset ring-black/10 transition-all hover:-translate-y-0.5 hover:bg-primary hover:text-white hover:ring-primary dark:bg-white/[0.05] dark:text-brand-chrome/80 dark:ring-white/10 dark:hover:text-white"
                      >
                        <SocialIcon platform={s.key} className="h-[18px] w-[18px]" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Reveal>
        )}

        <Reveal delay={60}>
          {/* Trademark / non-affiliation disclaimer */}
          <p className="mt-14 border-t border-black/10 pt-6 text-xs leading-relaxed text-neutral-500 max-md:text-justify dark:border-white/10 dark:text-brand-chrome/55">
            {TRADEMARK_DISCLAIMER}
          </p>

          {/* Copyright + developer credit (credit stays left on mobile per the
              standing W!CE placement rule) */}
          <div className="mt-6 flex flex-col-reverse items-start justify-between gap-4 md:flex-row md:items-center">
            <p className="text-xs text-neutral-500 dark:text-brand-chrome/55">
              © {year} {SITE.name}. All rights reserved.
            </p>

            <a
              href="mailto:kenj52974@gmail.com"
              aria-label="Contact the developer, W!CE"
              className="group inline-flex items-baseline gap-2 self-start md:self-auto"
            >
              <span className="text-[10px] font-medium uppercase tracking-[0.4em] text-neutral-500/70 transition-opacity duration-300 group-hover:text-neutral-700 dark:text-brand-silver/30 dark:group-hover:text-brand-silver/60">
                Developed by
              </span>
              <span className="chrome-text animate-sheen font-display text-lg font-bold tracking-wide">
                W!CE
              </span>
            </a>
          </div>
        </Reveal>
      </div>
    </footer>
  );
}

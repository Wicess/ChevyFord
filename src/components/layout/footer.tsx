import Link from "next/link";
import Image from "next/image";
import { ShieldCheck, Truck, MapPin } from "lucide-react";
import { SITE, FOOTER_LINKS, TRADEMARK_DISCLAIMER, MAKES } from "@/lib/constants";
import { Wordmark } from "./wordmark";
import { InstallPWA } from "@/components/pwa/install-pwa";

const COLUMNS: { heading: string; links: readonly { label: string; href: string }[] }[] = [
  { heading: "Shop", links: FOOTER_LINKS.shop },
  { heading: "Help", links: FOOTER_LINKS.help },
  { heading: "Legal", links: FOOTER_LINKS.legal },
];

const TRUST = [
  { icon: ShieldCheck, label: "Road-tested quality" },
  { icon: Truck, label: "$30 flat-rate shipping" },
  { icon: MapPin, label: "Ships to all 50 states" },
] as const;

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative isolate overflow-hidden border-t border-white/10 bg-brand-ink text-brand-silver">
      {/* Giant wordmark watermark bleeding off the base — slow "bip" pulse */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-[-14%] z-0 flex justify-center"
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
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          {/* Brand blurb + trust row */}
          <div>
            <Wordmark variant="stacked" className="h-16" />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-brand-chrome/80">
              Road-tested {MAKES.join(" & ")} performance and restoration parts, matched to your
              exact vehicle and shipped to all 50 states.
            </p>
            <ul className="mt-6 space-y-2.5">
              {TRUST.map((t) => (
                <li key={t.label} className="flex items-center gap-2.5 text-xs text-brand-chrome/70">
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

          {COLUMNS.map((col) => (
            <nav key={col.heading} aria-label={col.heading}>
              <h2 className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-brand-chrome">
                {col.heading}
              </h2>
              <span className="mt-3 block h-px w-8 bg-primary/40" aria-hidden />
              <ul className="mt-4 space-y-2.5">
                {col.links.map((lnk) => (
                  <li key={lnk.href}>
                    <Link
                      href={lnk.href}
                      className="group/link inline-flex items-center text-sm text-brand-chrome/70 transition-colors hover:text-brand-silver"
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

        {/* Trademark / non-affiliation disclaimer */}
        <p className="mt-14 border-t border-white/10 pt-6 text-xs leading-relaxed text-brand-chrome/55">
          {TRADEMARK_DISCLAIMER}
        </p>

        {/* Copyright + developer credit */}
        <div className="mt-6 flex flex-col-reverse items-start justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-xs text-brand-chrome/55">
            © {year} {SITE.name}. All rights reserved.
          </p>

          <a
            href="mailto:kenj52974@gmail.com"
            aria-label="Contact the developer, W!CE"
            className="group inline-flex items-baseline gap-2 self-start sm:self-auto"
          >
            <span className="text-[10px] font-medium uppercase tracking-[0.4em] text-brand-silver/30 transition-opacity duration-300 group-hover:text-brand-silver/60">
              Developed by
            </span>
            <span className="chrome-text animate-sheen font-display text-lg font-bold tracking-wide">
              W!CE
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
}

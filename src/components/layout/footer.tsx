import Link from "next/link";
import { SITE, FOOTER_LINKS, TRADEMARK_DISCLAIMER, MAKES } from "@/lib/constants";
import { Wordmark } from "./wordmark";

const COLUMNS: { heading: string; links: readonly { label: string; href: string }[] }[] = [
  { heading: "Shop", links: FOOTER_LINKS.shop },
  { heading: "Help", links: FOOTER_LINKS.help },
  { heading: "Legal", links: FOOTER_LINKS.legal },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-border bg-brand-ink text-brand-silver">
      <div className="container py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          {/* Brand blurb */}
          <div>
            <Wordmark variant="stacked" className="h-16" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-brand-chrome/80">
              Road-tested {MAKES.join(" & ")} performance and restoration parts, matched to your
              exact vehicle and shipped to all 50 states.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.heading} aria-label={col.heading}>
              <h2 className="font-display text-xs font-semibold uppercase tracking-[0.16em] text-brand-chrome">
                {col.heading}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((lnk) => (
                  <li key={lnk.href}>
                    <Link
                      href={lnk.href}
                      className="text-sm text-brand-chrome/70 transition-colors hover:text-brand-silver"
                    >
                      {lnk.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Trademark / non-affiliation disclaimer */}
        <p className="mt-12 border-t border-white/10 pt-6 text-xs leading-relaxed text-brand-chrome/55">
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

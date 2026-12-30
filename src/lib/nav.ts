/**
 * Primary-navigation types + a static fallback.
 *
 * The live nav is built from the catalog in `lib/nav-data.ts` (`buildPrimaryNav`)
 * so it only ever lists marques, models and collections that actually have parts
 * — and so Corvette sits under Chevrolet and Mustang under Ford (one marque per
 * menu). This module keeps the shared types and a minimal fallback used if the
 * live build is ever unavailable.
 */
export type NavLink = { label: string; href: string; note?: string };
export type NavGroup = { heading: string; links: NavLink[] };
export type NavItem = {
  label: string;
  href: string;
  /** When present, the item opens a mega-menu / accordion of groups. */
  groups?: NavGroup[];
};

/** Safe, DB-free fallback (no sub-menus) if the live nav can't be built. */
export const FALLBACK_NAV: NavItem[] = [
  { label: "Chevrolet", href: "/parts/chevrolet" },
  { label: "Ford", href: "/parts/ford" },
  { label: "Performance", href: "/parts/performance" },
  { label: "Accessories", href: "/parts/accessories" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

/**
 * Primary navigation — the IA agreed in the plan:
 * Home · Corvette · Chevy · Mustang · Ford · Performance · Restoration ·
 * Accessories · Shop by Vehicle · Blog · Contact.
 *
 * Marque menus expose the generation hubs (the primary generation SEO surface)
 * and the top models. Flat links point at the canonical browse hubs; products
 * live at /parts/[slug] and are linked FROM these hubs (see plan URL decision).
 */
import {
  CORVETTE_GENERATIONS,
  MUSTANG_GENERATIONS,
  CHEVY_MODELS,
  FORD_MODELS,
} from "@/lib/constants";
import { slugify } from "@/lib/utils";

export type NavLink = { label: string; href: string; note?: string };
export type NavGroup = { heading: string; links: NavLink[] };
export type NavItem = {
  label: string;
  href: string;
  /** When present, the item opens a mega-menu / accordion of groups. */
  groups?: NavGroup[];
};

const corvetteGroups: NavGroup[] = [
  {
    heading: "By Generation",
    links: CORVETTE_GENERATIONS.map((g) => ({
      label: `${g.code} Corvette`,
      href: `/corvette/${g.code.toLowerCase()}`,
      note: g.years,
    })),
  },
  {
    heading: "Shop",
    links: [
      { label: "All Corvette Parts", href: "/parts/chevrolet/corvette" },
      { label: "Corvette Performance", href: "/parts/chevrolet/corvette?collection=performance" },
      { label: "Corvette Restoration", href: "/parts/chevrolet/corvette?collection=restoration" },
    ],
  },
];

const mustangGroups: NavGroup[] = [
  {
    heading: "By Generation",
    links: MUSTANG_GENERATIONS.map((g) => ({
      label: `${g.code} Mustang`,
      href: `/mustang/${slugify(g.code)}`,
      note: g.years,
    })),
  },
  {
    heading: "Shop",
    links: [
      { label: "All Mustang Parts", href: "/parts/ford/mustang" },
      { label: "Mustang Performance", href: "/parts/ford/mustang?collection=performance" },
      { label: "Mustang Restoration", href: "/parts/ford/mustang?collection=restoration" },
    ],
  },
];

const chevyGroups: NavGroup[] = [
  {
    heading: "Chevrolet Models",
    links: CHEVY_MODELS.map((m) => ({
      label: m,
      href: `/parts/chevrolet/${slugify(m)}`,
    })),
  },
];

const fordGroups: NavGroup[] = [
  {
    heading: "Ford Models",
    links: FORD_MODELS.map((m) => ({
      label: m,
      href: `/parts/ford/${slugify(m)}`,
    })),
  },
];

export const PRIMARY_NAV: NavItem[] = [
  { label: "Corvette", href: "/parts/chevrolet/corvette", groups: corvetteGroups },
  { label: "Chevy", href: "/parts/chevrolet", groups: chevyGroups },
  { label: "Mustang", href: "/parts/ford/mustang", groups: mustangGroups },
  { label: "Ford", href: "/parts/ford", groups: fordGroups },
  { label: "Performance", href: "/parts/performance" },
  { label: "Restoration", href: "/parts/restoration" },
  { label: "Accessories", href: "/parts/accessories" },
  { label: "Shop by Vehicle", href: "/fitment" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

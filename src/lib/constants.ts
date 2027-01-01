/**
 * SINGLE SOURCE OF TRUTH for the site's public origin and brand facts.
 *
 * Everything that emits an absolute URL — sitemap, robots, canonical/OG tags,
 * JSON-LD, RSS self-link, IndexNow pings, transactional emails, checkout
 * redirects — resolves through this. Nothing should hardcode the domain.
 *
 * To move the entire site to a new domain: set NEXT_PUBLIC_SITE_URL on the new
 * deploy and ship. Every absolute URL, brand mention, and contact email
 * re-stamps itself — no code edits.
 *
 * Brand is CONFIRMED: "American Muscle Parts Direct" (americanmusclepartsdirect.com).
 * `managementName`/`managementAddress` (the operating legal entity) are still
 * placeholders pending the client — swap them here once; everything reads here.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  process.env.NEXT_PUBLIC_APP_URL ??
  "https://americanmusclepartsdirect.com"
).replace(/\/+$/, "");

/** Bare host (no scheme/path), e.g. "americanmusclepartsdirect.com". Derived. */
export const SITE_DOMAIN = SITE_URL.replace(/^https?:\/\//, "").replace(/\/.*$/, "");

/** Public contact address — the real monitored mailbox (sales@) unless overridden. */
export const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? `sales@${SITE_DOMAIN}`;

/**
 * Origin that serves product/hero imagery (public Cloudflare R2 bucket). Not a
 * secret — it already appears in every public image URL. Used only to emit a
 * `<link rel="preconnect">` so the LCP image handshake starts early. Override
 * with NEXT_PUBLIC_IMAGE_ORIGIN if the bucket's public host ever changes.
 */
export const IMAGE_ORIGIN =
  process.env.NEXT_PUBLIC_IMAGE_ORIGIN ??
  "https://pub-f4b3c28014ff46cbaad726e175bae601.r2.dev";

/** Brand promise / positioning line. */
export const BRAND_PROMISE =
  "The right parts. The right fit. The confidence to keep your muscle on the road.";

export const SITE = {
  name: "American Muscle Parts Direct",
  shortName: "AMP Direct",
  description:
    "Premium, road-tested spare parts for Corvette and Ford — Corvette C3 to C8, Mustang, F-150 and more. Verified fitment by year, make and model. Fast, tracked shipping to all 50 states.",
  url: SITE_URL,
  domain: SITE_DOMAIN,
  twitter: "",
  email: CONTACT_EMAIL,
  // Operating entity named in the Terms, contact page, and CAN-SPAM sender
  // identity — the single source of truth. TODO: replace with the real entity.
  managementName: "American Muscle Parts Direct",
  managementAddress: "",
} as const;

/**
 * Nominative-fair-use disclaimer. Chevrolet/Corvette marks belong to General
 * Motors; Ford/Mustang marks belong to Ford Motor Company. We sell compatible
 * aftermarket/replacement parts and are not affiliated with either automaker.
 * Rendered in the footer and on product/vehicle pages.
 */
export const TRADEMARK_DISCLAIMER =
  "Chevrolet, Corvette, Ford, Mustang, F-150 and all related names, marks and model designations are trademarks of their respective automakers (General Motors and Ford Motor Company). " +
  `${SITE.name} is an independent parts retailer and is not affiliated with, sponsored by, or endorsed by General Motors or Ford. ` +
  "Vehicle names are used only to indicate part compatibility.";

export const ANNOUNCEMENT_MESSAGES = [
  "$30 flat-rate shipping — ships to all 50 states",
  "Verified fitment — parts matched to your exact vehicle",
  "Road-tested, premium-grade parts",
  "Fast, tracked shipping to all 50 states",
] as const;

/** The two makes the business sells. Drives fitment + SEO surfaces. */
export const MAKES = ["Chevrolet", "Ford"] as const;

/**
 * What shoppers see for each make. Every Chevrolet part we stock is a Corvette
 * part, so the marque is presented — and routed (/parts/corvette) — as Corvette.
 * The make stays "Chevrolet" in the data, because fitment must name the real
 * automaker. Old /parts/chevrolet URLs 301 here (next.config.ts).
 */
export const MAKE_LABEL: Record<string, string> = { Chevrolet: "Corvette", Ford: "Ford" };
export const MAKE_URL_SLUG: Record<string, string> = { Chevrolet: "corvette", Ford: "ford" };
export function makeLabel(make: string): string {
  return MAKE_LABEL[make] ?? make;
}

/**
 * Corvette generations (C1–C8) — a first-class Corvette SEO surface; buyers
 * search by generation. A generation only gets an indexable page where demand
 * + ≥3 in-stock fitting parts exist.
 */
export const CORVETTE_GENERATIONS = [
  { code: "C1", years: "1953–1962" },
  { code: "C2", years: "1963–1967" },
  { code: "C3", years: "1968–1982" },
  { code: "C4", years: "1984–1996" },
  { code: "C5", years: "1997–2004" },
  { code: "C6", years: "2005–2013" },
  { code: "C7", years: "2014–2019" },
  { code: "C8", years: "2020–present" },
] as const;

/**
 * Ford Mustang generations — the Mustang equivalent of the Corvette gen hubs.
 * Enthusiasts search by generation code (Fox-body, SN95, S197, S550, S650).
 */
export const MUSTANG_GENERATIONS = [
  { code: "Gen 1", years: "1964½–1973" },
  { code: "Mustang II", years: "1974–1978" },
  { code: "Fox-body", years: "1979–1993" },
  { code: "SN95", years: "1994–2004" },
  { code: "S197", years: "2005–2014" },
  { code: "S550", years: "2015–2023" },
  { code: "S650", years: "2024–present" },
] as const;

export const CHEVY_MODELS = [
  "Corvette",
  "Camaro",
  "Silverado 1500",
  "Silverado 2500 HD",
  "Tahoe",
  "Suburban",
  "Equinox",
  "Malibu",
  "Traverse",
  "Blazer",
  "Colorado",
  "Impala",
] as const;

export const FORD_MODELS = [
  "Mustang",
  "F-150",
  "F-250 Super Duty",
  "Bronco",
  "Explorer",
  "Ranger",
  "Escape",
  "Edge",
  "Expedition",
  "Focus",
  "Fusion",
  "Maverick",
] as const;

/** Top-level part categories (also the category SEO hubs). */
export const PART_CATEGORIES = [
  "Engine",
  "Transmission & Drivetrain",
  "Brakes",
  "Suspension & Steering",
  "Exhaust",
  "Cooling",
  "Electrical",
  "Hoods",
  "Roofs & Tops",
  "Fenders & Body Panels",
  "Bumpers & Aero",
  "Interior",
  "Wheels & Tires",
  "Performance",
  "Fluids & Maintenance",
] as const;

/**
 * Cross-cutting collections layered OVER the engineering categories (a part can
 * be both "Brakes" and "Performance", or "Interior" and "Restoration"). These
 * back the Performance / Restoration / Accessories nav sections and SEO hubs.
 */
export const PART_COLLECTIONS = ["Performance", "Restoration", "Accessories"] as const;

export const PART_CONDITIONS = ["NEW", "OEM", "REMANUFACTURED", "USED"] as const;

// Flat-rate shipping: a single $30 fee on every order, all 50 states. The
// legacy free-threshold/expedited/freight tiers are retained only so older
// callers type-check; the live calc is a flat `standard_cents`.
export const SHIPPING_RATES = {
  free_threshold_cents: Number.MAX_SAFE_INTEGER, // free shipping disabled (flat rate)
  standard_cents: 3000, // $30 flat
  expedited_cents: 3000,
  freight_cents: 3000,
} as const;

export const FOOTER_LINKS = {
  shop: [
    { label: "Shop All Parts", href: "/parts" },
    { label: "Corvette Parts", href: "/parts/corvette" },
    { label: "Mustang Parts", href: "/parts/ford/mustang" },
    { label: "F-150 Parts", href: "/parts/ford/f-150" },
    { label: "Performance", href: "/parts/performance" },
    { label: "Find My Parts", href: "/#find" },
  ],
  help: [
    { label: "Fitment Guides", href: "/guides" },
    { label: "Shipping", href: "/policies/shipping" },
    { label: "Returns & Warranty", href: "/policies/returns" },
    { label: "Contact", href: "/contact" },
    { label: "Track Order", href: "/account" },
  ],
  legal: [
    { label: "Privacy Policy", href: "/policies/privacy" },
    { label: "Terms of Service", href: "/policies/terms" },
    { label: "Shipping Policy", href: "/policies/shipping" },
    { label: "Returns Policy", href: "/policies/returns" },
  ],
} as const;

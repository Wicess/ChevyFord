/**
 * Traffic that is the team itself, not customers. Customers are US-based; the
 * team works from Cameroon, so CM sessions are left out of customer analytics
 * (same rule as the WHAM back-office). Team emails are left out of order stats.
 */
export const INTERNAL_COUNTRIES = ["CM"] as const;

export const EXCLUDED_EMAILS = [
  "nsohwillice12345@gmail.com",
  "jonesfritzben@gmail.com",
  "kenj52974@gmail.com",
];

export function isInternalTraffic(country: string | null | undefined): boolean {
  if (!country) return false;
  return (INTERNAL_COUNTRIES as readonly string[]).includes(country.toUpperCase());
}

/** Prisma `where` for Visitor rows that are real customers: not flagged as a
 *  bot and not the team's own country. */
export function realVisitorWhere() {
  return {
    isBot: false,
    OR: [{ ipCountry: null }, { ipCountry: { notIn: [...INTERNAL_COUNTRIES] } }],
  };
}

export const ANALYTICS_TZ = "America/New_York";

export function deltaPct(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

/** Visitor `where` fragment excluding the team's own country (bots untouched). */
export function externalTrafficFilter() {
  return { OR: [{ ipCountry: { notIn: [...INTERNAL_COUNTRIES] } }, { ipCountry: null }] };
}

/** Visitor `where` fragment for the team's own traffic only. */
export function internalTrafficFilter() {
  return { ipCountry: { in: [...INTERNAL_COUNTRIES] } };
}

/** SQL expression converting a UTC timestamp column to the analytics time zone. */
export function tzExpr(column: string): string {
  return `("${column}" AT TIME ZONE 'UTC' AT TIME ZONE '${ANALYTICS_TZ}')`;
}

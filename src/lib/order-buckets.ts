/**
 * How orders are split into the buckets the admin Orders page shows.
 *
 * This lives on its own so the page and its test read the SAME definitions.
 * The invariant they protect is that the buckets reconcile: every count and
 * every money figure comes from one grouped query, and the per-status buckets
 * sum exactly to All.
 *
 * That invariant was broken twice at once before. Canceled orders belonged to
 * no tab, so the visible buckets summed to 44 under a total of 50; and the
 * Confirmed count read `status: PAID` while "Confirmed worth" read
 * `paymentStatus: PAID` — a different column — so ten confirmed orders sat
 * beside $292.50.
 */

/** Together these must claim every OrderStatus in the schema. */
export const STATUS_TABS = [
  { key: "all", label: "All Orders", statuses: null as string[] | null },
  { key: "pending", label: "Pending", statuses: ["PENDING", "AWAITING_PAYMENT"] },
  // A paid order is "Confirmed"; the old Shipped tab's fulfilment statuses are
  // folded in here so every OrderStatus stays claimed (the buckets must still
  // sum exactly to All) now that Shipped has its own card no more. The Deleted
  // card on the Orders page is NOT a status bucket — soft-deleted orders are
  // hiddenFromStats and counted by a separate query there.
  { key: "confirmed", label: "Confirmed", statuses: ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] },
  { key: "canceled", label: "Canceled", statuses: ["CANCELED", "REFUNDED"] },
] as const;

export type StatusTabKey = (typeof STATUS_TABS)[number]["key"];

export type Bucket = { count: number; cents: number };

/** A row per status, as returned by a groupBy on the Order table. */
export type StatusRow = { status: string; count: number; cents: number };

export function isStatusTab(v: string | undefined): v is StatusTabKey {
  return STATUS_TABS.some((t) => t.key === v);
}

/**
 * Fold grouped rows into the buckets the page renders.
 *
 * `statuses: null` means "every status present", which is what makes All the
 * exact sum of the other buckets rather than a separately queried number free
 * to drift away from them.
 */
export function bucketOrders(rows: StatusRow[]) {
  const byStatus = new Map(rows.map((r) => [r.status, { count: r.count, cents: r.cents }]));

  const bucket = (statuses: readonly string[] | null): Bucket =>
    (statuses ?? [...byStatus.keys()]).reduce<Bucket>(
      (acc, key) => {
        const row = byStatus.get(key);
        return row ? { count: acc.count + row.count, cents: acc.cents + row.cents } : acc;
      },
      { count: 0, cents: 0 },
    );

  const stats = Object.fromEntries(STATUS_TABS.map((t) => [t.key, bucket(t.statuses)])) as Record<
    StatusTabKey,
    Bucket
  >;

  // A status no tab claims still has to appear somewhere, or the row silently
  // stops adding up the moment the schema gains a value.
  const claimed = new Set(STATUS_TABS.flatMap((t) => t.statuses ?? []));
  const other = bucket([...byStatus.keys()].filter((k) => !claimed.has(k)));

  return { stats, other };
}

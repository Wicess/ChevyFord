import Link from "next/link";
import { Download, Globe2, Mail, Search, Send } from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { countryName } from "@/lib/country-names";
import {
  NewsletterDeleteButton,
  NewsletterEditButton,
  NewsletterToggleButton,
} from "@/components/admin/newsletter-actions";
import { AddSubscriberForm } from "@/components/admin/add-subscriber-form";
import { SyncDeliveryButton } from "@/components/admin/sync-delivery-button";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 15;

// Delivery-status symbols. Each outcome gets a distinct icon + color so the
// admin can scan the list and instantly know which addresses are safe to keep
// emailing (Received / Opened / Clicked) vs. which to stop sending to
// (Bounced / Suppressed / Rejected). Synced from Brevo on demand.
const DELIVERY_META: Record<string, { symbol: string; label: string; cls: string }> = {
  received: { symbol: "✅", label: "Received", cls: "text-emerald-700" },
  opened: { symbol: "👁️", label: "Opened", cls: "text-sky-700" },
  clicked: { symbol: "🔗", label: "Clicked", cls: "text-indigo-700" },
  bounced: { symbol: "❌", label: "Bounced", cls: "text-red-700" },
  suppressed: { symbol: "🚫", label: "Suppressed", cls: "text-amber-700" },
  complained: { symbol: "⛔", label: "Rejected", cls: "text-rose-700" },
  sent: { symbol: "📤", label: "In flight", cls: "text-zinc-500" },
};
function deliveryMeta(status: string | null | undefined) {
  return (status && DELIVERY_META[status]) || { symbol: "⚪", label: "Not sent yet", cls: "text-zinc-400" };
}
const LEGEND_ORDER = ["received", "opened", "clicked", "suppressed", "bounced", "complained", "sent"] as const;

export default async function NewsletterPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; delivery?: string; page?: string }>;
}) {
  await requirePath("/admin/newsletter");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const status = sp.status ?? "all"; // all | active | inactive
  const delivery = sp.delivery ?? "all"; // all | received | opened | clicked | suppressed | bounced | complained | sent | not_sent
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);

  // Clicking a delivery-status chip filters the list to that outcome. The
  // "Not sent yet" chip covers both never-synced (null) and stamped not_sent.
  const deliveryWhere =
    delivery === "all"
      ? {}
      : delivery === "not_sent"
        ? { OR: [{ deliveryStatus: null }, { deliveryStatus: "not_sent" }] }
        : { deliveryStatus: delivery };

  const where = {
    ...(status === "active" ? { active: true } : {}),
    ...(status === "inactive" ? { active: false } : {}),
    ...(q ? { email: { contains: q, mode: "insensitive" as const } } : {}),
    ...deliveryWhere,
  };

  const [items, total, totalActive, totalInactive, totalAll] = await Promise.all([
    db.newsletterSubscriber.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.newsletterSubscriber.count({ where }),
    db.newsletterSubscriber.count({ where: { active: true } }),
    db.newsletterSubscriber.count({ where: { active: false } }),
    db.newsletterSubscriber.count(),
  ]);

  // Delivery-status breakdown across ALL subscribers (for the legend chips).
  const deliveryGroups = await db.newsletterSubscriber.groupBy({
    by: ["deliveryStatus"],
    _count: { _all: true },
  });
  const deliveryCounts: Record<string, number> = {};
  for (const g of deliveryGroups) {
    deliveryCounts[g.deliveryStatus ?? "unknown"] = g._count._all;
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const exportQuery = new URLSearchParams({
    ...(q ? { q } : {}),
    ...(status !== "all" ? { status } : {}),
  }).toString();

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Newsletter</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Subscribers captured across the storefront. Delivery status is synced from Brevo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SyncDeliveryButton />
          <Link
            href="/admin/email-blast"
            className="inline-flex items-center gap-2 rounded-full bg-brand-torch px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-torch-dark"
          >
            <Send className="size-4" /> New campaign
          </Link>
          <a
            href={`/api/admin/newsletter/export${exportQuery ? `?${exportQuery}` : ""}`}
            className="inline-flex items-center gap-2 rounded-full bg-brand-carbon px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-torch"
          >
            <Download className="size-4" /> Export CSV
          </a>
        </div>
      </div>

      <AddSubscriberForm />

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <StatCard label="Total" value={totalAll} accent="from-zinc-700 to-zinc-900" />
        <StatCard label="Active" value={totalActive} accent="from-emerald-500 to-teal-500" />
        <StatCard label="Inactive" value={totalInactive} accent="from-rose-500 to-pink-500" />
      </div>

      {/* Delivery legend + live breakdown. Sync pulls the latest from Brevo. */}
      <div className="rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
            Delivery status
          </p>
          <p className="text-[11px] text-muted-foreground">
            ✅ Received · 👁️ Opened · 🔗 Clicked = safe to keep emailing &nbsp;|&nbsp; ❌
            Bounced · 🚫 Suppressed · ⛔ Rejected = stop sending
          </p>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Tap a status to filter the list below. Tap it again (or “All statuses”) to clear.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {delivery !== "all" && (
            <Link
              href={makeUrl({ q, status, delivery: "all", page: 1 })}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-carbon bg-brand-carbon px-2.5 py-1 text-xs font-semibold text-white"
            >
              ✕ All statuses
            </Link>
          )}
          {LEGEND_ORDER.map((key) => {
            const m = DELIVERY_META[key];
            const n = deliveryCounts[key] ?? 0;
            const active = delivery === key;
            return (
              <Link
                key={key}
                href={makeUrl({ q, status, delivery: active ? "all" : key, page: 1 })}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-muted ${m.cls} ${active ? "ring-2 ring-brand-torch ring-offset-1" : ""}`}
              >
                <span>{m.symbol}</span>
                {m.label}
                <span className="rounded-full bg-muted px-1.5 tabular-nums text-foreground">{n}</span>
              </Link>
            );
          })}
          <Link
            href={makeUrl({ q, status, delivery: delivery === "not_sent" ? "all" : "not_sent", page: 1 })}
            aria-pressed={delivery === "not_sent"}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold text-zinc-400 transition-colors hover:bg-muted ${delivery === "not_sent" ? "ring-2 ring-brand-torch ring-offset-1" : ""}`}
          >
            <span>⚪</span>Not sent yet
            <span className="rounded-full bg-muted px-1.5 tabular-nums text-foreground">
              {deliveryCounts["unknown"] ?? 0}
            </span>
          </Link>
        </div>
      </div>

      {/* Filter bar */}
      <form className="flex flex-wrap items-center gap-3">
        {/* Preserve the delivery-status chip filter when applying search/status */}
        <input type="hidden" name="delivery" value={delivery} />
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search by email…"
            className="h-10 w-full rounded-md border bg-card pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-torch"
          />
        </div>
        <select
          name="status"
          defaultValue={status}
          className="h-10 rounded-md border bg-card px-3 text-sm"
        >
          <option value="all">All</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <button
          type="submit"
          className="h-10 rounded-md bg-brand-carbon px-4 text-sm font-bold text-white hover:bg-brand-torch"
        >
          Apply
        </button>
      </form>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {items.length === 0 ? (
          <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
            <Mail className="mx-auto mb-3 size-6 text-muted-foreground/50" />
            No subscribers match.
          </div>
        ) : (
          items.map((s) => {
            const country = s.ipCountry ? countryName(s.ipCountry) : null;
            const region = s.ipRegion ?? null;
            const city = s.ipCity ?? null;
            const localityLine = [city, region, country].filter(Boolean).join(", ");
            const m = deliveryMeta(s.deliveryStatus);
            return (
              <div
                key={s.id}
                className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{s.email}</p>
                    {s.name ? <p className="truncate text-xs text-muted-foreground">{s.name}</p> : null}
                  </div>
                  <span
                    title={
                      s.deliveryCheckedAt
                        ? `${m.label} · checked ${new Date(s.deliveryCheckedAt).toLocaleString()}`
                        : m.label
                    }
                    className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${m.cls}`}
                  >
                    <span className="text-sm">{m.symbol}</span>
                    {m.label}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground break-words">
                  {localityLine || "—"} · {s.source ?? "—"} ·{" "}
                  {new Date(s.createdAt).toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <NewsletterToggleButton id={s.id} active={s.active} />
                  <NewsletterEditButton id={s.id} email={s.email} />
                  <NewsletterDeleteButton id={s.id} email={s.email} />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Table — desktop */}
      <div className="hidden overflow-hidden rounded-2xl border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-[11px] font-bold uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-16 text-center text-sm text-muted-foreground">
                  <Mail className="mx-auto mb-3 size-6 text-muted-foreground/50" />
                  No subscribers match.
                </td>
              </tr>
            ) : (
              items.map((s) => {
                // Render the captured signup location: "City, Region · Country".
                // Falls back gracefully when only some parts are present —
                // older subscribers (pre-location-capture) show "—".
                const country = s.ipCountry ? countryName(s.ipCountry) : null;
                const region = s.ipRegion ?? null;
                const city = s.ipCity ?? null;
                const localityLine = [city, region].filter(Boolean).join(", ");
                const hasLocation = !!(country || localityLine);
                return (
                  <tr key={s.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-semibold">
                      {s.email}
                      {s.name ? <span className="block text-xs font-normal text-muted-foreground">{s.name}</span> : null}
                    </td>
                    <td className="px-4 py-3">
                      {(() => {
                        const m = deliveryMeta(s.deliveryStatus);
                        return (
                          <span
                            title={
                              s.deliveryCheckedAt
                                ? `${m.label} · checked ${new Date(s.deliveryCheckedAt).toLocaleString()}`
                                : m.label
                            }
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${m.cls}`}
                          >
                            <span className="text-sm">{m.symbol}</span>
                            {m.label}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {hasLocation ? (
                        <div className="flex items-start gap-1.5">
                          <Globe2 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                          <div className="leading-snug">
                            {localityLine && (
                              <p className="font-semibold text-foreground">{localityLine}</p>
                            )}
                            {country && (
                              <p className="text-muted-foreground">{country}</p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {s.source ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(s.createdAt).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <NewsletterToggleButton id={s.id} active={s.active} />
                        <NewsletterEditButton id={s.id} email={s.email} />
                        <NewsletterDeleteButton id={s.id} email={s.email} />
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Page {page} of {pageCount} · {total.toLocaleString()} result{total === 1 ? "" : "s"}
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={makeUrl({ q, status, delivery, page: page - 1 })}
                className="rounded-md border bg-card px-3 py-1.5 font-semibold text-foreground hover:bg-muted"
              >
                ← Prev
              </Link>
            )}
            {page < pageCount && (
              <Link
                href={makeUrl({ q, status, delivery, page: page + 1 })}
                className="rounded-md border bg-card px-3 py-1.5 font-semibold text-foreground hover:bg-muted"
              >
                Next →
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function makeUrl({
  q,
  status,
  delivery,
  page,
}: {
  q: string;
  status: string;
  delivery?: string;
  page: number;
}) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status && status !== "all") params.set("status", status);
  if (delivery && delivery !== "all") params.set("delivery", delivery);
  if (page > 1) params.set("page", String(page));
  const s = params.toString();
  return `/admin/newsletter${s ? `?${s}` : ""}`;
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-card p-3 sm:p-5">
      <div
        className={`pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-gradient-to-br ${accent} opacity-10 blur-2xl`}
      />
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold tabular-nums sm:mt-2 sm:text-2xl">
        {value.toLocaleString()}
      </p>
    </div>
  );
}

import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarRange, ChevronRight } from "lucide-react";
import type { VisitorTrend } from "@/lib/visitor-trend";

/**
 * Week-over-week trend panel — collapsed by default (click to open).
 *
 * The whole point is to stop day-to-day misreadings: this store's Fri/Sat sit
 * ~40% under midweek, so reading the 24h counter invents crashes that are just
 * the weekend. Everything here compares like-for-like — whole weeks vs whole
 * weeks — and is written in plain English so anyone can read it at a glance.
 */

const WEEKEND = new Set(["Fri", "Sat", "Sun"]);

// One-line, jargon-free explanation of each headline number.
const METRIC_HINTS: Record<VisitorTrend["metrics"][number]["key"], string> = {
  newVisitors: "First-time people",
  visitors: "Everyone who came (new + returning)",
  pageviews: "Pages they opened in total",
  orders: "Orders placed",
};

function deltaWords(deltaPct: number | null): {
  text: string;
  tone: "up" | "down" | "flat";
} {
  if (deltaPct === null) return { text: "no data to compare", tone: "flat" };
  if (deltaPct > 1) return { text: `up ${Math.round(deltaPct)}%`, tone: "up" };
  if (deltaPct < -1) return { text: `down ${Math.abs(Math.round(deltaPct))}%`, tone: "down" };
  return { text: "about the same", tone: "flat" };
}

export function VisitorTrendCard({ trend }: { trend: VisitorTrend }) {
  const { days, metrics, strongestDow, weakestDow, today } = trend;
  const peak = Math.max(1, ...days.map((d) => d.visitors));
  const visitorsM = metrics.find((m) => m.key === "visitors");
  const newM = metrics.find((m) => m.key === "newVisitors");
  const headline = visitorsM ? deltaWords(visitorsM.deltaPct) : null;

  return (
    <details className="group rounded-xl border bg-card">
      {/* Collapsed summary — still shows the one number that matters most */}
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-2.5">
          <span className="inline-grid size-8 shrink-0 place-items-center rounded-lg bg-brand-torch/10 text-brand-torch">
            <CalendarRange className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-brand-carbon">Traffic trend</h2>
            {visitorsM && (
              <p className="text-[11px] text-muted-foreground sm:text-xs">
                <strong className="tabular-nums text-zinc-700">
                  {visitorsM.current.toLocaleString()}
                </strong>{" "}
                visitors in the last 7 days
                {headline && headline.tone !== "flat" && (
                  <>
                    {" · "}
                    <span
                      className={
                        headline.tone === "up"
                          ? "font-semibold text-emerald-600"
                          : "font-semibold text-rose-600"
                      }
                    >
                      {headline.text}
                    </span>{" "}
                    vs the week before
                  </>
                )}
              </p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
          <span className="group-open:hidden">Show details</span>
          <span className="hidden group-open:inline">Hide</span>
          <ChevronRight className="size-4 transition-transform group-open:rotate-90" />
        </span>
      </summary>

      <div className="border-t p-4 sm:p-5">
        <p className="text-[11px] text-muted-foreground">
          Last 7 complete days vs the 7 before them · your own team&apos;s visits are not counted
        </p>

        {/* Plain-English takeaway */}
        {visitorsM && newM && (
          <p className="mt-3 rounded-lg bg-brand-torch/5 p-3 text-xs leading-relaxed text-zinc-700 sm:text-sm">
            In the last <strong>7 full days</strong>,{" "}
            <strong className="tabular-nums">{visitorsM.current.toLocaleString()}</strong> people
            visited your site
            {headline && (headline.tone === "up" || headline.tone === "down") && (
              <>
                {" — "}
                <strong className={headline.tone === "up" ? "text-emerald-700" : "text-rose-700"}>
                  {headline.text}
                </strong>{" "}
                from <strong className="tabular-nums">{visitorsM.previous.toLocaleString()}</strong>{" "}
                the week before
              </>
            )}
            . <strong className="tabular-nums">{newM.current.toLocaleString()}</strong> of them were
            here for the <strong>first time</strong>.
          </p>
        )}

        {/* Three headline numbers, each with a plain sub-label */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          {metrics.map((m) => (
            <MetricCard key={m.key} metric={m} />
          ))}
        </div>

        {/* 14-day chart */}
        <div className="mt-5">
          <div className="flex items-baseline justify-between">
            <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Visitors each day · last 14 days
            </p>
            <p className="text-[10px] text-zinc-400">busiest day: {peak}</p>
          </div>
          <p className="mt-0.5 text-[10px] text-zinc-400">Taller bar = more visitors that day.</p>

          <div className="mt-2 flex h-24 items-end gap-[3px] sm:h-32 sm:gap-1.5">
            {days.map((d) => {
              const pct = Math.max(2, Math.round((d.visitors / peak) * 100));
              const weekend = WEEKEND.has(d.dow);
              return (
                <div key={d.day} className="flex min-w-0 flex-1 flex-col items-center justify-end">
                  <span className="mb-1 hidden text-[9px] font-bold tabular-nums text-zinc-500 sm:block">
                    {d.visitors}
                  </span>
                  <div
                    role="img"
                    aria-label={`${d.dow} ${d.day}: ${d.visitors} visitors, ${d.newVisitors} new, ${d.pageviews} pageviews${d.partial ? " (day still in progress)" : ""}`}
                    title={`${d.dow} ${d.day}\n${d.visitors} visitors · ${d.newVisitors} new · ${d.pageviews} views${d.partial ? "\n(in progress)" : ""}`}
                    style={{ height: `${pct}%` }}
                    className={`w-full rounded-t-[3px] transition-all ${
                      d.partial
                        ? "border border-dashed border-brand-torch/60 bg-brand-torch/15"
                        : weekend
                          ? "bg-zinc-300"
                          : "bg-brand-torch/70"
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {/* Weekday axis */}
          <div className="mt-1.5 flex gap-[3px] sm:gap-1.5">
            {days.map((d) => (
              <span
                key={d.day}
                className={`min-w-0 flex-1 text-center text-[8px] font-bold uppercase tracking-wide sm:text-[9px] ${
                  d.partial ? "text-brand-torch" : WEEKEND.has(d.dow) ? "text-zinc-400" : "text-zinc-500"
                }`}
              >
                {d.dow.slice(0, 2)}
              </span>
            ))}
          </div>

          {/* Legend — what the bar colours mean */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-500">
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-brand-torch/70" /> Weekday
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-zinc-300" /> Weekend (normally quieter)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-sm border border-dashed border-brand-torch/60 bg-brand-torch/15" />{" "}
              Today (still going)
            </span>
          </div>
        </div>

        {/* Plain-language read — the part that stops the misdiagnosis */}
        <div className="mt-4 space-y-1.5 rounded-lg bg-zinc-50 p-3 text-[11px] leading-relaxed text-zinc-600 sm:text-xs">
          {strongestDow && weakestDow && strongestDow.dow !== weakestDow.dow && (
            <p>
              <strong className="text-zinc-900">Best vs slowest day:</strong> {strongestDow.dow} brings
              about <strong className="tabular-nums text-zinc-900">{strongestDow.avg}</strong> new
              people a day, {weakestDow.dow} only{" "}
              <strong className="tabular-nums text-zinc-900">{weakestDow.avg}</strong>. A quieter
              weekend is normal — always compare the same weekday, not yesterday.
            </p>
          )}
          {today && today.priorWeeks > 0 && (
            <p>
              <strong className="text-zinc-900">Today so far ({today.dow}):</strong>{" "}
              <strong className="tabular-nums text-zinc-900">{today.soFar}</strong> new people. A
              normal {today.dow} by this time is{" "}
              <strong className="tabular-nums text-zinc-900">{today.typicalSoFar}</strong> (average of
              the last {today.priorWeeks} {today.priorWeeks === 1 ? "week" : "weeks"}), so you&apos;re{" "}
              <TodayVerdict soFar={today.soFar} typical={today.typicalSoFar} />.
            </p>
          )}
        </div>
      </div>
    </details>
  );
}

function TodayVerdict({ soFar, typical }: { soFar: number; typical: number }) {
  if (typical <= 0) return <span className="font-semibold text-zinc-500">too early to tell</span>;
  const ratio = soFar / typical;
  if (ratio >= 1.15) return <span className="font-semibold text-emerald-600">ahead of a normal day</span>;
  if (ratio <= 0.7) return <span className="font-semibold text-rose-600">behind a normal day</span>;
  return <span className="font-semibold text-zinc-700">right on track</span>;
}

function MetricCard({ metric }: { metric: VisitorTrend["metrics"][number] }) {
  const { label, key, current, previous, deltaPct } = metric;
  const up = deltaPct !== null && deltaPct > 1;
  const down = deltaPct !== null && deltaPct < -1;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : ArrowRight;
  const tone = up
    ? "text-emerald-600 bg-emerald-50 ring-emerald-100"
    : down
      ? "text-rose-600 bg-rose-50 ring-rose-100"
      : "text-zinc-500 bg-zinc-100 ring-zinc-200";

  return (
    <div className="rounded-lg bg-white p-3 ring-1 ring-zinc-200">
      <p className="text-xs font-bold text-zinc-800">{label}</p>
      <p className="text-[10px] leading-tight text-zinc-400">{METRIC_HINTS[key]}</p>
      <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-brand-carbon">
        {current.toLocaleString()}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        <span
          className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ring-1 ${tone}`}
        >
          <Icon className="size-2.5" />
          {deltaPct === null ? "new" : `${deltaPct > 0 ? "+" : ""}${deltaPct.toFixed(0)}%`}
        </span>
        <span className="text-[10px] tabular-nums text-zinc-400">
          vs {previous.toLocaleString()} the week before
        </span>
      </div>
    </div>
  );
}

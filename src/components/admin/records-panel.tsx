import { CalendarRange, Eye, ShoppingBag, Trophy, UserPlus, Users } from "lucide-react";
import type { DayRecord, Records } from "@/lib/records";

/**
 * "All-time records" — one card per record: the best value ever, the day (or
 * week) it happened, and today's (this week's) progress toward it. When the
 * current day/week holds the record, the card says so. Server component.
 */

function dayLabel(d: string): string {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function weekLabel(monday: string): string {
  const start = new Date(`${monday}T12:00:00Z`);
  const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
  const md = (x: Date) => x.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return `${md(start)} – ${md(end)}, ${end.getUTCFullYear()}`;
}

function RecordCard({
  icon: Icon,
  label,
  record,
  when,
  detail,
  current,
  currentLabel,
  held,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  record: DayRecord | null;
  when: string;
  detail?: string;
  current: number;
  currentLabel: string;
  /** The current day/week IS the record holder. */
  held: boolean;
}) {
  const pct = record ? Math.min(100, Math.round((current / record.value) * 100)) : 0;
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5 ${
        held ? "border-amber-300 ring-1 ring-amber-200" : "border-zinc-200"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-zinc-700">
          <Icon className="size-4 text-zinc-400" />
          {label}
        </p>
        {held ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
            <Trophy className="size-3" /> New record
          </span>
        ) : null}
      </div>

      {record ? (
        <>
          <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-zinc-900">
            {record.value.toLocaleString()}
          </p>
          <p className="mt-0.5 text-xs font-medium text-zinc-500">{when}</p>
          {detail ? <p className="mt-0.5 text-xs text-zinc-400">{detail}</p> : null}
        </>
      ) : (
        <p className="mt-3 text-sm text-zinc-400">No record yet</p>
      )}

      <div className="mt-4 border-t border-zinc-100 pt-3">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="text-zinc-500">
            {currentLabel}: <span className="font-semibold tabular-nums text-zinc-800">{current.toLocaleString()}</span>
          </span>
          {record && !held ? <span className="tabular-nums text-zinc-400">{pct}% of record</span> : null}
        </div>
        {record ? (
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100">
            <div
              className={`h-full rounded-full transition-all duration-500 ${held ? "bg-amber-400" : "bg-zinc-900"}`}
              style={{ width: `${held ? 100 : pct}%` }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function RecordsPanel({ r }: { r: Records }) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-zinc-900">
            <Trophy className="size-4 text-amber-500" /> All-time records
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Real customers only (no bots, no team traffic) · US Eastern days · a record must be beaten, not tied
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-5">
        <RecordCard
          icon={Users}
          label="Most visitors in a day"
          record={r.visitors.best}
          when={r.visitors.best ? dayLabel(r.visitors.best.date) : ""}
          detail={r.visitors.best ? `${r.visitors.bestNew.toLocaleString()} of them new` : undefined}
          current={r.visitors.today}
          currentLabel={`Today (${r.visitors.todayNew} new)`}
          held={r.visitors.best?.date === r.today}
        />
        <RecordCard
          icon={UserPlus}
          label="Most new visitors in a day"
          record={r.newVisitors.best}
          when={r.newVisitors.best ? dayLabel(r.newVisitors.best.date) : ""}
          current={r.newVisitors.today}
          currentLabel="Today"
          held={r.newVisitors.best?.date === r.today}
        />
        <RecordCard
          icon={Eye}
          label="Most page views in a day"
          record={r.pageViews.best}
          when={r.pageViews.best ? dayLabel(r.pageViews.best.date) : ""}
          current={r.pageViews.today}
          currentLabel="Today"
          held={r.pageViews.best?.date === r.today}
        />
        <RecordCard
          icon={ShoppingBag}
          label="Most orders in a day"
          record={r.orders.best}
          when={r.orders.best ? dayLabel(r.orders.best.date) : ""}
          detail={r.orders.best ? `${r.orders.bestPaid} confirmed` : undefined}
          current={r.orders.today}
          currentLabel="Today"
          held={r.orders.best?.date === r.today}
        />
        <RecordCard
          icon={CalendarRange}
          label="Best week for confirmed orders"
          record={r.paidWeek.best}
          when={r.paidWeek.best ? weekLabel(r.paidWeek.best.date) : ""}
          current={r.paidWeek.thisWeek}
          currentLabel="This week"
          held={r.paidWeek.best?.date === r.weekStart}
        />
      </div>
    </section>
  );
}

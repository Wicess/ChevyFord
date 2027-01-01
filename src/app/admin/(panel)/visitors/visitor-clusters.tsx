"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, ShieldAlert, Users } from "lucide-react";
import { countryName } from "@/lib/country-names";
import { isInternalTraffic } from "@/lib/internal-traffic";

// Visual de-duplication rendering. One human often shows up as several Visitor
// rows (iOS in-app browsers hand out a fresh cookie each visit), so the server
// clusters "likely same" rows together. Rather than listing the extra sessions
// inline — which reads as separate visitors and is confusing — we show only the
// representative row and tuck the rest behind a per-row disclosure the admin can
// expand on demand.

type Visitor = {
  id: string;
  sessionId: string;
  email: string | null;
  ipCountry: string | null;
  ipRegion: string | null;
  ipCity: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  isVpn: boolean;
  vpnType: string | null;
  firstUtmSource: string | null;
  firstRefererDomain: string | null;
  sessionCount: number;
  pageviews: number;
  lastSeenAt: Date | string;
  pwaInstalledAt: Date | string | null;
  pwaUninstalledAt: Date | string | null;
  pushSubscribedAt: Date | string | null;
  cartEvents: number;
  firstOrderAt: Date | string | null;
  orderCount: number;
};

type Cluster = { key: string; members: Visitor[] };

function timeAgo(date: Date | string | null): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "now";
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const days = Math.floor(hr / 24);
  if (days < 30) return `${days}d`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

// ── Desktop table ──────────────────────────────────────────────────────────

export function ClusterRows({ cluster }: { cluster: Cluster }) {
  const [open, setOpen] = useState(false);
  const rep = cluster.members[0]!;
  const extra = cluster.members.slice(1);
  const hasGroup = extra.length > 0;
  const panelId = `cluster-${rep.id}`;

  return (
    <>
      <tr className="transition-colors hover:bg-brand-torch/5">
        <RowCells
          v={rep}
          isRep
          badge={
            hasGroup ? (
              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-controls={panelId}
                title="Same email — or same device + location — across separate sessions. Almost certainly one person whose cookie didn't carry over (iOS in-app browser / Private Browsing). Click to show the other sessions."
                className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700 transition-colors hover:bg-amber-200"
              >
                <Users className="size-2.5" />×{cluster.members.length} likely same
                <ChevronRight
                  className={`size-2.5 transition-transform ${open ? "rotate-90" : ""}`}
                />
              </button>
            ) : null
          }
        />
      </tr>
      {hasGroup &&
        open &&
        extra.map((v, i) => (
          <tr
            key={v.id}
            {...(i === 0 ? { id: panelId } : {})}
            className="bg-zinc-50/70 transition-colors hover:bg-brand-torch/5"
          >
            <RowCells v={v} isRep={false} />
          </tr>
        ))}
    </>
  );
}

function RowCells({
  v,
  isRep,
  badge,
}: {
  v: Visitor;
  isRep: boolean;
  badge?: React.ReactNode;
}) {
  return (
    <>
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-2">
          {!isRep && (
            <span className="pl-3 text-zinc-300" aria-hidden>
              ↳
            </span>
          )}
          <Link
            href={`/admin/visitors/${v.id}`}
            className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-brand-carbon hover:text-brand-torch"
          >
            <span className="grid size-6 place-items-center rounded-full bg-brand-torch/10 text-[10px] text-brand-torch">
              {v.sessionId.slice(0, 2).toUpperCase()}
            </span>
            …{v.sessionId.slice(-6)}
          </Link>
          {badge}
        </div>
      </td>
      <td className="px-3 py-2.5 text-xs">
        {v.email ? (
          <span className="truncate font-medium text-zinc-900">{v.email}</span>
        ) : (
          <span className="text-zinc-400">—</span>
        )}
      </td>
      <td className="px-3 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium text-zinc-900">{countryName(v.ipCountry ?? "—")}</span>
          <TeamBadge country={v.ipCountry} />
          <VpnBadge isVpn={v.isVpn} vpnType={v.vpnType} />
        </div>
        {(v.ipRegion || v.ipCity) && (
          <div className="text-[10px] text-zinc-500">
            {[v.ipRegion, v.ipCity].filter(Boolean).join(", ")}
          </div>
        )}
      </td>
      <td className="px-3 py-2.5 text-[11px] capitalize text-zinc-600">
        {[v.device, v.browser, v.os].filter(Boolean).join(" · ") || "—"}
      </td>
      <td className="px-3 py-2.5 text-[11px] text-zinc-600">
        {v.firstUtmSource ?? v.firstRefererDomain ?? "(direct)"}
      </td>
      <td className="px-3 py-2.5 text-right font-mono text-xs">{v.sessionCount}</td>
      <td className="px-3 py-2.5 text-right font-mono text-xs">{v.pageviews}</td>
      <td className="px-3 py-2.5">
        <SignalBadges visitor={v} />
      </td>
      <td className="px-3 py-2.5 text-right text-[11px] text-muted-foreground">
        {timeAgo(v.lastSeenAt)}
      </td>
    </>
  );
}

// ── Mobile cards ─────────────────────────────────────────────────────────────

export function ClusterCards({ cluster }: { cluster: Cluster }) {
  const [open, setOpen] = useState(false);
  const rep = cluster.members[0]!;
  const extra = cluster.members.slice(1);
  const hasGroup = extra.length > 0;
  const panelId = `cluster-m-${rep.id}`;

  return (
    <div className="space-y-2">
      <VisitorCard v={rep} nested={false} />
      {hasGroup && (
        <>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls={panelId}
            className="ml-4 flex w-[calc(100%-1rem)] items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200 transition-colors hover:bg-amber-100"
          >
            <Users className="size-3" />
            {open ? "Hide" : "Show"} {extra.length} likely-same session{extra.length > 1 ? "s" : ""}
            <ChevronRight className={`ml-auto size-3.5 transition-transform ${open ? "rotate-90" : ""}`} />
          </button>
          {open && (
            <div id={panelId} className="space-y-2">
              {extra.map((v) => (
                <VisitorCard key={v.id} v={v} nested />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function VisitorCard({ v, nested }: { v: Visitor; nested: boolean }) {
  return (
    <Link
      href={`/admin/visitors/${v.id}`}
      className={`block rounded-xl border bg-card p-3 transition-all hover:border-brand-torch active:scale-[0.98] ${
        nested ? "ml-4 border-dashed bg-zinc-50/70" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] font-semibold text-brand-carbon">
            …{v.sessionId.slice(-8)}
          </p>
          {v.email && (
            <p className="mt-0.5 truncate text-sm font-semibold text-zinc-900">{v.email}</p>
          )}
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-600">
            <span className="truncate">
              {countryName(v.ipCountry ?? "—")}
              {(v.ipRegion || v.ipCity) && ` · ${[v.ipRegion, v.ipCity].filter(Boolean).join(", ")}`}
            </span>
            <TeamBadge country={v.ipCountry} />
            <VpnBadge isVpn={v.isVpn} vpnType={v.vpnType} />
          </p>
          <p className="truncate text-[10px] capitalize text-zinc-400">
            {[v.device, v.browser, v.os].filter(Boolean).join(" · ") || "—"}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-bold tabular-nums text-zinc-900">{v.pageviews}</p>
          <p className="text-[10px] text-muted-foreground">{timeAgo(v.lastSeenAt)}</p>
        </div>
      </div>
      <div className="mt-2">
        <SignalBadges visitor={v} />
      </div>
    </Link>
  );
}

// ── Team marker ──────────────────────────────────────────────────────────────
// Internal traffic stays listed — hiding it would make the KPI gap impossible
// to audit — but it's marked so a team session is never mistaken for a sale
// that got away.

function TeamBadge({ country }: { country: string | null }) {
  if (!isInternalTraffic(country)) return null;
  return (
    <span
      title="Team traffic — visible here, but excluded from the visitor counts above."
      className="inline-flex shrink-0 items-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-600 ring-1 ring-slate-200"
    >
      Team
    </span>
  );
}

// ── VPN / proxy marker ───────────────────────────────────────────────────────
// A VPN visitor is a real person, so they stay in every count — but their shown
// country/city is the VPN server's, not necessarily theirs, so it's flagged.

function VpnBadge({ isVpn, vpnType }: { isVpn: boolean; vpnType: string | null }) {
  if (!isVpn) return null;
  const label = vpnType && vpnType.toLowerCase() !== "vpn" ? vpnType : "VPN";
  return (
    <span
      title={`Connecting through a ${vpnType ?? "VPN"} — the location shown is the VPN server's, not necessarily where this person actually is. Still counted as a real visitor.`}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-rose-700 ring-1 ring-rose-200"
    >
      <ShieldAlert className="size-2.5" />
      {label}
    </span>
  );
}

// ── Shared signal pills ──────────────────────────────────────────────────────

function SignalBadges({ visitor }: { visitor: Visitor }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {visitor.email && <Pill tone="amber" icon="📧" />}
      {visitor.pwaInstalledAt && !visitor.pwaUninstalledAt && <Pill tone="indigo" icon="📱" />}
      {visitor.pwaUninstalledAt && <Pill tone="zinc" icon="📴" label="uninstalled" />}
      {visitor.pushSubscribedAt && <Pill tone="rose" icon="🔔" />}
      {visitor.cartEvents > 0 && <Pill tone="zinc" icon="🛒" label={`${visitor.cartEvents}`} />}
      {visitor.orderCount > 0 && <Pill tone="emerald" icon="✅" label={`${visitor.orderCount}`} />}
    </div>
  );
}

function Pill({
  icon,
  label,
  tone,
}: {
  icon: string;
  label?: string;
  tone: "amber" | "indigo" | "rose" | "zinc" | "emerald";
}) {
  const tones: Record<typeof tone, string> = {
    amber: "bg-amber-50 ring-amber-200",
    indigo: "bg-indigo-50 ring-indigo-200",
    rose: "bg-rose-50 ring-rose-200",
    zinc: "bg-zinc-100 ring-zinc-200",
    emerald: "bg-emerald-50 ring-emerald-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ring-1 ${tones[tone]}`}
    >
      <span>{icon}</span>
      {label && <span className="font-mono text-zinc-700">{label}</span>}
    </span>
  );
}

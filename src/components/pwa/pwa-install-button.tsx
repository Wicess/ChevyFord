"use client";

import { useEffect, useState } from "react";
import {
  ArrowUp,
  Bell,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  MoreHorizontal,
  Share,
  SquareStack,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { usePwaStore } from "@/stores/pwa-store";
import { useDiscountRates } from "@/hooks/use-discount-rates";
import { SITE } from "@/lib/constants";

/**
 * Small download icon for the storefront header.
 *
 * - Hidden once the app is already installed (running standalone).
 * - On Android / Chrome: tap fires `beforeinstallprompt.prompt()` directly —
 *   one tap, then the OS-native install dialog appears.
 * - On iOS Safari: tap opens a clean "Add to Home Screen" guide (Apple doesn't
 *   expose a programmatic install API).
 */
export function PwaInstallButton({ className }: { className?: string }) {
  const installed = usePwaStore((s) => s.installed);
  const deferred = usePwaStore((s) => s.deferred);
  const isIos = usePwaStore((s) => s.isIos);
  const triggerInstall = usePwaStore((s) => s.triggerInstall);

  // Hide once installed, or when the platform offers no install path.
  if (installed) return null;
  if (!deferred && !isIos) return null;

  async function onClick() {
    const result = await triggerInstall();
    if (result === "accepted") toast.success(`Installing the ${SITE.shortName} app…`);
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Install the ${SITE.shortName} app`}
      className={
        className ??
        "relative grid size-9 place-items-center rounded-full text-neutral-700 transition-all hover:bg-black/5 hover:text-neutral-900 active:scale-95 dark:text-white dark:hover:bg-white/10"
      }
    >
      <Download className="size-5" strokeWidth={2.25} />
      {/* Pulse dot so users notice the icon */}
      <span className="absolute right-1 top-1 size-2 rounded-full bg-primary">
        <span className="absolute inset-0 animate-ping rounded-full bg-primary/70" />
      </span>
    </button>
  );
}

/**
 * Modal-style instructions for iOS install. Lives in the layout so the header
 * button can open it via the store from anywhere. Rendered only when needed.
 */
export function IosInstallGuide() {
  const open = usePwaStore((s) => s.iosGuideOpen);
  const close = usePwaStore((s) => s.closeIosGuide);
  const isInApp = usePwaStore((s) => s.isInApp);
  const { enabled: rewardEnabled, pct: rewardPct, code: rewardCode } = useDiscountRates();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  useEffect(() => {
    if (!open) setCopied(false);
  }, [open]);

  if (!open) return null;

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(rewardCode);
      setCopied(true);
      toast.success(`Copied ${rewardCode}`);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Couldn't copy — long-press the code to copy manually.");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Install ${SITE.shortName} on iOS`}
      className="fixed inset-0 z-[70] grid place-items-end bg-black/60 backdrop-blur-sm sm:place-items-center"
      onClick={close}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-border bg-card p-5 text-card-foreground shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-muted sm:hidden" />
        <div className="mt-3 flex items-start justify-between gap-3 sm:mt-0">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-primary">
              iPhone · 4 quick taps
            </p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight">
              Get the {SITE.shortName} app
              {rewardEnabled ? ` — save ${rewardPct}%` : ""}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        </div>

        {rewardEnabled && (
          <div className="mt-4 rounded-2xl border border-primary/30 bg-primary/5 p-4">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-primary">
              <Tag className="size-3.5" /> Your reward
            </div>
            <p className="mt-1 text-sm font-semibold">
              Install, then use{" "}
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[13px] font-bold tracking-wider transition-colors hover:bg-muted"
              >
                {rewardCode}
                {copied ? (
                  <Check className="size-3 text-emerald-500" />
                ) : (
                  <Copy className="size-3 text-muted-foreground" />
                )}
              </button>{" "}
              at checkout for {rewardPct}% off every order.
            </p>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Plus: instant restock &amp; drop alerts, and one-tap order tracking.
            </p>
          </div>
        )}

        {isInApp && (
          <div className="mt-4 rounded-2xl border border-amber-400/50 bg-amber-500/10 p-4">
            <p className="flex items-center gap-1.5 text-sm font-bold text-amber-600 dark:text-amber-400">
              <MoreHorizontal className="size-4" /> First, open {SITE.shortName} in Safari
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-700 dark:text-amber-300/90">
              You&rsquo;re viewing inside an app, where &ldquo;Add to Home Screen&rdquo; isn&rsquo;t
              available. Tap the <strong>•••</strong> (or <strong>Share</strong>) button in the
              corner and choose <strong>&ldquo;Open in Safari&rdquo;</strong> — then follow the steps
              below.
            </p>
          </div>
        )}

        <div className="mt-4 rounded-2xl bg-zinc-900 p-3">
          <p className="mb-2 text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Find this bar at the bottom of Safari
          </p>
          <div className="flex items-center justify-between rounded-xl bg-zinc-800 px-4 py-2.5">
            <ChevronLeft className="size-5 text-zinc-500" />
            <ChevronRight className="size-5 text-zinc-600" />
            <span className="relative grid size-9 place-items-center rounded-lg bg-primary/25 ring-2 ring-primary">
              <Share className="size-5 text-white" />
              <span className="absolute -inset-1 animate-ping rounded-lg ring-2 ring-primary/60" />
            </span>
            <BookOpen className="size-5 text-zinc-500" />
            <SquareStack className="size-5 text-zinc-500" />
          </div>
          <p className="mt-2 flex items-center justify-center gap-1 text-xs font-bold text-primary">
            <ArrowUp className="size-3.5" /> Tap the Share icon
          </p>
        </div>

        <ol className="mt-5 space-y-3">
          <Step
            num={1}
            title={
              <>
                Tap the <Share className="-mt-0.5 inline size-4" /> Share icon in Safari
              </>
            }
            sub="It's at the bottom of the screen."
          />
          <Step
            num={2}
            title="Scroll and tap Add to Home Screen"
            sub={`The ${SITE.shortName} icon will land on your home screen.`}
          />
          <Step num={3} title='Tap "Add" in the corner' sub={`That's it — ${SITE.shortName} is installed as an app.`} />
          <Step
            num={4}
            title={
              <>
                Open {SITE.shortName} from the home screen → tap <Bell className="-mt-0.5 inline size-4" /> Enable
              </>
            }
            sub="iOS only sends push from the installed app. One tap and you're in."
          />
        </ol>

        <button
          type="button"
          onClick={close}
          className="mt-5 w-full rounded-full bg-primary py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground transition-opacity hover:opacity-90"
        >
          Let&rsquo;s go
        </button>
      </div>
    </div>
  );
}

function Step({ num, title, sub }: { num: number; title: React.ReactNode; sub: string }) {
  return (
    <li className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
        {num}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>
      </div>
    </li>
  );
}

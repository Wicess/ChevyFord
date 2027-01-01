"use client";

import * as React from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { X, Check, Copy, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatUiStore } from "@/stores/chat-ui-store";

const SUB_KEY = "amp_news_sub";
const DISMISS_KEY = "amp_news_dismissed";
const COOLDOWN_MS = 30 * 60 * 1000; // re-appears 30 min after a dismiss, until subscribed
const SHOW_DELAY_MS = 6000;

/**
 * 15%-off welcome offer. Appears a few seconds after load and keeps coming back
 * (after a short cooldown on each dismiss) until the shopper subscribes — then
 * never again. All gating is client-side via localStorage, so no DB/network
 * work happens on page load; the one API call fires only on submit.
 */
export function DiscountPopup() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const [shown, setShown] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [status, setStatus] = React.useState<"idle" | "loading" | "done" | "error">("idle");
  const [code, setCode] = React.useState("");
  const [err, setErr] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Signal the bottom-anchored PWA prompts to step aside while this full-screen
  // modal is open (they'd otherwise sit behind it on mobile).
  React.useEffect(() => {
    useChatUiStore.getState().setOverlayOpen(open);
    return () => useChatUiStore.getState().setOverlayOpen(false);
  }, [open]);

  const suppressed =
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/checkout") ||
    // The order page IS the success page — never cover the payment details
    // with a "first order" offer for someone who just ordered.
    pathname?.startsWith("/orders") ||
    pathname?.startsWith("/account");

  // Decide whether to show
  React.useEffect(() => {
    if (suppressed) return;
    // Shareable promo link / instant open: /?promo
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("promo")) {
      setOpen(true);
      return;
    }
    try {
      if (localStorage.getItem(SUB_KEY) === "1") return;
      const d = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (Date.now() - d < COOLDOWN_MS) return;
    } catch {
      /* ignore */
    }
    const t = setTimeout(() => setOpen(true), SHOW_DELAY_MS);
    return () => clearTimeout(t);
  }, [suppressed, pathname]);

  // Entrance / exit transition + focus + Escape
  React.useEffect(() => {
    if (!open) {
      setShown(false);
      return;
    }
    const r = requestAnimationFrame(() => {
      setShown(true);
      inputRef.current?.focus();
    });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss();
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(r);
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function dismiss() {
    setShown(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
    window.setTimeout(() => setOpen(false), 240);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (status === "loading") return;
    setStatus("loading");
    setErr("");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: "popup-15" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus("error");
        setErr(data.error || "Something went wrong. Try again.");
        return;
      }
      setCode(data.code || "WELCOME15");
      setStatus("done");
      try {
        localStorage.setItem(SUB_KEY, "1");
      } catch {
        /* ignore */
      }
    } catch {
      setStatus("error");
      setErr("Network error. Please try again.");
    }
  }

  function copyCode() {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  }

  if (suppressed || !open) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-[80] flex items-end justify-center p-4 sm:items-center",
        "bg-black/70 backdrop-blur-sm transition-opacity duration-300",
        shown ? "opacity-100" : "opacity-0",
      )}
      onClick={dismiss}
      role="dialog"
      aria-modal="true"
      aria-labelledby="discount-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "relative w-[min(420px,100%)] overflow-hidden rounded-2xl border border-[color:var(--c-line)] bg-[var(--c-panel)] dark:bg-[#101215]",
          "transition-[transform,opacity] duration-300 ease-smooth",
          shown ? "translate-y-0 scale-100 opacity-100" : "translate-y-5 scale-[0.97] opacity-0",
        )}
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--c-fill-2)] text-[var(--c-ink-3)] ring-1 ring-[color:var(--c-line)] backdrop-blur-sm transition-colors hover:text-[var(--c-ink)] dark:bg-black/40 dark:text-white/60 dark:ring-white/10 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Quiet header: the logo and one plain line. No glow, no badge, no colour. */}
        <div className="px-6 pb-5 pt-9 text-center">
          <span className="mx-auto inline-block rounded-xl bg-[#0a0b0d] px-4 py-3 leading-[0] dark:bg-transparent dark:p-0">
            <Image
              src="/brand/amp-wordmark-stacked.webp"
              alt="American Muscle Parts Direct"
              width={459}
              height={297}
              priority
              className="block h-12 w-auto max-w-none select-none"
            />
          </span>
          <p className="mt-5 font-display text-4xl font-bold uppercase leading-none tracking-tight text-[var(--c-ink)]">
            15% off
          </p>
          <p className="mt-2 text-sm text-[var(--c-ink-2)] dark:text-white/55">your first order</p>
        </div>

        {/* hairline divider */}
        <div className="mx-6 h-px bg-[var(--c-line)]" />

        {/* Body */}
        <div className="px-6 pb-6 pt-5">
          {status === "done" ? (
            <div className="text-center">
              <h2 id="discount-title" className="font-display text-xl font-bold uppercase tracking-tight text-[var(--c-ink)]">
                You&apos;re in
              </h2>
              <p className="mt-1 text-sm text-[var(--c-ink-2)] dark:text-white/60">Use this code at checkout:</p>
              <button
                type="button"
                onClick={copyCode}
                className="group mx-auto mt-3 flex items-center gap-2 rounded-xl border border-[color:var(--c-line)] bg-[var(--c-fill)] px-4 py-2.5 dark:border-white/15 dark:bg-white/[0.04]"
              >
                <span className="font-display text-lg font-bold tracking-[0.2em] text-[var(--c-ink)]">{code}</span>
                {copied ? (
                  <Check className="h-4 w-4 text-[var(--c-ink)]" />
                ) : (
                  <Copy className="h-4 w-4 text-[var(--c-ink-3)] group-hover:text-[var(--c-ink)] dark:text-white/50 dark:group-hover:text-white" />
                )}
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="mt-5 text-xs font-medium uppercase tracking-[0.12em] text-[var(--c-ink-3)] hover:text-[var(--c-ink)] dark:text-white/50 dark:hover:text-white/80"
              >
                Start shopping
              </button>
            </div>
          ) : (
            <>
              <h2 id="discount-title" className="text-center font-display text-lg font-bold uppercase tracking-tight text-[var(--c-ink)]">
                Get 15% off
              </h2>
              <p className="mt-1.5 text-center text-sm leading-relaxed text-[var(--c-ink-2)] dark:text-white/60">
                Join the list for 15% off your first order, plus new arrivals and fitment guides
                for your Corvette or Ford.
              </p>
              <form onSubmit={submit} className="mt-4 space-y-2.5">
                <input
                  ref={inputRef}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@email.com"
                  aria-label="Email address"
                  className="h-11 w-full rounded-xl border border-[color:var(--c-line)] bg-[var(--c-fill)] px-4 text-sm text-[var(--c-ink)] placeholder:text-[var(--c-ink-3)] outline-none transition-colors focus:border-primary/60 focus:bg-[var(--c-fill-2)] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-white/35 dark:focus:border-white/40 dark:focus:bg-white/[0.06]"
                />
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-xs font-bold uppercase tracking-[0.12em] text-primary-foreground transition-[filter,transform] duration-200 ease-smooth hover:brightness-110 active:scale-[0.98] disabled:opacity-70"
                >
                  {status === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Get my code"}
                </button>
                {err && <p className="text-center text-xs text-red-500 dark:text-red-400">{err}</p>}
              </form>
              <button
                type="button"
                onClick={dismiss}
                className="mx-auto mt-3 block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--c-ink-3)] hover:text-[var(--c-ink-2)] dark:text-white/40 dark:hover:text-white/70"
              >
                No thanks
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { X, Check, Copy, Tag, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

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

  const suppressed =
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/checkout") ||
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
          "relative w-[min(440px,100%)] overflow-hidden rounded-2xl border border-white/10 bg-[#0e1116] shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)]",
          "transition-[transform,opacity] duration-300 ease-smooth",
          shown ? "translate-y-0 scale-100 opacity-100" : "translate-y-5 scale-[0.97] opacity-0",
        )}
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white/60 ring-1 ring-white/10 backdrop-blur-sm transition-colors hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Logo header — dark carbon with a restrained torch glow (brand colour
            is an accent here, never a full fill). */}
        <div className="relative px-6 pb-6 pt-9 text-center">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-36 [background:radial-gradient(72%_100%_at_50%_0%,hsl(var(--primary)/0.22),transparent_72%)]" />
          <Image
            src="/brand/amp-wordmark-stacked.webp"
            alt="American Muscle Parts Direct"
            width={459}
            height={297}
            priority
            className="relative mx-auto h-14 w-auto select-none"
          />
          <span className="relative mt-5 inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
            <Tag className="h-3 w-3" /> Welcome offer
          </span>
          <p className="relative mt-3 font-display text-[3.25rem] font-bold uppercase leading-none tracking-tight text-white">
            <span className="text-primary">15%</span> Off
          </p>
          <p className="relative mt-1 text-xs font-medium uppercase tracking-[0.18em] text-white/55">
            Your first order
          </p>
        </div>

        {/* hairline divider */}
        <div className="mx-6 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

        {/* Body */}
        <div className="px-6 pb-6 pt-5">
          {status === "done" ? (
            <div className="text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                <Check className="h-5 w-5" />
              </span>
              <h2 id="discount-title" className="mt-3 font-display text-xl font-bold uppercase tracking-tight text-white">
                You&apos;re in
              </h2>
              <p className="mt-1 text-sm text-white/60">Use this code at checkout:</p>
              <button
                type="button"
                onClick={copyCode}
                className="group mx-auto mt-3 flex items-center gap-2 rounded-xl border border-dashed border-primary/50 bg-primary/10 px-4 py-2.5"
              >
                <span className="font-display text-lg font-bold tracking-[0.2em] text-primary">{code}</span>
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4 text-primary/70 group-hover:text-primary" />
                )}
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="mt-5 text-xs font-medium uppercase tracking-[0.12em] text-white/50 hover:text-white/80"
              >
                Start shopping
              </button>
            </div>
          ) : (
            <>
              <h2 id="discount-title" className="text-center font-display text-lg font-bold uppercase tracking-tight text-white">
                Unlock your discount
              </h2>
              <p className="mt-1.5 text-center text-sm leading-relaxed text-white/60">
                Join the list for 15% off your first order, plus new-arrival drops and fitment
                guides for your Chevy or Ford.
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
                  className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.04] px-4 text-sm text-white placeholder:text-white/35 outline-none transition-colors focus:border-primary/60 focus:bg-white/[0.06]"
                />
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[linear-gradient(180deg,hsl(var(--primary)),hsl(350_84%_42%))] text-xs font-bold uppercase tracking-[0.12em] text-primary-foreground shadow-[0_14px_30px_-14px_hsl(var(--primary)),inset_0_1px_0_0_hsl(0_0%_100%/0.22)] transition-transform duration-200 ease-smooth hover:-translate-y-px active:scale-[0.98] disabled:opacity-70"
                >
                  {status === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Get 15% off"}
                </button>
                {err && <p className="text-center text-xs text-red-400">{err}</p>}
              </form>
              <button
                type="button"
                onClick={dismiss}
                className="mx-auto mt-3 block text-[11px] font-medium uppercase tracking-[0.12em] text-white/40 hover:text-white/70"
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

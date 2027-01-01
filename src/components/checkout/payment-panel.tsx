"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { Bitcoin, Check, Copy, CreditCard, Loader2, MessageCircle, ShieldCheck, Upload, Clock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatPrice } from "@/lib/utils";
import { CONTACT_EMAIL } from "@/lib/constants";
import {
  type RailKey,
  type InstructionSnapshot,
  detailsExpiryAt,
  detailsExpired,
  formatExpiry,
  expiryNote,
  railDetailsCanExpire,
} from "@/lib/payment-rails";

type OfferedRail = { key: RailKey; label: string; isCrypto: boolean };

export type PaymentPanelProps = {
  orderNumber: string;
  state: "AWAITING_DETAILS" | "DETAILS_SENT" | "PROOF_SUBMITTED" | "PAID" | "REJECTED";
  offeredRails: OfferedRail[];
  snapshot: InstructionSnapshot | null;
  proofImageUrl: string | null;
  /** The method the buyer already chose, while waiting on the owner to send the
   *  actual details. Null until they pick. */
  chosenRailLabel?: string | null;
  /** Order total — the "Send $X via …" headline. */
  totalCents: number;
};

function RailIcon({ rail }: { rail: OfferedRail }) {
  if (rail.key === "stripe-card") return <CreditCard className="h-5 w-5" />;
  if (rail.isCrypto) return <Bitcoin className="h-5 w-5" />;
  return <ShieldCheck className="h-5 w-5" />;
}

/** All payment options on a single row — compact icon-over-label chips. */
function RailRow({
  rails,
  busy,
  onSelect,
}: {
  rails: OfferedRail[];
  busy: string | null;
  onSelect: (key: RailKey) => void;
}) {
  return (
    <div className="flex flex-nowrap gap-2">
      {rails.map((rail) => (
        <button
          key={rail.key}
          type="button"
          disabled={!!busy}
          onClick={() => onSelect(rail.key)}
          className={cn(
            "flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-md border border-border bg-background p-2.5 text-center transition",
            "hover:border-primary hover:bg-accent disabled:opacity-60",
          )}
        >
          <span className="text-primary">
            {busy === rail.key ? <Loader2 className="h-5 w-5 animate-spin" /> : <RailIcon rail={rail} />}
          </span>
          <span className="w-full text-[11px] font-medium leading-tight">{rail.label}</span>
        </button>
      ))}
    </div>
  );
}

export function PaymentPanel(props: PaymentPanelProps) {
  const { orderNumber, state, offeredRails, snapshot, proofImageUrl, chosenRailLabel, totalCents } = props;
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function selectRail(key: RailKey) {
    setBusy(key);
    try {
      const res = await fetch(`/api/orders/${orderNumber}/select-rail`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ railKey: key }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Couldn't select that method.");
        return;
      }
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl as string;
        return;
      }
      router.refresh();
    } catch {
      toast.error("Network error — try again.");
    } finally {
      setBusy(null);
    }
  }

  async function uploadProof(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/orders/${orderNumber}/proof`, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Upload failed.");
        return;
      }
      toast.success("Proof received — we'll confirm shortly.");
      router.refresh();
    } catch {
      toast.error("Network error — try again.");
    } finally {
      setUploading(false);
    }
  }

  // ── PAID ───────────────────────────────────────────────────────────────────
  if (state === "PAID") {
    return (
      <div className="rounded-lg border border-emerald-600/30 bg-emerald-50 p-5 dark:bg-emerald-950/30">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <h2 className="font-semibold text-emerald-900 dark:text-emerald-200">Payment confirmed</h2>
            <p className="mt-1 text-sm text-emerald-800/90 dark:text-emerald-200/80">
              We&apos;ve got your payment. Your parts are being prepped — you&apos;ll get tracking
              by email as soon as they ship.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Chosen a method, waiting on the owner to send the details ───────────────
  if (state === "AWAITING_DETAILS" && chosenRailLabel && !snapshot) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-emerald-600/30 bg-emerald-50 p-5 dark:bg-emerald-950/30">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <h2 className="font-semibold text-emerald-900 dark:text-emerald-200">
                {chosenRailLabel} selected
              </h2>
              <p className="mt-1 text-sm text-emerald-800/90 dark:text-emerald-200/80">
                We&apos;re sending your {chosenRailLabel} payment details to your chat and email right
                now. Once you have them, pay and upload your screenshot here — then we ship.
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">Prefer a different method?</p>
          <div className="mt-3">
            <RailRow rails={offeredRails} busy={busy} onSelect={selectRail} />
          </div>
        </div>
      </div>
    );
  }

  // ── Rail picker (AWAITING_DETAILS or REJECTED) ──────────────────────────────
  if (state === "AWAITING_DETAILS" || state === "REJECTED") {
    return (
      <div className="rounded-lg border border-border bg-card p-5">
        {state === "REJECTED" && (
          <p className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            Your last payment couldn&apos;t be verified. Pick a method and try again, or reach out
            and we&apos;ll help.
          </p>
        )}
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
          Choose how to pay
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Select a method and we&apos;ll send you the payment details in chat and by email.
        </p>
        {offeredRails.length === 0 ? (
          <p className="mt-4 rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            We&apos;ll send your payment details in chat, by email and to your phone — then you pay
            and we ship.
          </p>
        ) : (
          <div className="mt-4">
            <RailRow rails={offeredRails} busy={busy} onSelect={selectRail} />
          </div>
        )}
      </div>
    );
  }

  // ── DETAILS_SENT / PROOF_SUBMITTED ──────────────────────────────────────────
  // One "Complete your payment" card, same structure as WHAM's success page:
  // amount + method, tap-to-copy address, payment reference, QR, instructions,
  // chat CTA, then the screenshot upload — everything to pay in one place.
  const canExpire = snapshot ? railDetailsCanExpire(snapshot.railKey) : false;
  const expired = snapshot ? detailsExpired(snapshot.railKey, snapshot.sentAt) : false;
  const expiryAt = snapshot ? detailsExpiryAt(snapshot.sentAt) : null;
  const isCrypto = snapshot?.railKey === "bitcoin";
  const address = snapshot ? snapshot.handle ?? snapshot.destination : "";

  return (
    <div
      id="payment-details-card"
      className="rounded-2xl border-2 border-brand-carbon bg-card p-5 shadow-xl dark:border-white/15 sm:p-6"
    >
      {snapshot ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-torch sm:tracking-[0.3em]">
              Complete your payment
            </p>
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-800">
              <ShieldCheck className="size-3" />
              Channel ready
            </span>
          </div>
          <p className="mt-1 text-lg font-extrabold text-foreground">
            Send {formatPrice(totalCents)} via {snapshot.label}
          </p>
          {snapshot.network && (
            <p className="mt-0.5 text-xs font-semibold text-muted-foreground">{snapshot.network}</p>
          )}

          <CopyRow
            value={address}
            toastLabel={isCrypto ? "Bitcoin address copied" : "Payment details copied"}
            className="mt-3 border-border bg-muted/40 hover:bg-muted"
          >
            <span className="break-all font-mono text-sm font-semibold text-foreground">{address}</span>
          </CopyRow>

          {snapshot.accountName && (
            <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Account name
              </span>
              <span className="text-sm font-bold text-foreground">{snapshot.accountName}</span>
            </div>
          )}

          {/* Payment reference — the same code as the email and chat, so the
              buyer's memo always matches the order. */}
          <CopyRow
            value={orderNumber}
            toastLabel="Payment reference copied"
            className="mt-2 border-amber-200 bg-amber-50 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/30"
            iconClassName="text-amber-600"
          >
            <span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">
                Payment reference · put in the note
              </span>
              <span className="mt-0.5 block break-all font-mono text-sm font-extrabold tracking-wider text-foreground">
                {orderNumber}
              </span>
            </span>
          </CopyRow>

          {snapshot.qrUrl && (
            <div className="mt-4 flex flex-col items-center gap-1.5">
              <div className="rounded-xl border border-zinc-200 bg-white p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- hosted PNG on R2 */}
                <img
                  src={snapshot.qrUrl}
                  alt={`${snapshot.label} QR code for ${address}`}
                  className="size-44 object-contain"
                />
              </div>
              <span className="text-[11px] text-muted-foreground">Scan to pay from your wallet</span>
            </div>
          )}

          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground/90">
            {snapshot.instructions}
          </p>

          {canExpire && (
            <div
              className={cn(
                "mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs",
                expired
                  ? "border-destructive/40 bg-destructive/5 text-destructive"
                  : "border-amber-500/40 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200",
              )}
            >
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {expired
                  ? "These details have expired — request fresh payment details before sending anything."
                  : expiryNote(expiryAt ? formatExpiry(expiryAt) : null)}
              </span>
            </div>
          )}

          {/* Questions go to the chat, where the team sees the order. */}
          <div className="mt-3 rounded-xl border border-brand-torch/20 bg-brand-torch/5 p-3">
            <p className="flex items-start gap-2 text-xs leading-snug text-muted-foreground">
              <MessageCircle className="mt-0.5 size-3.5 shrink-0 text-brand-torch" />
              <span>
                <strong className="text-foreground">Any questions about your order or payment?</strong>{" "}
                Message us in the chat — we&apos;ll answer you there.
              </span>
            </p>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("amp:open-chat"))}
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-full bg-brand-carbon px-4 py-3 text-xs font-bold uppercase tracking-wider text-white transition-[background-color,transform] duration-150 hover:bg-brand-torch active:scale-[0.98] dark:bg-white dark:text-brand-carbon dark:hover:bg-brand-torch dark:hover:text-white"
            >
              <MessageCircle className="size-4" />
              Message us in the chat
            </button>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-xl bg-muted/50 px-3 py-2.5">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
            <p className="text-[11px] leading-snug text-muted-foreground">
              We ship once payment is confirmed, and unused parts are covered by our 30-day returns.
              Paid but something&rsquo;s off?{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-brand-torch underline">
                {CONTACT_EMAIL}
              </a>{" "}
              — we reply fast.
            </p>
          </div>
        </>
      ) : null}

      {/* Proof upload — inside the same card, like WHAM. */}
      <div className={cn(snapshot && "mt-4 border-t border-border pt-4")}>
        <h2 className="text-sm font-bold text-foreground">
          {state === "PROOF_SUBMITTED" ? "Proof submitted" : "Upload proof of payment"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {state === "PROOF_SUBMITTED"
            ? "We're verifying your payment — you'll get a confirmation shortly. Need to re-upload? Add a clearer screenshot below."
            : isCrypto
              ? "After you send it, upload a screenshot of the transaction (or reply in the chat with the TX ID) so we can verify and ship."
              : "After you pay, upload a screenshot so we can confirm and ship."}
        </p>

        {proofImageUrl && (
          <div className="relative mt-3 h-40 w-full max-w-xs overflow-hidden rounded-md border border-border">
            <Image src={proofImageUrl} alt="Your uploaded payment proof" fill sizes="320px" className="object-contain" unoptimized />
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) uploadProof(f);
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="mt-4 w-full sm:w-auto"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading…
            </>
          ) : (
            <>
              <Upload className="mr-2 h-4 w-4" />
              {proofImageUrl ? "Replace screenshot" : "Upload screenshot"}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

/** Full-width tap-to-copy row (WHAM pattern) — typing a BTC address is how payments get lost. */
function CopyRow({
  value,
  toastLabel,
  className,
  iconClassName,
  children,
}: {
  value: string;
  toastLabel: string;
  className?: string;
  iconClassName?: string;
  children: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(toastLabel);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy — press and hold to select it instead.");
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
        className,
      )}
    >
      {children}
      {copied ? (
        <Check className="size-4 shrink-0 text-emerald-600" />
      ) : (
        <Copy className={cn("size-4 shrink-0 text-muted-foreground", iconClassName)} />
      )}
    </button>
  );
}

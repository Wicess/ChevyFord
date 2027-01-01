"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { Bitcoin, Check, Copy, CreditCard, Loader2, ShieldCheck, Upload, Clock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
  const { orderNumber, state, offeredRails, snapshot, proofImageUrl, chosenRailLabel } = props;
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
  const canExpire = snapshot ? railDetailsCanExpire(snapshot.railKey) : false;
  const expired = snapshot ? detailsExpired(snapshot.railKey, snapshot.sentAt) : false;
  const expiryAt = snapshot ? detailsExpiryAt(snapshot.sentAt) : null;

  return (
    <div className="space-y-4">
      {snapshot && (
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
            Pay with {snapshot.label}
          </h2>
          {snapshot.qrUrl ? (
            // Receive-style QR: big white tile so it scans from another phone.
            <div className="mx-auto mt-4 w-fit rounded-3xl bg-white p-3 shadow-sm ring-1 ring-black/5">
              {/* eslint-disable-next-line @next/next/no-img-element -- hosted PNG on R2 */}
              <img
                src={snapshot.qrUrl}
                alt={`${snapshot.label} QR code — ${snapshot.handle ?? snapshot.destination}`}
                className="size-56 object-contain sm:size-60"
              />
            </div>
          ) : null}
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-border bg-muted/40 p-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">
                {snapshot.qrUrl ? `Our ${snapshot.label} address` : "Send to"}
              </p>
              <p className="mt-0.5 break-all font-mono text-sm font-semibold leading-snug">
                {snapshot.handle ?? snapshot.destination}
              </p>
              {snapshot.network && <p className="mt-1 text-xs text-muted-foreground">{snapshot.network}</p>}
            </div>
            <CopyButton value={snapshot.handle ?? snapshot.destination} label={snapshot.qrUrl ? "address" : "details"} />
          </div>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground">
            {snapshot.instructions}
          </p>

          {canExpire && (
            <div
              className={cn(
                "mt-3 flex items-start gap-2 rounded-md border p-3 text-xs",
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
        </div>
      )}

      {/* Proof upload */}
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
          {state === "PROOF_SUBMITTED" ? "Proof submitted" : "Upload proof of payment"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {state === "PROOF_SUBMITTED"
            ? "We're verifying your payment — you'll get a confirmation email shortly. Need to re-upload? Add a clearer screenshot below."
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
          className="mt-4"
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

/** One-tap copy for the pay-to address or handle — typing a BTC address is how payments get lost. */
function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`Copied ${label}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy — press and hold to select it instead.");
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-background text-foreground transition-colors hover:bg-muted active:scale-95"
    >
      {copied ? <Check className="size-5 text-emerald-600" /> : <Copy className="size-5" />}
    </button>
  );
}

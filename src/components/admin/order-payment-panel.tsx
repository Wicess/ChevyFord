"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { composeOrderReminder, type OrderReminderItem } from "@/lib/order-sms";

export type PanelPayment = {
  orderNumber: string;
  state: string;
  methodKey: string | null;
  methodLabel: string | null;
  /** The buyer picked a manual rail, so details can be posted. */
  canPost: boolean;
  isCrypto: boolean;
  /** What the buyer currently sees. */
  destination: string | null;
  network: string | null;
  sentAt: string | null;
  expired: boolean;
  /** Prefill for the form: the snapshot if sent, else the rail's saved config. */
  defaults: { handle: string; accountName: string; network: string; instructions: string; qrUrl: string };
  totalCents: number;
  customerFirstName: string | null;
  items: OrderReminderItem[];
  proofUrls: string[];
  txRef: string | null;
};

/** What to ask the owner to paste, per rail — so "destination" is never vague. */
function handleFieldFor(methodKey: string | null): { label: string; placeholder: string } {
  switch (methodKey) {
    case "cash-app":
      return { label: "Your Cash App $Cashtag", placeholder: "$YourCashtag" };
    case "zelle":
      return { label: "Your Zelle email or phone", placeholder: "you@email.com / (555) 123-4567" };
    case "apple-pay":
      return { label: "Your Apple Cash phone or email", placeholder: "(555) 123-4567 / you@email.com" };
    case "chime":
      return { label: "Your $ChimeSign", placeholder: "$YourChimeSign" };
    case "bitcoin":
      return { label: "Your wallet address", placeholder: "bc1… receive address" };
    default:
      return { label: "Payment handle / tag / address", placeholder: "Where the buyer sends the money" };
  }
}

const STATE_META: Record<string, { label: string; cls: string }> = {
  AWAITING_DETAILS: { label: "Needs payment details", cls: "bg-amber-100 text-amber-800" },
  DETAILS_SENT: { label: "Details sent — awaiting payment", cls: "bg-blue-100 text-blue-800" },
  PROOF_SUBMITTED: { label: "Proof submitted — verify", cls: "bg-rose-100 text-rose-800" },
  PAID: { label: "Paid", cls: "bg-emerald-100 text-emerald-800" },
  REJECTED: { label: "Rejected — awaiting re-submit", cls: "bg-zinc-200 text-zinc-700" },
};

export function OrderPaymentPanel({ payment }: { payment: PanelPayment }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [dest, setDest] = useState(payment.defaults.handle);
  const [accountName, setAccountName] = useState(payment.defaults.accountName);
  const [network, setNetwork] = useState(payment.defaults.network);
  const [instructions, setInstructions] = useState(payment.defaults.instructions);
  const [qrUrl, setQrUrl] = useState(payment.defaults.qrUrl);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const handleField = handleFieldFor(payment.methodKey);

  const meta = STATE_META[payment.state] ?? { label: payment.state, cls: "bg-zinc-100 text-zinc-600" };
  const needsDetails = payment.state === "AWAITING_DETAILS" || payment.state === "REJECTED";
  const showForm = payment.canPost && (needsDetails || editing);

  async function uploadQr(file: File) {
    setUploadingQr(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("folder", "uploads");
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "QR upload failed");
        return;
      }
      setQrUrl(data.data.publicUrl);
      toast.success("QR uploaded");
    } catch {
      toast.error("QR upload failed");
    } finally {
      setUploadingQr(false);
    }
  }

  function act(bodyObj: Record<string, unknown>, successMsg: string, after?: () => void) {
    start(async () => {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(payment.orderNumber)}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyObj),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "Action failed");
        return;
      }
      toast.success(successMsg);
      after?.();
      router.refresh();
    });
  }

  const inputCls =
    "h-11 w-full rounded-md border border-input bg-background px-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-torch sm:h-10 sm:text-sm";

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold uppercase">Payment</h3>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${meta.cls}`}>{meta.label}</span>
      </div>

      {!payment.methodKey && (
        <p className="mt-3 text-sm text-muted-foreground">The buyer hasn&rsquo;t chosen a payment method yet.</p>
      )}

      {/* Current details shown to the buyer */}
      {payment.destination && !needsDetails && (
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Method</dt>
            <dd className="font-medium">{payment.methodLabel ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Destination</dt>
            <dd className="break-all text-right font-mono text-xs font-semibold">{payment.destination}</dd>
          </div>
          {payment.network && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Network</dt>
              <dd className="font-medium">{payment.network}</dd>
            </div>
          )}
          {payment.sentAt && (
            <p className={`pt-1 text-[11px] ${payment.expired ? "font-semibold text-rose-600" : "text-muted-foreground"}`}>
              Sent {new Date(payment.sentAt).toLocaleString("en-US")}
              {payment.expired ? " · expired — re-send fresh details" : ""}
            </p>
          )}
        </dl>
      )}
      {!payment.destination && payment.methodLabel && !needsDetails && (
        <p className="mt-3 text-sm">
          Paying with <strong>{payment.methodLabel}</strong>
        </p>
      )}

      {/* Copy-and-send chase message. Carries no payment credentials — those
          rotate and a chat message outlives them — so it links to the order page.
          Hidden once PAID; there is nothing left to chase. */}
      {payment.state !== "PAID" && (
        <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-600">Remind the buyer</p>
          <p className="mt-1 text-[11px] leading-snug text-zinc-500">
            A nudge with the order and what&rsquo;s in it — no payment details, so it&rsquo;s safe to
            forward. Links them to their order page.
          </p>
          <button
            type="button"
            onClick={async () => {
              const text = composeOrderReminder({
                orderNumber: payment.orderNumber,
                totalCents: payment.totalCents,
                customerFirstName: payment.customerFirstName,
                items: payment.items,
                awaitingVerification: payment.state === "PROOF_SUBMITTED",
              });
              try {
                await navigator.clipboard.writeText(text);
              } catch {
                // The Clipboard API needs a secure context; fall back so the owner still gets the text.
                const ta = document.createElement("textarea");
                ta.value = text;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand("copy");
                ta.remove();
              }
              setCopied(true);
              toast.success("Reminder copied — paste it to the buyer");
              window.setTimeout(() => setCopied(false), 2000);
            }}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs font-bold text-zinc-700 transition-colors hover:bg-zinc-100 active:scale-[0.99]"
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-emerald-600" /> Copied
              </>
            ) : (
              <>
                <Copy className="size-3.5" /> Copy order reminder
              </>
            )}
          </button>
        </div>
      )}

      {(payment.proofUrls.length > 0 || payment.txRef) && (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-rose-700">Buyer proof</p>
          {payment.txRef && <p className="mt-1 break-all font-mono text-xs text-rose-900">Ref: {payment.txRef}</p>}
          {payment.proofUrls.length > 0 && (
            <>
              {payment.proofUrls.length > 1 && (
                <p className="mt-1 text-[11px] font-semibold text-rose-700">{payment.proofUrls.length} screenshots</p>
              )}
              <div className={payment.proofUrls.length > 1 ? "mt-2 grid grid-cols-2 gap-2" : "mt-2"}>
                {payment.proofUrls.map((url, i) => (
                  <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="relative block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Payment proof ${i + 1} of ${payment.proofUrls.length}`}
                      className="max-h-64 w-auto rounded-md border"
                    />
                    {payment.proofUrls.length > 1 && (
                      <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {i + 1}
                      </span>
                    )}
                  </a>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href={`/api/admin/orders/${encodeURIComponent(payment.orderNumber)}/proof-download`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <Download className="size-3.5" /> Download image
                </a>
                <a
                  href={payment.proofUrls[0]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  Open full ↗
                </a>
              </div>
            </>
          )}
        </div>
      )}

      {/* Post / edit the payment details the buyer sees */}
      {showForm ? (
        <div className="mt-3 space-y-2 border-t pt-3">
          <p className="text-[11px] font-semibold text-muted-foreground">
            Buyer chose <strong className="text-foreground">{payment.methodLabel ?? "this method"}</strong>. Paste
            your details below — the instructions write themselves and the buyer sees them instantly in chat
            (and gets an email with the invoice).
          </p>
          <label className="block">
            <span className="block text-[11px] font-medium text-foreground">{handleField.label}</span>
            <input
              className={`mt-1 ${inputCls}`}
              placeholder={handleField.placeholder}
              value={dest}
              onChange={(e) => setDest(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-medium text-foreground">
              Account holder name <span className="text-muted-foreground">(auto-fills from the rail)</span>
            </span>
            <input
              className={`mt-1 ${inputCls}`}
              placeholder="e.g. Jordan Miles"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
            />
          </label>
          {payment.isCrypto && (
            <label className="block">
              <span className="block text-[11px] font-medium text-foreground">Network</span>
              <input
                className={`mt-1 ${inputCls}`}
                placeholder="e.g. Bitcoin (BTC) — on-chain"
                value={network}
                onChange={(e) => setNetwork(e.target.value)}
              />
            </label>
          )}
          <details className="rounded-md border border-dashed">
            <summary className="cursor-pointer px-2.5 py-2 text-xs font-semibold text-muted-foreground">
              Custom instructions (optional)
            </summary>
            <textarea
              className="block min-h-[96px] w-full rounded-b-md border-t bg-background p-2.5 text-base focus:outline-none sm:text-sm"
              placeholder="Blank = the rail's saved template. {{amount}}, {{destination}}, {{orderNumber}} fill in."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </details>
          {/* Optional QR / pay-screen image the buyer sees */}
          <div className="flex items-center gap-2">
            <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-input bg-background px-2.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-accent">
              {uploadingQr ? "Uploading…" : qrUrl ? "Replace QR image" : "Upload QR image (optional)"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingQr}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadQr(f);
                }}
              />
            </label>
            {qrUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrUrl} alt="QR" className="size-10 rounded border object-contain" />
            )}
          </div>
          <button
            type="button"
            disabled={pending || uploadingQr || !dest.trim()}
            onClick={() =>
              act(
                {
                  action: "post-details",
                  destination: dest.trim(),
                  accountName: accountName.trim() || undefined,
                  network: network.trim() || undefined,
                  instructions: instructions.trim() || undefined,
                  qrUrl: qrUrl.trim() || undefined,
                },
                "Payment details sent to buyer",
                () => setEditing(false),
              )
            }
            className="w-full rounded-full bg-brand-carbon py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-torch disabled:opacity-50"
          >
            {pending ? "Sending…" : "Send details to buyer"}
          </button>
          {editing && !needsDetails && (
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="w-full py-1 text-center text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          )}
        </div>
      ) : payment.state !== "PAID" && payment.methodKey ? (
        <div className="mt-3 space-y-2 border-t pt-3">
          {payment.canPost && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="w-full rounded-full border border-input bg-background py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent"
            >
              {payment.expired ? "Re-send fresh payment details" : "Edit / post payment details manually"}
            </button>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => act({ action: "mark-paid" }, "Marked paid")}
              className="flex-1 rounded-full bg-emerald-600 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              Mark paid
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => act({ action: "reject" }, "Marked rejected")}
              className="flex-1 rounded-full border border-rose-300 py-2.5 text-sm font-bold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50"
            >
              Reject
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

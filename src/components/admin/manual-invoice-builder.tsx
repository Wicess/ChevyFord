"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Download,
  Eye,
  FilePlus2,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPrice } from "@/lib/utils";
import { encodeInvoice, type InvoiceData } from "@/lib/invoice-doc";

export type InvoiceProductOption = { title: string; wholesale: boolean; priceCents: number };
export type InvoicePaymentOption = { key: string; label: string; details: string };
export type InvoiceClientOption = {
  name: string;
  email: string;
  phone: string;
  address: string;
  country: string;
};

type Line = { name: string; qty: string; unit: string }; // unit in dollars

type Draft = {
  number: string;
  date: string; // yyyy-mm-dd
  time: string; // HH:mm
  showTime: boolean;
  dueDate: string; // yyyy-mm-dd or ""
  name: string;
  email: string;
  phone: string;
  address: string;
  country: string;
  lines: Line[];
  discountMode: "percent" | "amount";
  discount: string;
  discountReason: string;
  discountNote: string;
  shipping: string;
  shippingLabel: string;
  paymentKey: string; // a method key, "custom" or "none"
  paymentLabel: string;
  paymentDetails: string;
  notes: string[];
};

const DRAFT_KEY = "amp_manual_invoice_draft_v1";

/** Dispatched by the Saved Invoices list to load an invoice back into the
 *  builder for editing. Detail is the stored InvoiceData. */
export const EDIT_INVOICE_EVENT = "amp:edit-invoice";
const SHIPPING_PRESETS = ["Shipping", "Freight shipping", "Express shipping", "Local pickup"];
const DISCOUNT_REASONS = ["Multi-part discount", "Returning customer discount", "Shop / builder discount", "Special offer"];
const DISCOUNT_NOTES = [
  "Applies to this order only.",
  "Thank you for being a returning client.",
  "Valid when paid by the due date.",
];
const NOTE_PRESETS = [
  "Prices held for 48 hours.",
  "Ships within 1–2 business days of payment confirmation.",
  "Please confirm fitment for your year, model and trim before paying.",
  "Tracking number sent as soon as the part ships.",
  "Freight items ship curbside — someone must be present to sign.",
];

const pad = (n: number) => String(n).padStart(2, "0");
const toCents = (v: string) => Math.max(0, Math.round((parseFloat(v) || 0) * 100));
const qtyOf = (v: string) => Math.max(0, parseInt(v || "0", 10) || 0);
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function newNumber(d = new Date()): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `AMP-INV-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${rand}`;
}

function blankDraft(payments: InvoicePaymentOption[]): Draft {
  const now = new Date();
  const btc = payments.find((p) => p.key === "bitcoin");
  return {
    number: newNumber(now),
    date: isoDate(now),
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    showTime: true,
    dueDate: "",
    name: "",
    email: "",
    phone: "",
    address: "",
    country: "",
    lines: [{ name: "", qty: "1", unit: "" }],
    discountMode: "percent",
    discount: "",
    discountReason: "",
    discountNote: "",
    shipping: "",
    shippingLabel: "Shipping",
    // Bitcoin first when offered: its address is stable enough to print.
    paymentKey: btc ? "bitcoin" : payments[0]?.key ?? "custom",
    paymentLabel: btc?.label ?? payments[0]?.label ?? "",
    paymentDetails: btc?.details ?? "",
    notes: [],
  };
}

/** Load a saved InvoiceData back into an editable Draft. Reverses build(); a few
 *  display-only bits (exact time, the discount-reason label) don't round-trip, so
 *  they reset to defaults and can be re-picked — the money, lines, client and
 *  number (which keys the upsert on re-save) are preserved. */
function draftFromInvoice(data: InvoiceData, payments: InvoicePaymentOption[]): Draft {
  const base = blankDraft(payments);
  const parsed = data.date ? new Date(data.date) : null;
  const lines = (data.lines?.length ? data.lines : [{ name: "", qty: 1, unitCents: 0 }]).map((l) => ({
    name: l.name ?? "",
    qty: String(l.qty ?? 1),
    unit: ((l.unitCents ?? 0) / 100).toString(),
  }));
  return {
    ...base,
    number: data.orderNumber || base.number,
    date: parsed && !Number.isNaN(parsed.getTime()) ? isoDate(parsed) : base.date,
    showTime: !!data.time,
    dueDate: "",
    name: data.client?.name ?? "",
    email: data.client?.email ?? "",
    phone: data.client?.phone ?? "",
    address: data.client?.address ?? "",
    country: "",
    lines,
    discountMode: "amount",
    discount: data.discountCents ? (data.discountCents / 100).toString() : "",
    discountReason: "",
    discountNote: data.discountNote ?? "",
    shipping: data.shippingCents ? (data.shippingCents / 100).toString() : "",
    shippingLabel: data.shippingLabel || "Shipping",
    paymentKey: data.hidePayment ? "none" : "custom",
    paymentLabel: data.paymentLabel ?? "",
    paymentDetails: data.paymentDetails ?? "",
    notes: Array.isArray(data.notes) ? data.notes : [],
  };
}

/** "2026-10-14" → "October 14, 2026" (no timezone shift — it's a calendar date). */
function displayDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** "15:45" → "3:45 PM". */
function displayTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return "";
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
}

export function ManualInvoiceBuilder({
  products,
  payments,
  clients,
}: {
  products: InvoiceProductOption[];
  payments: InvoicePaymentOption[];
  clients: InvoiceClientOption[];
}) {
  const router = useRouter();
  // The number, date and time come from the clock and Math.random, so the first
  // render leaves them blank (server and client must match) and the mount
  // effect fills them in — or restores the saved draft.
  const [draft, setDraft] = useState<Draft>(() => ({ ...blankDraft(payments), number: "", date: "", time: "" }));
  const [loaded, setLoaded] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [busy, setBusy] = useState<null | "email" | "chat">(null);
  const [clientQuery, setClientQuery] = useState("");
  const summaryRef = useRef<HTMLDivElement>(null);
  const productByTitle = useMemo(
    () => new Map(products.map((p) => [p.title.toLowerCase(), p])),
    [products],
  );

  // Restore an unfinished invoice after a reload, and keep saving as you type,
  // so a half-built invoice is never lost to a closed tab.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      setDraft(raw ? { ...blankDraft(payments), ...(JSON.parse(raw) as Partial<Draft>) } : blankDraft(payments));
    } catch {
      setDraft(blankDraft(payments)); // no storage — start fresh
    }
    setLoaded(true);
    // Mount-only restore.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* private mode — drafts just don't persist */
    }
  }, [draft, loaded]);

  // Edit a saved invoice: the Saved Invoices list dispatches its stored data and
  // we load it back into the form (same number → re-saving updates it in place).
  useEffect(() => {
    function onEdit(e: Event) {
      const data = (e as CustomEvent<InvoiceData>).detail;
      if (!data) return;
      setDraft(draftFromInvoice(data, payments));
      setPreviewUrl(null);
      toast.success(`Editing invoice ${data.orderNumber ?? ""}`.trim());
      requestAnimationFrame(() =>
        window.scrollTo({ top: 0, behavior: "smooth" }),
      );
    }
    window.addEventListener(EDIT_INVOICE_EVENT, onEdit);
    return () => window.removeEventListener(EDIT_INVOICE_EVENT, onEdit);
  }, [payments]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setLine = (i: number, patch: Partial<Line>) =>
    setDraft((d) => ({ ...d, lines: d.lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l)) }));
  const removeLine = (i: number) =>
    setDraft((d) => ({
      ...d,
      lines: d.lines.length > 1 ? d.lines.filter((_, idx) => idx !== i) : [{ name: "", qty: "1", unit: "" }],
    }));

  // ── All the arithmetic, in one place ───────────────────────────────────────
  const subtotalCents = draft.lines.reduce((s, l) => s + toCents(l.unit) * qtyOf(l.qty), 0);
  const pct = Math.min(100, parseFloat(draft.discount) || 0);
  const discountCents =
    draft.discountMode === "percent"
      ? Math.round((subtotalCents * pct) / 100)
      : Math.min(subtotalCents, toCents(draft.discount));
  const shippingCents = toCents(draft.shipping);
  const totalCents = Math.max(0, subtotalCents - discountCents + shippingCents);
  const pctSuffix = draft.discountMode === "percent" && pct > 0 ? ` (${+pct.toFixed(2)}%)` : "";
  const discountLabel = `${draft.discountReason.trim() || "Discount"}${pctSuffix}`;

  function build(): InvoiceData {
    const address = [draft.address.replace(/\s*\n\s*/g, ", ").trim(), draft.country.trim()]
      .filter(Boolean)
      .join(", ");
    return {
      orderNumber: draft.number.trim() || newNumber(),
      numberLabel: "Invoice No.",
      date: displayDate(draft.date),
      time: draft.showTime ? displayTime(draft.time) : undefined,
      dueDate: draft.dueDate ? displayDate(draft.dueDate) : undefined,
      client: {
        name: draft.name.trim(),
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        address,
      },
      lines: draft.lines
        .filter((l) => l.name.trim())
        .map((l) => ({ name: l.name.trim(), qty: qtyOf(l.qty), unitCents: toCents(l.unit) })),
      shippingCents,
      shippingLabel: draft.shippingLabel.trim() || "Shipping",
      discountCents,
      discountLabel,
      discountNote: discountCents > 0 ? draft.discountNote.trim() || undefined : undefined,
      hidePayment: draft.paymentKey === "none",
      paymentLabel: draft.paymentLabel.trim(),
      paymentDetails: draft.paymentDetails.trim() || undefined,
      notes: draft.notes.map((n) => n.trim()).filter(Boolean),
      note: "",
    };
  }

  const itemCount = draft.lines.filter((l) => l.name.trim()).length;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim());
  const problems = [
    !draft.name.trim() && "the client's name",
    !emailOk && "a valid email",
    itemCount === 0 && "at least one item",
  ].filter(Boolean) as string[];

  // ── Past clients ───────────────────────────────────────────────────────────
  const clientMatches = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return clients
      .filter((c) => c.name.toLowerCase().includes(q) || c.email.includes(q))
      .slice(0, 6);
  }, [clientQuery, clients]);

  function pickClient(c: InvoiceClientOption) {
    setDraft((d) => ({
      ...d,
      name: c.name || d.name,
      email: c.email,
      phone: c.phone || d.phone,
      address: c.address || d.address,
      country: c.country || d.country,
    }));
    setClientQuery("");
    toast.success(`Filled in ${c.name || c.email}`);
  }

  // When an item name matches a product exactly, fill its listed price (retail
  // only — wholesale is priced off a formula, so that one is left for you).
  function onItemName(i: number, name: string) {
    const match = productByTitle.get(name.trim().toLowerCase());
    const current = draft.lines[i];
    const fill = match && !match.wholesale && match.priceCents > 0 && !toCents(current.unit);
    setLine(i, { name, ...(fill ? { unit: (match.priceCents / 100).toFixed(2) } : {}) });
  }

  function addNote(text = "") {
    if (text && draft.notes.includes(text)) return;
    set("notes", [...draft.notes, text]);
  }

  function dueIn(days: number) {
    const [y, m, d] = draft.date.split("-").map(Number);
    const base = y ? new Date(y, m - 1, d) : new Date();
    base.setDate(base.getDate() + days);
    set("dueDate", isoDate(base));
  }

  function choosePayment(key: string) {
    const m = payments.find((p) => p.key === key);
    setDraft((d) => ({
      ...d,
      paymentKey: key,
      paymentLabel: m ? m.label : key === "custom" ? d.paymentLabel : "",
      paymentDetails: m ? m.details : key === "custom" ? d.paymentDetails : "",
    }));
  }

  // Preview renders on request rather than on every keystroke — each render is
  // a server call, and an invoice only needs looking at once it's filled in.
  const lastPreview = useRef<string | null>(null);
  function preview() {
    const url = `/api/admin/invoices/image?d=${encodeURIComponent(encodeInvoice(build()))}`;
    summaryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (url === lastPreview.current) return;
    lastPreview.current = url;
    setPreviewLoading(true);
    setPreviewUrl(url);
  }

  // Keep the invoice in the "Saved invoices" list so it can be downloaded
  // again later. Download and send save it too — an invoice that went out
  // should never exist only in someone's downloads folder.
  async function save(opts?: { quiet?: boolean }): Promise<boolean> {
    try {
      const res = await fetch("/api/admin/invoices/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ d: encodeInvoice(build()) }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        if (!opts?.quiet) toast.error(data?.error ?? "Couldn't save the invoice");
        return false;
      }
      if (!opts?.quiet) toast.success("Invoice saved");
      router.refresh();
      return true;
    } catch {
      if (!opts?.quiet) toast.error("Couldn't save the invoice");
      return false;
    }
  }

  function download() {
    void save({ quiet: true });
    const a = document.createElement("a");
    a.href = `/api/admin/invoices/image?download=1&d=${encodeURIComponent(encodeInvoice(build()))}`;
    a.click();
  }

  async function send(channel: "email" | "chat") {
    if (problems.length) {
      toast.error(`Add ${problems.join(", ")} first.`);
      return;
    }
    const where =
      channel === "email" ? `Email it to ${draft.email.trim()}` : `Send it to ${draft.email.trim()}'s chat`;
    if (!window.confirm(`${where} — total ${formatPrice(totalCents)}?`)) return;
    setBusy(channel);
    try {
      const res = await fetch("/api/admin/invoices/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ d: encodeInvoice(build()), channel }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "Couldn't send the invoice");
        return;
      }
      toast.success(channel === "email" ? "Invoice emailed to the client" : "Invoice sent to the client's chat");
      void save({ quiet: true });
    } catch {
      toast.error("Couldn't send the invoice");
    } finally {
      setBusy(null);
    }
  }

  function startNew() {
    if (!window.confirm("Start a new invoice? This clears the form.")) return;
    setDraft(blankDraft(payments));
    setPreviewUrl(null);
    lastPreview.current = null;
  }

  const steps = [
    !!draft.name.trim() && emailOk,
    itemCount > 0,
  ];

  return (
    <div className="grid gap-6 pb-24 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:pb-0">
      {/* ── Form ─────────────────────────────────────────────────────────── */}
      <div className="space-y-5">
        <Card
          step={1}
          done={steps[0]}
          title="Who is it for?"
          action={
            <button
              type="button"
              onClick={startNew}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-accent"
            >
              <FilePlus2 className="size-3.5" /> New invoice
            </button>
          }
        >
          {clients.length ? (
            <div className="relative mb-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={clientQuery}
                onChange={(e) => setClientQuery(e.target.value)}
                placeholder="Past client? Search by name or email to fill everything in"
                className="h-11 pl-9"
              />
              {clientMatches.length ? (
                <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border bg-popover shadow-lg">
                  {clientMatches.map((c) => (
                    <li key={c.email}>
                      <button
                        type="button"
                        onClick={() => pickClient(c)}
                        className="flex w-full flex-col items-start px-3 py-2.5 text-left hover:bg-accent"
                      >
                        <span className="text-sm font-semibold">{c.name || c.email}</span>
                        <span className="w-full truncate text-xs text-muted-foreground">
                          {c.email}
                          {c.address ? ` · ${c.address}` : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Client name">
              <Input value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="Full name or business" className="h-11" />
            </Field>
            <Field label="Email">
              <Input type="email" inputMode="email" value={draft.email} onChange={(e) => set("email", e.target.value)} placeholder="client@email.com" className="h-11" />
            </Field>
            <Field label="Phone (optional)">
              <Input type="tel" inputMode="tel" value={draft.phone} onChange={(e) => set("phone", e.target.value)} placeholder="(555) 123-4567" className="h-11" />
            </Field>
            <Field label="Country">
              <Input value={draft.country} onChange={(e) => set("country", e.target.value)} placeholder="e.g. United States" className="h-11" />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <Textarea value={draft.address} onChange={(v) => set("address", v)} placeholder="Street, city, state / region, postcode" />
            </Field>
          </div>
        </Card>

        <Card step={2} done={steps[1]} title="What are they buying?">
          <datalist id="invoice-products">
            {products.map((p) => (
              <option key={p.title} value={p.title} />
            ))}
          </datalist>
          <div className="space-y-3">
            <div className="hidden grid-cols-[minmax(0,1fr)_72px_104px_104px_36px] gap-2 px-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:grid">
              <span>Item</span>
              <span className="text-center">Qty</span>
              <span className="text-right">Price each</span>
              <span className="text-right">Amount</span>
              <span />
            </div>
            {draft.lines.map((l, i) => (
              <div key={i} className="rounded-xl border p-3 sm:rounded-none sm:border-0 sm:p-0">
                <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,1fr)_72px_104px_104px_36px] sm:items-center">
                  <Input
                    list="invoice-products"
                    value={l.name}
                    onChange={(e) => onItemName(i, e.target.value)}
                    placeholder="Type a part name…"
                    className="col-span-2 h-11 sm:col-span-1"
                  />
                  <div>
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:hidden">Qty</span>
                    <Input value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value.replace(/[^\d]/g, "") })} inputMode="numeric" className="h-11 text-center" />
                  </div>
                  <div>
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:hidden">Price each ($)</span>
                    <Input value={l.unit} onChange={(e) => setLine(i, { unit: e.target.value.replace(/[^\d.]/g, "") })} inputMode="decimal" placeholder="0.00" className="h-11 text-right tabular-nums" />
                  </div>
                  <p className="hidden text-right text-sm font-semibold tabular-nums sm:block">
                    {formatPrice(toCents(l.unit) * qtyOf(l.qty))}
                  </p>
                  <button
                    type="button"
                    onClick={() => removeLine(i)}
                    aria-label="Remove item"
                    className="hidden size-9 place-items-center rounded-md text-red-600 hover:bg-red-50 sm:grid"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between sm:hidden">
                  <button type="button" onClick={() => removeLine(i)} className="text-xs font-semibold text-red-600">
                    Remove
                  </button>
                  <span className="text-sm font-semibold tabular-nums">{formatPrice(toCents(l.unit) * qtyOf(l.qty))}</span>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() => set("lines", [...draft.lines, { name: "", qty: "1", unit: "" }])}
              className="h-10 w-full gap-1 sm:w-auto"
            >
              <Plus className="size-4" /> Add another item
            </Button>
            <p className="text-[11px] text-muted-foreground">
              Pick a part from the suggestions and its listed price fills in — change it if you agreed a different price.
            </p>
          </div>
        </Card>

        <Card step={3} title="Discount & shipping" optional>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Discount</Label>
              <div className="flex gap-2">
                <div className="inline-flex h-11 shrink-0 rounded-md border p-0.5">
                  {(["percent", "amount"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => set("discountMode", m)}
                      className={`rounded px-3.5 text-sm font-semibold transition-colors ${draft.discountMode === m ? "bg-zinc-900 text-white" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      {m === "percent" ? "%" : "$"}
                    </button>
                  ))}
                </div>
                <Input
                  value={draft.discount}
                  onChange={(e) => set("discount", e.target.value.replace(/[^\d.]/g, ""))}
                  inputMode="decimal"
                  placeholder={draft.discountMode === "percent" ? "e.g. 15" : "e.g. 50.00"}
                  className="h-11 tabular-nums"
                />
              </div>
              {discountCents > 0 ? (
                <p className="text-xs font-semibold text-emerald-600">
                  Takes {formatPrice(discountCents)} off the subtotal.
                </p>
              ) : null}
              {toCents(draft.discount) > 0 || pct > 0 ? (
                <div className="space-y-2 rounded-xl bg-zinc-50 p-3">
                  <Field label="Name it (optional)">
                    <Input value={draft.discountReason} onChange={(e) => set("discountReason", e.target.value)} placeholder="Discount" className="h-10 bg-white" />
                  </Field>
                  <Chips options={DISCOUNT_REASONS} active={draft.discountReason} onPick={(v) => set("discountReason", v)} />
                  <Field label="Small note under the discount (optional)">
                    <Input value={draft.discountNote} onChange={(e) => set("discountNote", e.target.value)} placeholder="e.g. Applies to this order only." className="h-10 bg-white" />
                  </Field>
                  <Chips options={DISCOUNT_NOTES} active={draft.discountNote} onPick={(v) => set("discountNote", v)} />
                </div>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Shipping ($)</Label>
              <Input
                value={draft.shipping}
                onChange={(e) => set("shipping", e.target.value.replace(/[^\d.]/g, ""))}
                inputMode="decimal"
                placeholder="Leave empty for FREE"
                className="h-11 tabular-nums"
              />
              <Chips options={SHIPPING_PRESETS} active={draft.shippingLabel} onPick={(v) => set("shippingLabel", v)} />
            </div>
          </div>
        </Card>

        <Card step={4} title="Notes for the client" optional>
          <div className="space-y-2">
            {draft.notes.map((n, i) => (
              <div key={i} className="flex items-start gap-2">
                <Textarea
                  value={n}
                  onChange={(v) => set("notes", draft.notes.map((x, idx) => (idx === i ? v : x)))}
                  placeholder="Write a note…"
                  rows={1}
                />
                <button
                  type="button"
                  onClick={() => set("notes", draft.notes.filter((_, idx) => idx !== i))}
                  aria-label="Remove note"
                  className="mt-1.5 grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
            <Button type="button" variant="outline" onClick={() => addNote("")} className="h-10 w-full gap-1 sm:w-auto">
              <Plus className="size-4" /> Add a note
            </Button>
            <p className="pt-1 text-[11px] text-muted-foreground">Or tap one to add it:</p>
            <Chips
              options={NOTE_PRESETS}
              active={null}
              used={draft.notes}
              onPick={(v) => addNote(v)}
            />
          </div>
        </Card>

        <Card step={5} title="How they pay">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Payment method">
              <select
                value={draft.paymentKey}
                onChange={(e) => choosePayment(e.target.value)}
                className="h-11 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {payments.map((p) => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
                <option value="custom">Other…</option>
                <option value="none">Don&rsquo;t show payment</option>
              </select>
            </Field>
            {draft.paymentKey === "custom" ? (
              <Field label="Method name">
                <Input value={draft.paymentLabel} onChange={(e) => set("paymentLabel", e.target.value)} placeholder="e.g. Wire transfer" className="h-11" />
              </Field>
            ) : <div className="hidden sm:block" />}
            {draft.paymentKey !== "none" ? (
              <Field label="Payment details (optional)" className="sm:col-span-2">
                <Input
                  value={draft.paymentDetails}
                  onChange={(e) => set("paymentDetails", e.target.value)}
                  placeholder="Wallet address, handle or terms — printed under the method"
                  className="h-11 font-mono text-xs"
                />
              </Field>
            ) : null}
          </div>
        </Card>

        <Card step={6} title="Invoice number & dates" hint="Filled in for you — change only if you need to.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Invoice number">
              <Input value={draft.number} onChange={(e) => set("number", e.target.value)} className="h-11 font-mono" />
            </Field>
            <Field label="Invoice date">
              <Input type="date" value={draft.date} onChange={(e) => set("date", e.target.value)} className="h-11" />
            </Field>
            <Field
              label={
                <span className="flex items-center justify-between gap-2">
                  Time
                  <label className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    <input type="checkbox" checked={draft.showTime} onChange={(e) => set("showTime", e.target.checked)} className="size-3.5 accent-zinc-900" />
                    Show on invoice
                  </label>
                </span>
              }
            >
              <Input type="time" value={draft.time} onChange={(e) => set("time", e.target.value)} disabled={!draft.showTime} className="h-11" />
            </Field>
            <Field label="Due date (optional)">
              <Input type="date" value={draft.dueDate} onChange={(e) => set("dueDate", e.target.value)} className="h-11" />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[["Today", 0], ["In 2 days", 2], ["In 7 days", 7]].map(([label, days]) => (
                  <ChipButton key={label} onClick={() => dueIn(days as number)}>{label}</ChipButton>
                ))}
                {draft.dueDate ? <ChipButton onClick={() => set("dueDate", "")}>No due date</ChipButton> : null}
              </div>
            </Field>
          </div>
        </Card>
      </div>

      {/* ── Summary + actions (sticky on desktop) ─────────────────────────── */}
      <div ref={summaryRef} className="scroll-mt-4 space-y-4 lg:sticky lg:top-6">
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="bg-zinc-950 px-5 py-4 text-white">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-gold">Total due</p>
            <p className="mt-1 text-3xl font-black tabular-nums">{formatPrice(totalCents)}</p>
            <p className="mt-1 truncate font-mono text-[11px] text-zinc-400">{draft.number}</p>
          </div>
          <dl className="space-y-2 px-5 py-4 text-sm">
            <Row label={`Subtotal · ${itemCount} item${itemCount === 1 ? "" : "s"}`} value={formatPrice(subtotalCents)} />
            {discountCents > 0 ? <Row label={discountLabel} value={`−${formatPrice(discountCents)}`} accent /> : null}
            <Row label={draft.shippingLabel || "Shipping"} value={shippingCents ? formatPrice(shippingCents) : "FREE"} />
            <div className="flex items-center justify-between border-t pt-2 font-bold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatPrice(totalCents)}</dd>
            </div>
          </dl>
          <div className="space-y-2 border-t px-5 py-4">
            {problems.length ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Almost there — add {problems.join(", ")} to send it.
              </p>
            ) : (
              <p className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                <Check className="size-3.5" /> Ready to send
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={preview} disabled={itemCount === 0} className="h-11 gap-2">
                <Eye className="size-4" /> Preview
              </Button>
              <Button type="button" variant="outline" onClick={download} disabled={itemCount === 0} className="h-11 gap-2">
                <Download className="size-4" /> Download
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void save()}
                disabled={itemCount === 0}
                className="col-span-2 h-11 gap-2"
              >
                <Save className="size-4" /> Save to invoices
              </Button>
              <Button type="button" onClick={() => send("email")} disabled={busy !== null || problems.length > 0} className="h-11 gap-2">
                {busy === "email" ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />} Email
              </Button>
              <Button type="button" onClick={() => send("chat")} disabled={busy !== null || problems.length > 0} className="h-11 gap-2">
                {busy === "chat" ? <Loader2 className="size-4 animate-spin" /> : <MessageCircle className="size-4" />} Chat
              </Button>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Email sends a branded email with the invoice inside and attached. Chat posts it to the
              client&rsquo;s site chat, matched by their email.
            </p>
          </div>
        </div>

        {previewUrl ? (
          <div className="overflow-hidden rounded-2xl border bg-zinc-50 p-2">
            <div className="relative">
              {previewLoading ? (
                <div className="absolute inset-0 grid min-h-40 place-items-center bg-zinc-50/80">
                  <Loader2 className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : null}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Invoice preview"
                onLoad={() => setPreviewLoading(false)}
                onError={() => {
                  setPreviewLoading(false);
                  toast.error("Couldn't render the preview");
                }}
                className="w-full rounded-lg bg-white shadow-sm"
              />
            </div>
            <p className="px-1 pt-2 text-[11px] text-muted-foreground">
              Made changes? Press Preview again to refresh.
            </p>
          </div>
        ) : null}
      </div>

      {/* Phone: the total and the next step always in reach at the bottom. */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t bg-background/95 px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Total due</p>
          <p className="text-lg font-black tabular-nums">{formatPrice(totalCents)}</p>
        </div>
        <Button type="button" onClick={preview} disabled={itemCount === 0} className="h-11 gap-2">
          <Eye className="size-4" /> Review & send
        </Button>
      </div>
    </div>
  );
}

function Card({
  step,
  title,
  hint,
  optional = false,
  done = false,
  action,
  children,
}: {
  step: number;
  title: string;
  hint?: string;
  optional?: boolean;
  done?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${done ? "bg-emerald-500 text-white" : "bg-zinc-900 text-white"}`}
          >
            {done ? <Check className="size-3.5" /> : step}
          </span>
          <div>
            <h2 className="text-sm font-semibold leading-6 tracking-tight">
              {title}
              {optional ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">optional</span> : null}
            </h2>
            {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  className = "",
  children,
}: {
  label: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label className="mb-1 block text-xs font-semibold">{label}</Label>
      {children}
    </div>
  );
}

function Textarea({
  value,
  onChange,
  placeholder,
  rows = 2,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rows={rows}
      placeholder={placeholder}
      className="min-h-11 w-full resize-y rounded-md border border-input bg-transparent px-3 py-2.5 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
    />
  );
}

function ChipButton({ onClick, active = false, children }: { onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${active ? "border-zinc-900 bg-zinc-900 text-white" : "bg-white text-muted-foreground hover:border-zinc-400 hover:text-foreground"}`}
    >
      {children}
    </button>
  );
}

function Chips({
  options,
  active,
  used = [],
  onPick,
}: {
  options: string[];
  active: string | null;
  used?: string[];
  onPick: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options
        .filter((o) => !used.includes(o))
        .map((o) => (
          <ChipButton key={o} active={active === o} onClick={() => onPick(o)}>
            {used.length || active === null ? `+ ${o}` : o}
          </ChipButton>
        ))}
    </div>
  );
}

function Row({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="min-w-0 truncate text-muted-foreground">{label}</dt>
      <dd className={`shrink-0 font-semibold tabular-nums ${accent ? "text-emerald-600" : ""}`}>{value}</dd>
    </div>
  );
}

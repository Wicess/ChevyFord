"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock, Eye, Loader2, Search, Send, SlidersHorizontal, Users, X } from "lucide-react";

export type ComposerPart = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  priceText: string | null;
  categoryName: string | null;
};
export type ComposerSubscriber = { email: string; location: string | null };

const MAX_SHIFT = 150;

/**
 * Email Blast composer (ported from WHAM): form on the left, the real email
 * rendered live on the right. Optional featured part (its photo heads the
 * email, its price and link fill in). Send in daily shifts — the newest
 * subscribers first, the rest on the following days — or to hand-picked
 * addresses. "Send test to me" mails one copy to the signed-in admin.
 */
export function EmailBlastComposer({
  parts,
  subscribers,
  adminEmail,
  brevoReady,
}: {
  parts: ComposerPart[];
  subscribers: ComposerSubscriber[];
  adminEmail: string;
  brevoReady: boolean;
}) {
  const router = useRouter();
  const [partId, setPartId] = useState("");
  const [subject, setSubject] = useState("");
  const [preheader, setPreheader] = useState("");
  const [eyebrow, setEyebrow] = useState("");
  const [heading, setHeading] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("Shop Now");
  const [ctaUrl, setCtaUrl] = useState("");
  const [priceText, setPriceText] = useState("");
  const [compareAtText, setCompareAtText] = useState("");
  const [urgency, setUrgency] = useState("");
  const [showUnsubscribe, setShowUnsubscribe] = useState(true);
  const [mode, setMode] = useState<"shift" | "selected">("shift");
  const [shiftSize, setShiftSize] = useState(100);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [busy, setBusy] = useState<"" | "preview" | "test" | "send">("");

  const part = useMemo(() => parts.find((p) => p.id === partId) ?? null, [parts, partId]);
  const ready = Boolean(subject.trim() && heading.trim() && body.trim());

  const payload = (action: "preview" | "test" | "create") => ({
    action,
    partId: partId || undefined,
    subject,
    preheader,
    eyebrow,
    heading,
    body,
    ctaLabel,
    ctaUrl,
    priceText,
    compareAtText,
    urgency,
    showUnsubscribe,
    shiftSize,
    recipientMode: mode,
    emails: Array.from(selected),
  });

  async function call(action: "preview" | "test" | "create") {
    const res = await fetch("/api/admin/email-blast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload(action)),
    });
    return (await res.json().catch(() => null)) as
      | { ok: boolean; error?: string; html?: string; to?: string; shift?: { sent: number; failed: number; remaining: number; total: number } }
      | null;
  }

  // Live preview: re-render ~1s after typing stops, only while someone is
  // actually editing (no timer runs on an idle page).
  const latest = useRef(0);
  useEffect(() => {
    if (!ready) return;
    const ticket = ++latest.current;
    const t = setTimeout(async () => {
      setBusy((b) => b || "preview");
      const data = await call("preview").catch(() => null);
      if (ticket !== latest.current) return;
      setBusy((b) => (b === "preview" ? "" : b));
      if (data?.ok && data.html) setPreviewHtml(data.html);
    }, 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, partId, subject, preheader, eyebrow, heading, body, ctaLabel, ctaUrl, priceText, compareAtText, urgency, showUnsubscribe]);

  function validate(): string | null {
    if (!subject.trim()) return "Add a subject line.";
    if (!heading.trim()) return "Add a headline.";
    if (!body.trim()) return "Write the email body.";
    return null;
  }

  async function doTest() {
    const err = validate();
    if (err) return toast.error(err);
    setBusy("test");
    const data = await call("test").catch(() => null);
    setBusy("");
    if (!data?.ok) return toast.error(data?.error ?? "Test send failed");
    toast.success(`Test sent to ${data.to ?? adminEmail}`);
  }

  async function doSend() {
    const err = validate();
    if (err) return toast.error(err);
    if (mode === "selected" && selected.size === 0) return toast.error("Choose at least one recipient.");
    const count = mode === "shift" ? Math.min(shiftSize, subscribers.length) : selected.size;
    const who =
      mode === "shift"
        ? `the ${count} newest subscriber${count === 1 ? "" : "s"} now (${subscribers.length} in total; the rest go in the next shifts)`
        : `${count} chosen recipient${count === 1 ? "" : "s"}`;
    if (!confirm(`Send this campaign to ${who}? This can't be undone.`)) return;
    setBusy("send");
    const data = await call("create").catch(() => null);
    setBusy("");
    if (!data?.ok || !data.shift) return toast.error(data?.error ?? "Send failed");
    const s = data.shift;
    if (s.failed > 0) {
      toast.warning(`Sent ${s.sent}, ${s.failed} failed.`, { description: "Failed addresses are retried by the next shift." });
    } else {
      toast.success(`Sent to ${s.sent} subscriber${s.sent === 1 ? "" : "s"}.`, {
        description: mode === "shift" && s.remaining > 0 ? `${s.remaining} left — send the next shift tomorrow.` : undefined,
      });
    }
    setSubject("");
    setPreheader("");
    setHeading("");
    setBody("");
    setUrgency("");
    setSelected(new Set());
    setPreviewHtml(null);
    router.refresh();
  }

  const filteredSubs = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return f ? subscribers.filter((s) => s.email.includes(f) || (s.location ?? "").toLowerCase().includes(f)) : subscribers;
  }, [subscribers, filter]);

  const sendCount = mode === "shift" ? Math.min(shiftSize, subscribers.length) : selected.size;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
      <div className="min-w-0 space-y-5 rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
        <Field label="Featured part (optional)" hint="Its photo heads the email; the price and button link fill in from it.">
          <PartPicker
            parts={parts}
            value={part}
            onPick={(p) => {
              setPartId(p?.id ?? "");
              if (p) {
                if (p.priceText) setPriceText(p.priceText);
                if (!heading.trim()) setHeading(p.name);
              }
            }}
          />
        </Field>

        <Field label="Subject line">
          <Text value={subject} onChange={setSubject} placeholder="C6 hoods are back — limited run" max={200} />
        </Field>
        <Field label="Inbox preview text" hint="The grey snippet next to the subject in the inbox.">
          <Text value={preheader} onChange={setPreheader} placeholder="OEM fit, ready to ship to all 50 states." />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Eyebrow" hint="Small line above the headline.">
            <Text value={eyebrow} onChange={setEyebrow} placeholder="Restock" max={60} />
          </Field>
          <Field label="Button label">
            <Text value={ctaLabel} onChange={setCtaLabel} placeholder="Shop Now" max={40} />
          </Field>
        </div>
        <Field label="Headline">
          <Text value={heading} onChange={setHeading} placeholder="The C6 OEM hood is back in stock." max={200} />
        </Field>
        <Field label="Email body" hint="Leave a blank line between paragraphs.">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={7}
            placeholder={"Write your pitch here…\n\nLeave a blank line to start a new paragraph."}
            className="w-full rounded-md border border-input bg-background px-3 py-2.5 text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand-torch/30 sm:text-sm"
          />
        </Field>

        <div className="rounded-xl border bg-muted/30 p-4">
          <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <SlidersHorizontal className="size-3.5" /> Price, link &amp; urgency (optional)
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Price" hint={part ? "Filled from the part — edit for a promo." : undefined}>
              <Text value={priceText} onChange={setPriceText} placeholder="$650" max={40} />
            </Field>
            <Field label="Compare-at (strikethrough)" hint="Only a price the part really sold at.">
              <Text value={compareAtText} onChange={setCompareAtText} placeholder="$725" max={40} />
            </Field>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Button link" hint={part ? `Blank = /parts/${part.slug}` : "Blank = /parts"}>
              <Text value={ctaUrl} onChange={setCtaUrl} placeholder="/parts/hoods" max={300} />
            </Field>
            <Field label="Urgency bar" hint="Dark strip at the top of the email.">
              <Text value={urgency} onChange={setUrgency} placeholder="Limited run · ships this week" max={120} />
            </Field>
          </div>
        </div>

        <div className="rounded-xl border bg-muted/30 p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">Recipients</p>
          <div className="flex flex-wrap gap-2">
            <ModeChip active={mode === "shift"} onClick={() => setMode("shift")}>
              <CalendarClock className="size-4" /> Daily shifts ({subscribers.length})
            </ModeChip>
            <ModeChip active={mode === "selected"} onClick={() => setMode("selected")}>
              <Users className="size-4" /> Choose recipients
            </ModeChip>
          </div>

          {mode === "shift" ? (
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
              <label className="flex items-center gap-2">
                <span className="text-muted-foreground">Per shift</span>
                <input
                  type="number"
                  min={1}
                  max={MAX_SHIFT}
                  value={shiftSize}
                  onChange={(e) => setShiftSize(Math.max(1, Math.min(MAX_SHIFT, Number(e.target.value) || 100)))}
                  className="h-10 w-24 rounded-md border border-input bg-background px-3 text-base sm:text-sm"
                />
              </label>
              <p className="min-w-0 flex-1 text-xs text-muted-foreground">
                Newest subscribers first. Send the next shift from the campaign card each day until everyone has it.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[12rem] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Filter by email or location…"
                    className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-torch/30 sm:text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSelected((prev) => {
                      const next = new Set(prev);
                      for (const s of filteredSubs.slice(0, MAX_SHIFT)) next.add(s.email);
                      return next;
                    })
                  }
                  className="h-10 rounded-md border bg-background px-3 text-xs font-semibold hover:bg-muted"
                >
                  Select shown
                </button>
                {selected.size > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSelected(new Set())}
                    className="h-10 rounded-md border bg-background px-3 text-xs font-semibold hover:bg-muted"
                  >
                    Clear ({selected.size})
                  </button>
                ) : null}
              </div>
              <div className="max-h-64 overflow-y-auto rounded-lg border bg-background">
                {filteredSubs.length === 0 ? (
                  <p className="p-4 text-center text-sm text-muted-foreground">
                    {subscribers.length === 0 ? "No active subscribers yet." : "No matches."}
                  </p>
                ) : (
                  filteredSubs.map((s) => (
                    <label
                      key={s.email}
                      className="flex cursor-pointer items-center gap-3 border-b px-3 py-2.5 text-sm last:border-b-0 hover:bg-muted/50"
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(s.email)}
                        onChange={() =>
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (next.has(s.email)) next.delete(s.email);
                            else next.add(s.email);
                            return next;
                          })
                        }
                        className="size-4 accent-[hsl(var(--primary))]"
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">{s.email}</span>
                      {s.location ? <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{s.location}</span> : null}
                    </label>
                  ))
                )}
              </div>
              {selected.size > MAX_SHIFT ? (
                <p className="text-xs text-destructive">Up to {MAX_SHIFT} per send — the rest can go in a second campaign.</p>
              ) : null}
            </div>
          )}

          <label className="mt-4 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showUnsubscribe}
              onChange={(e) => setShowUnsubscribe(e.target.checked)}
              className="size-4 accent-[hsl(var(--primary))]"
            />
            Include an unsubscribe link (recommended)
          </label>
        </div>

        <div className="flex flex-col gap-2 border-t pt-5 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={doTest}
            disabled={busy === "test" || busy === "send" || !brevoReady}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border bg-background px-5 text-sm font-bold transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.98] disabled:opacity-50"
          >
            {busy === "test" ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Send test to me
          </button>
          <button
            type="button"
            onClick={doSend}
            disabled={busy === "send" || sendCount === 0 || !brevoReady}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-torch px-6 text-sm font-bold text-white transition-[background-color,transform] duration-150 hover:bg-brand-torch-dark active:scale-[0.98] disabled:opacity-50"
          >
            {busy === "send" ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            {mode === "shift" ? `Start & send first ${sendCount}` : `Send to ${sendCount} recipient${sendCount === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>

      <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Email preview</span>
            {busy === "preview" ? <Loader2 className="size-3.5 animate-spin text-muted-foreground" /> : null}
          </div>
          {previewHtml ? (
            <iframe title="Email preview" srcDoc={previewHtml} className="h-[560px] w-full bg-white lg:h-[680px]" />
          ) : (
            <div className="grid h-64 place-items-center p-8 text-center text-sm text-muted-foreground lg:h-[680px]">
              <div>
                <Eye className="mx-auto mb-3 size-6 text-muted-foreground/50" />
                Add a subject, headline and body — the email appears here as you type.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PartPicker({
  parts,
  value,
  onPick,
}: {
  parts: ComposerPart[];
  value: ComposerPart | null;
  onPick: (p: ComposerPart | null) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const shown = useMemo(() => {
    const f = q.trim().toLowerCase();
    const list = f
      ? parts.filter((p) => p.name.toLowerCase().includes(f) || (p.categoryName ?? "").toLowerCase().includes(f) || p.slug.includes(f))
      : parts;
    return list.slice(0, 8);
  }, [parts, q]);

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-brand-torch/30 bg-brand-torch/5 p-3">
        {value.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value.imageUrl} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="grid size-14 shrink-0 place-items-center rounded-lg bg-muted text-[10px] text-muted-foreground">No photo</div>
        )}
        <div className="min-w-0 flex-1 text-sm">
          <p className="line-clamp-2 font-semibold">{value.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            /parts/{value.slug}
            {value.priceText ? ` · ${value.priceText}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onPick(null)}
          aria-label="Remove part"
          className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search parts by name or category…"
        className="h-11 w-full rounded-md border border-input bg-background pl-9 pr-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-torch/30 sm:text-sm"
      />
      {open && shown.length > 0 ? (
        <div className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-80 overflow-y-auto rounded-lg border bg-popover shadow-xl">
          {shown.map((p) => (
            <button
              key={p.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(p);
                setQ("");
                setOpen(false);
              }}
              className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted"
            >
              <div className="size-9 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-border">
                {p.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.imageUrl} alt="" className="size-full object-cover" loading="lazy" />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p.name}</p>
                {p.categoryName ? <p className="truncate text-[11px] text-muted-foreground">{p.categoryName}</p> : null}
              </div>
              {p.priceText ? <span className="shrink-0 text-xs font-bold tabular-nums">{p.priceText}</span> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function Text({ value, onChange, placeholder, max = 500 }: { value: string; onChange: (v: string) => void; placeholder?: string; max?: number }) {
  return (
    <input
      type="text"
      value={value}
      maxLength={max}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-11 w-full rounded-md border border-input bg-background px-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-torch/30 sm:text-sm"
    />
  );
}

function ModeChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
        active ? "bg-brand-carbon text-white dark:bg-white dark:text-brand-carbon" : "border bg-background hover:bg-muted"
      }`}
    >
      {children}
    </button>
  );
}

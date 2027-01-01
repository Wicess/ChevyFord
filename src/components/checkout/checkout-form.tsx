"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Bitcoin,
  CreditCard,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Truck,
  Tag,
} from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import { RAIL_LOGO } from "@/lib/payment-rails";
import { US_STATES } from "@/lib/us-states";
import {
  readCart,
  subscribeCart,
  updateQty,
  removeFromCart,
  cartSubtotalCents,
  clearCart,
  trackCart,
  type CartItem,
} from "@/lib/cart-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type RailKey = "cash-app" | "apple-pay" | "zelle" | "chime" | "bitcoin" | "stripe-card";
type OfferedRail = { key: RailKey; label: string; isCrypto: boolean };

function estimateShipping(subtotal: number, flatCents: number, freeThresholdCents: number) {
  if (subtotal === 0 || subtotal >= freeThresholdCents) return 0;
  return flatCents;
}

function RailIcon({ rail }: { rail: OfferedRail }) {
  const logo = RAIL_LOGO[rail.key];
  // Brand logo on a white chip so the real mark (and its colours) always reads,
  // in both light and dark mode. Falls back to a generic icon where there's no
  // logo asset (e.g. the card rail).
  if (logo) {
    return (
      <span className="flex h-9 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-black/10">
        <Image
          src={logo}
          alt={rail.label}
          width={48}
          height={28}
          className="h-5 w-auto object-contain"
        />
      </span>
    );
  }
  return (
    <span className="flex h-9 w-14 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground ring-1 ring-border">
      {rail.key === "stripe-card" ? (
        <CreditCard className="h-5 w-5" />
      ) : rail.isCrypto ? (
        <Bitcoin className="h-5 w-5" />
      ) : (
        <ShieldCheck className="h-5 w-5" />
      )}
    </span>
  );
}

export function CheckoutForm({
  shippingCents = 3000,
  freeThresholdCents = Number.MAX_SAFE_INTEGER,
}: {
  shippingCents?: number;
  freeThresholdCents?: number;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<CartItem[] | null>(null);
  const [state, setState] = React.useState("");
  const [rails, setRails] = React.useState<OfferedRail[]>([]);
  const [rail, setRail] = React.useState<RailKey | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [couponInput, setCouponInput] = React.useState("");
  const [coupon, setCoupon] = React.useState<{ code: string; discountCents: number } | null>(null);
  const [couponMsg, setCouponMsg] = React.useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = React.useState(false);

  React.useEffect(() => {
    const initial = readCart();
    setItems(initial);
    if (initial.length > 0) trackCart("CHECKOUT_STARTED", {}, initial);
    return subscribeCart(() => setItems(readCart()));
  }, []);

  const subtotal = items ? cartSubtotalCents(items) : 0;

  // Re-check an applied coupon whenever the cart changes, so the discount shown
  // tracks the live cart (the server is authoritative again at submit). Declared
  // before any early return so hook order stays stable.
  const applyCoupon = React.useCallback(async (code: string, current: CartItem[]) => {
    const trimmed = code.trim();
    if (!trimmed) {
      setCoupon(null);
      setCouponMsg(null);
      return;
    }
    setCheckingCoupon(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed, items: current.map((i) => ({ slug: i.slug, qty: i.qty })) }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setCoupon({ code: data.code, discountCents: data.discountCents });
        setCouponMsg(null);
      } else {
        setCoupon(null);
        setCouponMsg(data.reason ?? "That code isn’t valid.");
      }
    } catch {
      setCoupon(null);
      setCouponMsg("Couldn’t check that code. Try again.");
    } finally {
      setCheckingCoupon(false);
    }
  }, []);

  React.useEffect(() => {
    if (coupon && items && items.length > 0) applyCoupon(coupon.code, items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  // Fetch the payment methods offered for this subtotal (admin-configured rails + Stripe),
  // re-fetching when the subtotal changes. Debounced so qty taps don't spam the endpoint.
  React.useEffect(() => {
    if (!items || items.length === 0) {
      setRails([]);
      return;
    }
    const t = setTimeout(() => {
      fetch(`/api/checkout/rails?subtotal=${subtotal}`)
        .then((r) => (r.ok ? r.json() : { rails: [] }))
        .then((d: { rails: OfferedRail[] }) => {
          setRails(d.rails ?? []);
          // Keep the current choice if still offered; otherwise clear it.
          setRail((prev) => (prev && d.rails?.some((r) => r.key === prev) ? prev : null));
        })
        .catch(() => setRails([]));
    }, 250);
    return () => clearTimeout(t);
  }, [subtotal, items]);

  if (items === null) {
    return <div className="container py-16 text-center text-muted-foreground">Loading…</div>;
  }
  if (items.length === 0) {
    return (
      <div className="container py-24 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-secondary">
          <ShoppingCart className="h-7 w-7 text-muted-foreground" />
        </div>
        <h1 className="font-display text-2xl font-bold uppercase">Your cart is empty</h1>
        <p className="mt-2 text-sm text-muted-foreground">Find parts that fit your exact vehicle.</p>
        <Button asChild className="mt-5">
          <Link href="/parts">Browse parts</Link>
        </Button>
      </div>
    );
  }

  const shipping = estimateShipping(subtotal, shippingCents, freeThresholdCents);
  const discount = coupon ? Math.min(coupon.discountCents, subtotal) : 0;
  const total = Math.max(0, subtotal + shipping - discount);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const list = items ?? [];

    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") || "").trim();
    const phone = String(fd.get("phone") || "").trim();
    const fullName = String(fd.get("fullName") || "").trim();
    const line1 = String(fd.get("line1") || "").trim();
    const city = String(fd.get("city") || "").trim();
    const postalCode = String(fd.get("postalCode") || "").trim();

    // ── Field-level validation — every required field reports inline. ──────────
    const errs: Record<string, string> = {};
    if (!email) errs.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = "Enter a valid email address.";
    if (!phone) errs.phone = "Phone number is required.";
    else if (phone.replace(/[^0-9]/g, "").length < 7) errs.phone = "Enter a valid phone number.";
    if (!fullName) errs.fullName = "Full name is required.";
    if (!line1) errs.line1 = "Street address is required.";
    if (!city) errs.city = "City is required.";
    if (!state) errs.state = "Select your state.";
    if (!postalCode) errs.postalCode = "ZIP code is required.";
    else if (!/^\d{5}(-\d{4})?$/.test(postalCode)) errs.postalCode = "Enter a valid US ZIP code.";

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setError("Please fix the highlighted fields.");
      // Focus the first field with an error so keyboard/screen-reader users land on it.
      const first = ["email", "phone", "fullName", "line1", "city", "state", "postalCode"].find(
        (f) => errs[f],
      );
      if (first) document.getElementById(first)?.focus();
      return;
    }
    if (rails.length > 0 && !rail) {
      setError("Please choose a payment method.");
      return;
    }

    const payload = {
      email,
      phone,
      shipping: {
        fullName,
        line1,
        line2: String(fd.get("line2") || "").trim() || undefined,
        city,
        state,
        postalCode,
      },
      items: list.map((i) => ({ slug: i.slug, qty: i.qty })),
      couponCode: coupon?.code,
      railKey: rail ?? undefined,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }

      const number: string = data.number;
      // The order just created a chat thread (the invoice image is posted into
      // it). Mark this visitor "engaged" so the widget's unread probe runs on
      // future visits even if they never open the panel manually.
      try {
        localStorage.setItem("amp-chat-engaged", "1");
      } catch {
        /* storage unavailable */
      }
      // Pre-select the chosen rail so the buyer lands on the order page ready to pay
      // (Stripe → hosted checkout; a manual rail → its send-to instructions). If this
      // step fails the order still exists, so we route to it and they pick there.
      // Bitcoin is handled by checkout itself (details attached to the order and
      // sent to chat + email) — only fall back to select-rail if it didn't.
      if (rail && !(rail === "bitcoin" && data.bitcoinSent)) {
        try {
          const sel = await fetch(`/api/orders/${number}/select-rail`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ railKey: rail }),
          });
          const selData = await sel.json().catch(() => ({}));
          if (sel.ok && selData.redirectUrl) {
            clearCart();
            window.location.href = selData.redirectUrl as string;
            return;
          }
        } catch {
          /* fall through to the order page */
        }
      }
      clearCart();
      // ?openchat=1 pops the chat panel open on the order page so the buyer sees
      // their invoice image (posted into the thread at checkout) right away.
      router.push(`/orders/${number}?openchat=1`);
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="container py-8 md:py-10">
      <Link
        href="/parts"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Continue shopping
      </Link>
      <h1 className="mb-6 font-display text-display-md font-bold uppercase">Checkout</h1>

      <form onSubmit={onSubmit} className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-8">
          {/* Order items (editable) */}
          <section>
            <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.12em]">
              Your order ({items.reduce((s, i) => s + i.qty, 0)})
            </h2>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {items.map((it) => (
                <li key={it.slug} className="flex gap-3 p-3 sm:gap-4 sm:p-4">
                  <Link
                    href={`/parts/${it.slug}`}
                    className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-secondary ring-1 ring-border"
                  >
                    {it.image ? (
                      <Image src={it.image} alt={it.name} fill sizes="80px" className="object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center text-muted-foreground">
                        <ShoppingCart className="h-5 w-5" />
                      </span>
                    )}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link
                      href={`/parts/${it.slug}`}
                      className="line-clamp-2 text-sm font-medium leading-snug hover:text-primary"
                    >
                      {it.name}
                    </Link>
                    <span className="mt-0.5 font-display text-base font-bold tabular-nums">
                      {formatPrice(it.priceCents)}
                    </span>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center rounded-lg ring-1 ring-inset ring-border">
                          <button
                            type="button"
                            onClick={() => updateQty(it.slug, Math.max(1, it.qty - 1))}
                            disabled={it.qty <= 1}
                            aria-label="Decrease quantity"
                            className="flex h-8 w-8 items-center justify-center rounded-l-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-semibold tabular-nums">{it.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(it.slug, it.qty + 1)}
                            disabled={it.qty >= (it.maxStock || Infinity)}
                            aria-label="Increase quantity"
                            className="flex h-8 w-8 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {it.maxStock > 0 && it.qty >= it.maxStock && (
                          <span className="text-[11px] font-medium text-muted-foreground">
                            {it.maxStock === 1 ? "Only 1 available" : `Max ${it.maxStock}`}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(it.slug)}
                        aria-label={`Remove ${it.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Contact */}
          <section>
            <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.12em]">
              Contact
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Email"
                name="email"
                type="email"
                required
                autoComplete="email"
                error={fieldErrors.email}
              />
              <Field
                label="Phone"
                name="phone"
                type="tel"
                required
                inputMode="tel"
                autoComplete="tel"
                error={fieldErrors.phone}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              We use your phone and email to send payment details and arrange delivery.
            </p>
          </section>

          {/* Shipping */}
          <section>
            <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.12em]">
              Shipping address
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field className="sm:col-span-2" label="Full name" name="fullName" required autoComplete="name" error={fieldErrors.fullName} />
              <Field className="sm:col-span-2" label="Address" name="line1" required autoComplete="address-line1" error={fieldErrors.line1} />
              <Field className="sm:col-span-2" label="Apt, suite (optional)" name="line2" autoComplete="address-line2" />
              <Field label="City" name="city" required autoComplete="address-level2" error={fieldErrors.city} />
              <div className="space-y-1.5">
                <Label htmlFor="state">State</Label>
                <Select
                  value={state}
                  onValueChange={(v) => {
                    setState(v);
                    setFieldErrors((prev) => ({ ...prev, state: "" }));
                  }}
                >
                  <SelectTrigger
                    id="state"
                    aria-label="State"
                    aria-invalid={fieldErrors.state ? true : undefined}
                    className={cn(fieldErrors.state && "border-destructive focus:ring-destructive")}
                  >
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {US_STATES.map((s) => (
                      <SelectItem key={s.code} value={s.code}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldErrors.state && <p className="text-xs text-destructive">{fieldErrors.state}</p>}
              </div>
              <Field label="ZIP code" name="postalCode" required inputMode="numeric" autoComplete="postal-code" error={fieldErrors.postalCode} />
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              Flat-rate shipping to all 50 US states. International orders — contact us and we&apos;ll arrange it.
            </p>
          </section>

          {/* Payment method (inline picker, WHAM-style) */}
          <section>
            <h2 className="mb-1 font-display text-sm font-semibold uppercase tracking-[0.12em]">
              Payment method
            </h2>
            {rails.length === 0 ? (
              <p className="mt-2 rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                Place your order and we&apos;ll send your payment details in chat, by email and to
                your phone — then you pay and we ship.
              </p>
            ) : (
              <>
                <p className="mb-3 text-sm text-muted-foreground">
                  Pick a method now; we&apos;ll show exactly where to send it after you place the order.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {rails.map((r) => {
                    const active = rail === r.key;
                    return (
                      <button
                        key={r.key}
                        type="button"
                        onClick={() => setRail(r.key)}
                        aria-pressed={active}
                        className={cn(
                          "flex items-center gap-3 rounded-md border bg-background p-3 text-left transition",
                          active
                            ? "border-primary ring-1 ring-primary"
                            : "border-border hover:border-primary/60 hover:bg-accent",
                        )}
                      >
                        <span className={cn(active ? "text-primary" : "text-muted-foreground")}>
                          <RailIcon rail={r} />
                        </span>
                        <span className="font-medium">{r.label}</span>
                        {r.isCrypto && (
                          <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                            Crypto
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-lg border border-border bg-card p-5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
              Order summary
            </h2>
            <ul className="mt-4 space-y-3">
              {items.map((i) => (
                <li key={i.slug} className="flex justify-between gap-3 text-sm">
                  <span className="line-clamp-2 text-muted-foreground">
                    {i.name} <span className="font-mono">×{i.qty}</span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">
                    {formatPrice(i.priceCents * i.qty)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatPrice(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Truck className="h-3.5 w-3.5" /> Shipping (flat rate)
                </dt>
                <dd className="tabular-nums">{shipping === 0 ? "—" : formatPrice(shipping)}</dd>
              </div>
              {discount > 0 ? (
                <div className="flex justify-between text-emerald-600">
                  <dt className="flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5" /> Discount{coupon ? ` (${coupon.code})` : ""}
                  </dt>
                  <dd className="tabular-nums">−{formatPrice(discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-border pt-2 font-display text-base font-bold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPrice(total)}</dd>
              </div>
            </dl>

            {/* Coupon */}
            <div className="mt-4 border-t border-border pt-4">
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code"
                  aria-label="Promo code"
                  className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm uppercase"
                />
                {coupon ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setCoupon(null);
                      setCouponInput("");
                      setCouponMsg(null);
                    }}
                  >
                    Remove
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={checkingCoupon || !couponInput.trim() || !items || items.length === 0}
                    onClick={() => applyCoupon(couponInput, items ?? [])}
                  >
                    {checkingCoupon ? "Checking…" : "Apply"}
                  </Button>
                )}
              </div>
              {coupon ? (
                <p className="mt-1.5 text-xs text-emerald-600">Code {coupon.code} applied.</p>
              ) : couponMsg ? (
                <p className="mt-1.5 text-xs text-destructive">{couponMsg}</p>
              ) : null}
            </div>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              {formatPrice(shippingCents)} flat-rate US shipping · taxes reconciled at fulfillment
            </p>

            {error && (
              <p className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" className="mt-5 w-full" disabled={submitting}>
              <Lock className="h-4 w-4" />
              {submitting ? "Placing order…" : "Place order"}
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Nothing is charged now — we send payment details in chat, by email and to your phone.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}

function Field({
  label,
  name,
  className,
  error,
  ...rest
}: {
  label: string;
  name: string;
  className?: string;
  error?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        className={cn(error && "border-destructive focus-visible:ring-destructive")}
        {...rest}
      />
      {error && (
        <p id={`${name}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

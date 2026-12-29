"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, ShieldCheck } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { SHIPPING_RATES } from "@/lib/constants";
import { US_STATES } from "@/lib/us-states";
import { readCart, subscribeCart, cartSubtotalCents, clearCart, type CartItem } from "@/lib/cart-store";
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

function estimateShipping(subtotal: number) {
  if (subtotal === 0 || subtotal >= SHIPPING_RATES.free_threshold_cents) return 0;
  return SHIPPING_RATES.standard_cents;
}

export function CheckoutForm() {
  const router = useRouter();
  const [items, setItems] = React.useState<CartItem[] | null>(null);
  const [state, setState] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setItems(readCart());
    return subscribeCart(() => setItems(readCart()));
  }, []);

  if (items === null) {
    return <div className="container py-16 text-center text-muted-foreground">Loading…</div>;
  }
  if (items.length === 0) {
    return (
      <div className="container py-24 text-center">
        <h1 className="font-display text-2xl font-bold uppercase">Your cart is empty</h1>
        <Button asChild className="mt-5"><Link href="/parts">Browse parts</Link></Button>
      </div>
    );
  }

  const subtotal = cartSubtotalCents(items);
  const shipping = estimateShipping(subtotal);
  const total = subtotal + shipping;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      email: String(fd.get("email") || ""),
      phone: String(fd.get("phone") || "") || undefined,
      shipping: {
        fullName: String(fd.get("fullName") || ""),
        line1: String(fd.get("line1") || ""),
        line2: String(fd.get("line2") || "") || undefined,
        city: String(fd.get("city") || ""),
        state,
        postalCode: String(fd.get("postalCode") || ""),
      },
      items: (items ?? []).map((i) => ({ slug: i.slug, qty: i.qty })),
    };
    if (!state) {
      setError("Please select your state.");
      return;
    }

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
      clearCart();
      router.push(`/orders/${data.number}`);
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="container py-8 md:py-10">
      <h1 className="mb-6 font-display text-display-md font-bold uppercase">Checkout</h1>

      <form onSubmit={onSubmit} className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-8">
          {/* Contact */}
          <section>
            <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.12em]">
              Contact
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Email" name="email" type="email" required autoComplete="email" />
              <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" />
            </div>
          </section>

          {/* Shipping */}
          <section>
            <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.12em]">
              Shipping address
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field className="sm:col-span-2" label="Full name" name="fullName" required autoComplete="name" />
              <Field className="sm:col-span-2" label="Address" name="line1" required autoComplete="address-line1" />
              <Field className="sm:col-span-2" label="Apt, suite (optional)" name="line2" autoComplete="address-line2" />
              <Field label="City" name="city" required autoComplete="address-level2" />
              <div className="space-y-1.5">
                <Label htmlFor="state">State</Label>
                <Select value={state} onValueChange={setState}>
                  <SelectTrigger id="state" aria-label="State">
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
              </div>
              <Field label="ZIP code" name="postalCode" required inputMode="numeric" autoComplete="postal-code" />
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              We ship to all 50 US states.
            </p>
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
                  <span className="shrink-0 font-medium">{formatPrice(i.priceCents * i.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd>{formatPrice(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Shipping (flat rate)</dt>
                <dd>{shipping === 0 ? "—" : formatPrice(shipping)}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2 font-display text-base font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(total)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              $30 flat-rate shipping · taxes reconciled at fulfillment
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
              You&apos;ll receive payment instructions after placing your order.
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
  ...rest
}: {
  label: string;
  name: string;
  className?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} {...rest} />
    </div>
  );
}

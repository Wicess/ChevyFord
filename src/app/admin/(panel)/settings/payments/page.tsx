import { requirePath } from "@/lib/admin-guard";
import { getManualRails, stripeEnabled } from "@/lib/payment-methods";
import { railLabel, isCryptoRail } from "@/lib/payment-rails";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { savePaymentsAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function PaymentsSettingsPage() {
  await requirePath("/admin/settings/payments");
  const rails = await getManualRails();
  const stripe = stripeEnabled();

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Payment methods"
        subtitle="Manual rails are the default. A rail is offered to buyers only when it's enabled and has a destination."
      />

      <div className="mb-6 rounded-lg border bg-card p-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="font-medium">Stripe card payments (secondary)</span>
          <span
            className={
              stripe
                ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                : "rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
            }
          >
            {stripe ? "Enabled" : "Off"}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Controlled by <code>NEXT_PUBLIC_ENABLE_STRIPE</code> + a live{" "}
          <code>STRIPE_SECRET_KEY</code> in the environment. Manual rails work regardless.
        </p>
      </div>

      <form action={savePaymentsAction} className="space-y-5">
        {rails.map((r) => (
          <fieldset key={r.key} className="rounded-lg border bg-card p-4">
            <legend className="flex items-center gap-2 px-1">
              <span className="font-display text-base uppercase tracking-wide">
                {railLabel(r.key)}
              </span>
            </legend>

            <label className="mb-3 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name={`${r.key}.enabled`}
                defaultChecked={r.enabled}
                className="h-4 w-4 rounded border-input accent-[hsl(var(--accent))]"
              />
              Offer this method at checkout
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`${r.key}.destination`}>
                  {isCryptoRail(r.key) ? "Wallet address" : "Handle / $cashtag / email"}
                </Label>
                <Input
                  id={`${r.key}.destination`}
                  name={`${r.key}.destination`}
                  defaultValue={r.destination}
                  placeholder={isCryptoRail(r.key) ? "bc1q…" : "$amp or you@email"}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${r.key}.accountName`}>Account name (shown to buyer)</Label>
                <Input
                  id={`${r.key}.accountName`}
                  name={`${r.key}.accountName`}
                  defaultValue={r.accountName}
                  placeholder="e.g. AMP Direct"
                />
              </div>
              {isCryptoRail(r.key) ? (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor={`${r.key}.network`}>Network label</Label>
                  <Input
                    id={`${r.key}.network`}
                    name={`${r.key}.network`}
                    defaultValue={r.network ?? ""}
                    placeholder="Bitcoin (BTC) — on-chain"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor={`${r.key}.minDollars`}>Minimum order ($)</Label>
                  <Input
                    id={`${r.key}.minDollars`}
                    name={`${r.key}.minDollars`}
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={r.minSubtotalCents > 0 ? r.minSubtotalCents / 100 : ""}
                    placeholder="0"
                  />
                </div>
              )}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor={`${r.key}.instructions`}>
                  Instructions (use {"{{amount}}"}, {"{{destination}}"}, {"{{orderNumber}}"})
                </Label>
                <textarea
                  id={`${r.key}.instructions`}
                  name={`${r.key}.instructions`}
                  defaultValue={r.instructions}
                  rows={3}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>
          </fieldset>
        ))}

        <div className="flex justify-end">
          <Button type="submit">Save payment methods</Button>
        </div>
      </form>
    </div>
  );
}

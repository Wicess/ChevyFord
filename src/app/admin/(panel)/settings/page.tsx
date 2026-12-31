import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { getShippingRates } from "@/lib/store-settings";
import { getPwaReward } from "@/lib/pwa-reward.server";
import { PWA_APP_DISCOUNT_CODE } from "@/lib/pwa-reward";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveShippingAction, savePwaRewardAction } from "./actions";

export const dynamic = "force-dynamic";

function Dollars({
  id,
  name,
  label,
  cents,
  hint,
}: {
  id: string;
  name: string;
  label: string;
  cents: number;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
          $
        </span>
        <Input id={id} name={name} type="number" min="0" step="1" defaultValue={cents / 100} className="pl-6" />
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default async function SettingsPage() {
  await requirePath("/admin/settings");
  const rates = await getShippingRates();
  const reward = await getPwaReward();

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" subtitle="Store-level configuration." />

      <form action={saveShippingAction} className="space-y-4 rounded-lg border bg-card p-4">
        <h2 className="font-display text-base uppercase tracking-wide">Shipping rates</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Dollars
            id="free_threshold"
            name="free_threshold"
            label="Free shipping over"
            cents={rates.free_threshold_cents}
            hint="Orders at or above this ship free."
          />
          <Dollars id="standard" name="standard" label="Standard shipping" cents={rates.standard_cents} />
          <Dollars id="expedited" name="expedited" label="Expedited shipping" cents={rates.expedited_cents} />
          <Dollars
            id="freight"
            name="freight"
            label="Oversized / freight"
            cents={rates.freight_cents}
            hint="Applied when any item is flagged oversized."
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit">Save shipping</Button>
        </div>
      </form>

      <form
        action={savePwaRewardAction}
        className="mt-6 space-y-4 rounded-lg border bg-card p-4"
      >
        <div>
          <h2 className="font-display text-base uppercase tracking-wide">App install reward</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The discount customers unlock by installing the app. Stays in sync with the{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">{PWA_APP_DISCOUNT_CODE}</code>{" "}
            coupon, so turning it off stops the code redeeming at checkout.
          </p>
        </div>

        <label className="flex items-center justify-between gap-4 rounded-md border bg-background px-3 py-2.5">
          <span className="text-sm font-medium">
            Offer the install discount
            <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
              Shows the reward in install prompts and activates the coupon.
            </span>
          </span>
          <input
            type="checkbox"
            name="pwa_reward_enabled"
            defaultChecked={reward.enabled}
            className="size-5 shrink-0 accent-primary"
          />
        </label>

        <div className="space-y-1.5">
          <Label htmlFor="pwa_reward_pct">Discount percent</Label>
          <div className="relative max-w-[8rem]">
            <Input
              id="pwa_reward_pct"
              name="pwa_reward_pct"
              type="number"
              min="1"
              max="90"
              step="1"
              defaultValue={reward.pct}
              className="pr-7"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              %
            </span>
          </div>
          <p className="text-xs text-muted-foreground">Percentage off every order (1–90).</p>
        </div>

        <div className="flex justify-end">
          <Button type="submit">Save reward</Button>
        </div>
      </form>

      <div className="mt-6 rounded-lg border bg-card p-4 text-sm">
        <h2 className="mb-1 font-display text-base uppercase tracking-wide">Payment methods</h2>
        <p className="text-muted-foreground">
          Manual rails, instructions and minimums are managed on their own page.
        </p>
        <Link
          href="/admin/settings/payments"
          className="mt-2 inline-block text-sm font-medium text-primary hover:underline"
        >
          Open payment settings →
        </Link>
      </div>
    </div>
  );
}

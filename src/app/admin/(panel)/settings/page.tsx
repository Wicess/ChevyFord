import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { getShippingRates } from "@/lib/store-settings";
import { getPwaReward } from "@/lib/pwa-reward.server";
import { PWA_APP_DISCOUNT_CODE } from "@/lib/pwa-reward";
import { getSocialLinks } from "@/lib/social-links.server";
import { SOCIAL_KEYS, SOCIAL_META } from "@/lib/social-links";
import { SocialIcon } from "@/components/layout/social-icons";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveShippingAction, savePwaRewardAction, saveSocialLinksAction } from "./actions";
import { ChangePasswordForm } from "./change-password-form";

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
  const social = await getSocialLinks();

  return (
    <div className="max-w-3xl p-4 sm:p-6 lg:p-8">
      <PageHeader title="Settings" subtitle="Store-level configuration." />

      <form action={saveShippingAction} className="space-y-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Shipping rate</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            One flat rate charged on every US order. Change it here and it updates the checkout
            estimate and the amount charged. International orders are quoted by hand.
          </p>
        </div>
        <div className="max-w-xs">
          <Dollars
            id="standard"
            name="standard"
            label="Flat shipping rate"
            cents={rates.standard_cents}
            hint="Applied to every order, all 50 states."
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit">Save shipping</Button>
        </div>
      </form>

      <form
        action={savePwaRewardAction}
        className="mt-6 space-y-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-6"
      >
        <div>
          <h2 className="text-base font-semibold tracking-tight">App install reward</h2>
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

      <form
        action={saveSocialLinksAction}
        className="mt-6 space-y-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-6"
      >
        <div>
          <h2 className="text-base font-semibold tracking-tight">Social &amp; contact links</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Add a link to show that icon in the footer. Leave a field blank to hide it — icons only
            appear once you set them.
          </p>
        </div>

        <div className="space-y-3">
          {SOCIAL_KEYS.map((key) => {
            const meta = SOCIAL_META[key];
            return (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`social_${key}`} className="flex items-center gap-2">
                  <SocialIcon platform={key} className="size-4 text-muted-foreground" />
                  {meta.label}
                </Label>
                <Input
                  id={`social_${key}`}
                  name={`social_${key}`}
                  type={meta.kind === "tel" ? "tel" : "url"}
                  inputMode={meta.kind === "tel" ? "tel" : "url"}
                  defaultValue={social[key] ?? ""}
                  placeholder={meta.placeholder}
                  autoComplete="off"
                />
              </div>
            );
          })}
        </div>

        <div className="flex justify-end">
          <Button type="submit">Save links</Button>
        </div>
      </form>

      <ChangePasswordForm />

      <div className="mt-6 rounded-2xl border bg-card p-4 shadow-sm sm:p-6 text-sm">
        <h2 className="mb-1 text-base font-semibold tracking-tight">Payment methods</h2>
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

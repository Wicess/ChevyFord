import { db } from "@/lib/db";

/**
 * Upsert a customer/contact from a single order, deduped by email. One row per
 * person no matter how many times they order: repeat orders accumulate the
 * counts/totals and refresh the "ordered from" location, without ever creating
 * a duplicate. Name/phone are only filled when missing so an admin edit (or the
 * first-known value) isn't clobbered by a later order.
 *
 * Safe to call fire-and-forget from checkout — wrap the call site in try/catch
 * so a CRM hiccup can never fail an order.
 */
export async function upsertCustomerFromOrder(input: {
  email: string;
  name?: string | null;
  phone?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  totalCents: number;
  orderAt?: Date;
}): Promise<void> {
  const email = input.email.trim().toLowerCase();
  if (!email) return;
  const at = input.orderAt ?? new Date();
  const clean = (v?: string | null) => {
    const t = (v ?? "").trim();
    return t.length ? t : null;
  };
  const name = clean(input.name);
  const phone = clean(input.phone);
  const city = clean(input.city);
  const region = clean(input.region);
  const country = clean(input.country);

  const existing = await db.customer.findUnique({ where: { email } });

  if (!existing) {
    await db.customer.create({
      data: {
        email,
        name,
        phone,
        city,
        region,
        country,
        orderCount: 1,
        totalSpentCents: Math.max(0, Math.round(input.totalCents)),
        firstOrderAt: at,
        lastOrderAt: at,
        source: "order",
      },
    });
    return;
  }

  await db.customer.update({
    where: { email },
    data: {
      // Fill name/phone only when we don't already have one (respect edits).
      name: existing.name ?? name,
      phone: existing.phone ?? phone,
      // Location reflects where they order from → refresh to the latest order.
      city: city ?? existing.city,
      region: region ?? existing.region,
      country: country ?? existing.country,
      orderCount: { increment: 1 },
      totalSpentCents: { increment: Math.max(0, Math.round(input.totalCents)) },
      lastOrderAt: at,
      firstOrderAt: existing.firstOrderAt ?? at,
    },
  });
}

/**
 * Upsert a customer/contact from a contact-form submission, deduped by email.
 *
 * Someone who writes in is a lead worth keeping — usually with a phone number,
 * which orders often don't carry — so they belong in the same CRM list as
 * buyers rather than only in the contact log. Deliberately does NOT touch the
 * order counters: this person may never have bought anything, and inflating
 * orderCount/totalSpent would corrupt the buyer stats.
 *
 * `source` is only set on create, so a contact form filled in by an existing
 * buyer never downgrades their "order" source.
 *
 * Safe to call fire-and-forget — wrap the call site so a CRM hiccup can't fail
 * the contact form.
 */
export async function upsertCustomerFromContact(input: {
  email: string;
  name?: string | null;
  phone?: string | null;
}): Promise<void> {
  const email = input.email.trim().toLowerCase();
  if (!email) return;
  const clean = (v?: string | null) => {
    const t = (v ?? "").trim();
    return t.length ? t : null;
  };
  const name = clean(input.name);
  const phone = clean(input.phone);

  const existing = await db.customer.findUnique({ where: { email } });

  if (!existing) {
    await db.customer.create({
      data: { email, name, phone, source: "contact" },
    });
    return;
  }

  // Only fill gaps — never clobber a name/phone an admin curated, and never
  // touch order history.
  const data: { name?: string; phone?: string } = {};
  if (!existing.name && name) data.name = name;
  if (!existing.phone && phone) data.phone = phone;
  if (Object.keys(data).length === 0) return;
  await db.customer.update({ where: { email }, data });
}

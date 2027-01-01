import { Receipt } from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { getManualRails } from "@/lib/payment-methods";
import { railLabel, isCryptoRail } from "@/lib/payment-rails";
import { countryName } from "@/lib/country-names";
import {
  ManualInvoiceBuilder,
  type InvoiceClientOption,
  type InvoicePaymentOption,
  type InvoiceProductOption,
} from "@/components/admin/manual-invoice-builder";
import { SavedInvoices } from "@/components/admin/saved-invoices";
import type { InvoiceData } from "@/lib/invoice-doc";

export const dynamic = "force-dynamic";

/**
 * Standalone invoices — for a client who isn't going through checkout (a shop
 * quote, a deal agreed in chat or on the phone). Nothing here creates or
 * changes an order: the invoice is a document, built and sent.
 */
export default async function InvoicesPage() {
  await requirePath("/admin/invoices");
  const [parts, rails, orders, saved] = await Promise.all([
    db.part
      .findMany({ where: { active: true }, select: { name: true, priceCents: true }, orderBy: { name: "asc" } })
      .catch(() => []),
    getManualRails().catch(() => []),
    // Past clients, for one-tap auto-fill: the newest order per email carries
    // the most recent name, phone and address they gave us.
    db.order
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 600,
        select: {
          email: true,
          phone: true,
          shipFullName: true,
          shipLine1: true,
          shipLine2: true,
          shipCity: true,
          shipState: true,
          shipPostal: true,
          shipCountry: true,
        },
      })
      .catch(() => []),
    db.savedInvoice
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, number: true, clientName: true, clientEmail: true, totalCents: true, createdAt: true, data: true },
      })
      .catch(() => []),
  ]);

  const clients: InvoiceClientOption[] = [];
  const seen = new Set<string>();
  for (const o of orders) {
    const email = o.email?.trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    clients.push({
      name: o.shipFullName?.trim() ?? "",
      email,
      phone: o.phone?.trim() ?? "",
      address: [o.shipLine1, o.shipLine2, o.shipCity, [o.shipState, o.shipPostal].filter(Boolean).join(" ")]
        .map((x) => x?.trim())
        .filter(Boolean)
        .join(", "),
      country: o.shipCountry ? countryName(o.shipCountry) : "",
    });
    if (clients.length >= 400) break;
  }

  const productOptions: InvoiceProductOption[] = parts.map((p) => ({
    title: p.name.replace(/\s+/g, " ").trim(),
    wholesale: false,
    priceCents: p.priceCents,
  }));
  const paymentOptions: InvoicePaymentOption[] = rails
    .filter((r) => r.enabled)
    .map((r) => ({
      key: r.key,
      label: railLabel(r.key),
      // Only crypto details are stable enough to print on an invoice — account
      // rails (Cash App, Zelle…) get rotated, so those stay in the chat.
      details: isCryptoRail(r.key) && r.destination ? `${r.network ? `${r.network}: ` : ""}${r.destination}` : "",
    }));

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Receipt className="size-6 text-brand-torch" /> Invoices
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Create an invoice for any client — shop quotes, deals agreed in chat or on the phone. Totals
          calculate automatically. Preview it, then download it, email it, or send it to the client&rsquo;s
          chat. Saved invoices are listed below to download again. This doesn&rsquo;t create an order.
        </p>
      </div>
      <ManualInvoiceBuilder products={productOptions} payments={paymentOptions} clients={clients} />
      <SavedInvoices
        rows={saved.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
          data: r.data as unknown as InvoiceData,
        }))}
      />
    </div>
  );
}

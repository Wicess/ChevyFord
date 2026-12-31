import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, Mail, Receipt } from "lucide-react";
import { InvoiceBuilder } from "@/components/admin/invoice-builder";
import { deleteInvoiceAction, emailInvoiceAction } from "./actions";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, { label: string; variant: "success" | "outline" | "muted" }> = {
  PAID: { label: "Paid", variant: "success" },
  PROOF_SUBMITTED: { label: "Under review", variant: "outline" },
  DETAILS_SENT: { label: "Awaiting payment", variant: "muted" },
};

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; emailed?: string; error?: string }>;
}) {
  await requirePath("/admin/invoices");
  const { saved, emailed, error } = await searchParams;
  const invoices = await db.savedInvoice.findMany({ orderBy: { createdAt: "desc" }, take: 100 });

  return (
    <div>
      <PageHeader title="Invoices" subtitle="Build a standalone invoice, download the PNG, or email it to a client." />

      {saved ? <p className="mb-4 rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600">Saved invoice {saved}.</p> : null}
      {emailed ? <p className="mb-4 rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600">Emailed invoice {emailed}.</p> : null}
      {error ? <p className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}

      <details className="mb-6 rounded-lg border bg-card" open={invoices.length === 0}>
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">+ New invoice</summary>
        <div className="border-t p-4">
          <InvoiceBuilder />
        </div>
      </details>

      {invoices.length === 0 ? (
        <div className="grid place-items-center rounded-lg border bg-card py-16 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <Receipt className="h-5 w-5" />
          </div>
          <p className="mt-4 font-medium">No invoices yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Build one above — it renders the same branded PNG as order invoices.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Invoice</th>
                <th className="px-4 py-2.5 font-medium">Client</th>
                <th className="px-4 py-2.5 font-medium">Total</th>
                <th className="px-4 py-2.5 font-medium">Created</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {invoices.map((inv) => {
                const status = (inv.data as { paymentDetailsState?: string })?.paymentDetailsState ?? "DETAILS_SENT";
                const s = STATUS_LABEL[status] ?? STATUS_LABEL.DETAILS_SENT;
                return (
                  <tr key={inv.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{inv.number}</div>
                      <Badge variant={s.variant}>{s.label}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <div>{inv.clientName}</div>
                      {inv.clientEmail ? <div className="text-xs text-muted-foreground">{inv.clientEmail}</div> : null}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">{formatPrice(inv.totalCents)}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{inv.createdAt.toLocaleDateString()}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button asChild variant="outline" size="sm" className="gap-1.5">
                          <Link href={`/api/admin/invoices/${inv.number}/image`} target="_blank" prefetch={false}>
                            <Download className="h-3.5 w-3.5" /> PNG
                          </Link>
                        </Button>
                        {inv.clientEmail ? (
                          <form action={emailInvoiceAction}>
                            <input type="hidden" name="id" value={inv.id} />
                            <Button type="submit" variant="ghost" size="sm" className="gap-1.5">
                              <Mail className="h-3.5 w-3.5" /> Email
                            </Button>
                          </form>
                        ) : null}
                        <form action={deleteInvoiceAction}>
                          <input type="hidden" name="id" value={inv.id} />
                          <Button type="submit" variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                            Delete
                          </Button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

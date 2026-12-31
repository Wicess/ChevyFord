import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice, cn } from "@/lib/utils";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { togglePartActiveAction, createPartAction } from "./actions";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "draft", label: "Draft" },
] as const;

const CONDITIONS = ["NEW", "OEM", "REMANUFACTURED", "USED"] as const;

export default async function PartsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; createError?: string }>;
}) {
  await requirePath("/admin/parts");
  const { q = "", status = "all", createError } = await searchParams;

  const where: Prisma.PartWhereInput = {};
  if (status === "active") where.active = true;
  if (status === "draft") where.active = false;
  if (q.trim()) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
      { mpn: { contains: q, mode: "insensitive" } },
    ];
  }

  const [parts, total, categories] = await Promise.all([
    db.part.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        priceCents: true,
        stock: true,
        active: true,
        featured: true,
        _count: { select: { fitments: true } },
      },
    }),
    db.part.count(),
    db.partCategory.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div>
      <PageHeader title="Catalog" subtitle={`${total} parts. Edit pricing, stock, visibility and fitment.`} />

      <details className="mb-4 rounded-lg border bg-card">
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
          + New part
        </summary>
        <form action={createPartAction} className="grid gap-3 border-t p-4 sm:grid-cols-2 lg:grid-cols-4">
          {createError ? (
            <p className="sm:col-span-2 lg:col-span-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {createError}
            </p>
          ) : null}
          <label className="sm:col-span-2 lg:col-span-4 flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Name *</span>
            <input
              name="name"
              required
              placeholder="e.g. Front Brake Rotor Pair — C6 Corvette"
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Price (USD)</span>
            <input
              name="priceDollars"
              inputMode="decimal"
              placeholder="0.00"
              className="h-10 rounded-md border border-input bg-background px-3 text-sm tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Stock</span>
            <input
              name="stock"
              inputMode="numeric"
              defaultValue="0"
              className="h-10 rounded-md border border-input bg-background px-3 text-sm tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Condition</span>
            <select name="condition" defaultValue="NEW" className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Category</span>
            <select name="categoryId" defaultValue="" className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="">— none —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2 lg:col-span-4 flex items-center gap-3">
            <Button type="submit" size="sm">Create draft &amp; edit</Button>
            <span className="text-xs text-muted-foreground">
              Created as a draft — add photos, fitment and content in the editor, then publish.
            </span>
          </div>
        </form>
      </details>

      <form method="get" className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search name, SKU, MPN…"
          className="h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 text-sm sm:w-64"
        />
        <input type="hidden" name="status" value={status} />
        <Button type="submit" variant="outline" size="sm">Search</Button>
        <div className="ml-auto flex gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={`/admin/parts?status=${f.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={cn(
                "rounded-full border px-3 py-1 text-sm transition-colors",
                status === f.key
                  ? "border-accent bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </form>

      {parts.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
          No parts match.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Part</th>
                <th className="px-4 py-2.5 font-medium">Price</th>
                <th className="px-4 py-2.5 font-medium">Stock</th>
                <th className="px-4 py-2.5 font-medium">Fits</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {parts.map((p) => (
                <tr key={p.id} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/parts/${p.id}/edit`} className="font-medium text-primary hover:underline">
                      {p.name}
                    </Link>
                    {p.sku ? <div className="text-xs text-muted-foreground">{p.sku}</div> : null}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">{formatPrice(p.priceCents)}</td>
                  <td className={cn("px-4 py-2.5 tabular-nums", p.stock === 0 && "text-destructive")}>
                    {p.stock}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                    {p._count.fitments}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide",
                        p.active
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {p.active ? "active" : "draft"}
                    </span>
                    {p.featured ? (
                      <span className="ml-1 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-primary">
                        featured
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <form action={togglePartActiveAction}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="active" value={(!p.active).toString()} />
                      <Button type="submit" variant="ghost" size="sm">
                        {p.active ? "Unpublish" : "Publish"}
                      </Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { ArrowUpRight, EyeOff, FolderTree, Folders, Layers, PackageX, Pencil, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requirePath } from "@/lib/admin-guard";
import { visibilityWhere } from "@/lib/catalog";
import { CategoryDeleteButton } from "@/components/admin/category-delete-button";
import { SavedToast } from "@/components/admin/saved-toast";

export const dynamic = "force-dynamic";

/**
 * WHAM categories list, on AMPD's part categories. "Live" mirrors the
 * storefront rule exactly: a category page only exists (200) while it holds at
 * least one visible part; an empty one 404s, so it's flagged here.
 */
export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requirePath("/admin/categories");
  const sp = await searchParams;

  const [categories, visibleCounts, uncategorised] = await Promise.all([
    db.partCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { parts: true } } },
    }),
    db.part.groupBy({ by: ["categoryId"], where: visibilityWhere(), _count: { _all: true } }),
    db.part.count({ where: { categoryId: null } }),
  ]);
  const liveMap = new Map(visibleCounts.map((c) => [c.categoryId, c._count._all]));

  const total = categories.length;
  const live = categories.filter((c) => (liveMap.get(c.id) ?? 0) > 0).length;
  const empty = total - live;

  return (
    <div className="space-y-5 p-4 sm:space-y-6 sm:p-6 lg:p-8">
      <SavedToast name={sp.saved} />

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Categories</h1>
          <p className="mt-1 text-sm text-zinc-500">Organize the parts catalog — {total} total</p>
        </div>
        <Link
          href="/admin/categories/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-carbon px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-brand-torch hover:shadow-md"
        >
          <Plus className="size-4" /> New category
        </Link>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={<Folders className="size-4" />} tint="bg-rose-50 text-brand-torch" label="Total" value={total} />
        <StatTile icon={<FolderTree className="size-4" />} tint="bg-emerald-50 text-emerald-600" label="Live on the store" value={live} />
        <StatTile icon={<EyeOff className="size-4" />} tint="bg-zinc-100 text-zinc-600" label="Empty (no page)" value={empty} />
        <StatTile
          icon={<PackageX className="size-4" />}
          tint="bg-amber-50 text-amber-600"
          label="Uncategorised parts"
          value={uncategorised}
        />
      </section>

      {/* Mobile cards (< md) */}
      <div className="space-y-3 md:hidden">
        {categories.map((c) => {
          const liveParts = liveMap.get(c.id) ?? 0;
          return (
            <div key={c.id} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/admin/categories/${c.id}`} className="flex min-w-0 items-start gap-2">
                  <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-rose-50 text-brand-torch ring-1 ring-rose-100">
                    <Layers className="size-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block truncate font-semibold text-zinc-900">{c.name}</span>
                    {c.metaTitle && <p className="mt-0.5 truncate text-xs text-zinc-400">{c.metaTitle}</p>}
                  </div>
                </Link>
                <LiveBadge live={liveParts > 0} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-zinc-500">
                <code className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-600">{c.slug}</code>
                <span>·</span>
                <span>Pos {c.sortOrder}</span>
                <span>·</span>
                <span>
                  {c._count.parts} parts{c._count.parts !== liveParts ? ` (${liveParts} live)` : ""}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/categories/${c.id}`}
                  className="inline-flex items-center gap-1 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 ring-1 ring-zinc-200 transition-colors hover:bg-rose-50 hover:text-brand-torch"
                >
                  <Pencil className="size-3.5" /> Edit
                </Link>
                <Link
                  href={`/admin/parts?cat=${encodeURIComponent(c.slug)}`}
                  className="inline-flex items-center gap-1 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 ring-1 ring-zinc-200 transition-colors hover:bg-rose-50 hover:text-brand-torch"
                >
                  Parts
                </Link>
                {liveParts > 0 && (
                  <Link
                    href={`/parts/${c.slug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-brand-torch ring-1 ring-zinc-200 transition-colors hover:bg-rose-50"
                  >
                    View <ArrowUpRight className="size-3" />
                  </Link>
                )}
                <CategoryDeleteButton id={c.id} name={c.name} parts={c._count.parts} />
              </div>
            </div>
          );
        })}
        {categories.length === 0 && <Empty />}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50/60">
              <tr className="text-left text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Slug</th>
                <th className="px-6 py-3 text-center">Position</th>
                <th className="px-6 py-3 text-center">Parts</th>
                <th className="px-6 py-3">Store page</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {categories.map((c) => {
                const liveParts = liveMap.get(c.id) ?? 0;
                return (
                  <tr key={c.id} className="group transition-colors hover:bg-zinc-50/60">
                    <td className="px-6 py-4">
                      <Link href={`/admin/categories/${c.id}`} className="flex items-start gap-2">
                        <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-rose-50 text-brand-torch ring-1 ring-rose-100">
                          <Layers className="size-3.5" />
                        </div>
                        <div className="min-w-0">
                          <span className="truncate font-semibold text-zinc-900 group-hover:text-brand-torch">{c.name}</span>
                          {c.metaTitle && <p className="mt-0.5 truncate text-xs text-zinc-400">{c.metaTitle}</p>}
                        </div>
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      <code className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-600">{c.slug}</code>
                    </td>
                    <td className="px-6 py-4 text-center font-semibold tabular-nums text-zinc-700">{c.sortOrder}</td>
                    <td className="px-6 py-4 text-center">
                      <Link
                        href={`/admin/parts?cat=${encodeURIComponent(c.slug)}`}
                        title={`${liveParts} live on the store`}
                        className="inline-flex items-center justify-center rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-700 hover:bg-rose-50 hover:text-brand-torch"
                      >
                        {c._count.parts}
                        {c._count.parts !== liveParts ? <span className="ml-1 font-normal text-zinc-400">({liveParts} live)</span> : null}
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      {liveParts > 0 ? (
                        <Link
                          href={`/parts/${c.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-torch transition-colors hover:text-brand-torch-dark"
                        >
                          View <ArrowUpRight className="size-3" />
                        </Link>
                      ) : (
                        <LiveBadge live={false} />
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                        <Link
                          href={`/admin/categories/${c.id}`}
                          aria-label={`Edit ${c.name}`}
                          className="grid size-8 place-items-center rounded-md text-zinc-400 transition-colors hover:bg-rose-50 hover:text-brand-torch"
                        >
                          <Pencil className="size-3.5" />
                        </Link>
                        <CategoryDeleteButton id={c.id} name={c.name} parts={c._count.parts} />
                      </div>
                    </td>
                  </tr>
                );
              })}
              {categories.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <Empty />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function LiveBadge({ live }: { live: boolean }) {
  return live ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-100">
      Live
    </span>
  ) : (
    <span
      title="No visible parts — the category page returns 404 until one is published"
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold text-zinc-500 ring-1 ring-zinc-200"
    >
      <EyeOff className="size-2.5" /> No page yet
    </span>
  );
}

function Empty() {
  return <div className="px-6 py-12 text-center text-sm text-zinc-400">No categories yet — create your first one.</div>;
}

function StatTile({ icon, tint, label, value }: { icon: React.ReactNode; tint: string; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tint}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-2xl font-bold tabular-nums text-zinc-900">{value.toLocaleString()}</p>
        <p className="text-xs font-medium leading-tight text-zinc-500">{label}</p>
      </div>
    </div>
  );
}

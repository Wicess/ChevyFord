import Link from "next/link";
import { Archive, Boxes, Package, PackageX, Pencil, Plus, Sparkles } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { PartDeleteButton } from "@/components/admin/part-delete-button";
import { PartsFilterBar } from "@/components/admin/parts-filter-bar";
import { SavedToast } from "@/components/admin/saved-toast";
import { ListScrollRestore } from "@/components/admin/list-scroll-restore";
import { togglePartActiveAction, createPartAction } from "./actions";

export const dynamic = "force-dynamic";

const CONDITIONS = ["NEW", "OEM", "REMANUFACTURED", "USED"] as const;

const STATUSES = [
  { key: "all", label: "All" },
  { key: "active", label: "Published" },
  { key: "draft", label: "Drafts" },
  { key: "out", label: "Out of stock" },
  { key: "featured", label: "Featured" },
] as const;

export default async function PartsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cat?: string; status?: string; new?: string; createError?: string; saved?: string }>;
}) {
  await requirePath("/admin/parts");
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const catSlug = sp.cat ?? "";
  const statusFilter = sp.status ?? "all";
  const createError = sp.createError;
  // The list view to come back to after editing (filters kept).
  const back = buildHref({ q, cat: catSlug, status: statusFilter });

  const where: Prisma.PartWhereInput = {};
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
      { mpn: { contains: q, mode: "insensitive" } },
      { oemPartNumber: { contains: q, mode: "insensitive" } },
      { brand: { contains: q, mode: "insensitive" } },
    ];
  }
  if (catSlug) where.category = { slug: catSlug };
  if (statusFilter === "active") where.active = true;
  if (statusFilter === "draft") where.active = false;
  if (statusFilter === "out") where.stock = { lte: 0 };
  if (statusFilter === "featured") where.featured = true;

  const [parts, categories, totalCount, activeCount, outCount, featuredCount] = await Promise.all([
    db.part.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        brand: true,
        priceCents: true,
        compareAtCents: true,
        stock: true,
        active: true,
        featured: true,
        updatedAt: true,
        category: { select: { name: true } },
        images: { take: 1, orderBy: { position: "asc" }, select: { url: true } },
        _count: { select: { fitments: true } },
      },
    }),
    db.partCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, slug: true, name: true },
    }),
    db.part.count(),
    db.part.count({ where: { active: true } }),
    db.part.count({ where: { stock: { lte: 0 } } }),
    db.part.count({ where: { featured: true } }),
  ]);

  return (
    <div className="space-y-5 p-4 sm:space-y-6 sm:p-6 lg:p-8">
      {/* Restores scroll position when you come back here after editing a part. */}
      <ListScrollRestore />

      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">Parts</h1>
          <p className="mt-1 text-xs text-zinc-500 sm:text-sm">
            Manage your catalog — {totalCount.toLocaleString()} total
          </p>
        </div>
        <Link
          href={buildHref({ q, cat: catSlug, status: statusFilter, open: true })}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-zinc-800 hover:shadow-md sm:px-4 sm:py-2.5 sm:text-sm"
        >
          <Plus className="size-4" /> <span className="hidden sm:inline">New part</span>
          <span className="sm:hidden">New</span>
        </Link>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={<Boxes className="size-4" />} tint="bg-rose-50 text-brand-torch" label="Total" value={totalCount} href="/admin/parts" />
        <StatTile icon={<Package className="size-4" />} tint="bg-emerald-50 text-emerald-600" label="Published" value={activeCount} href="/admin/parts?status=active" />
        <StatTile icon={<PackageX className="size-4" />} tint="bg-orange-50 text-orange-600" label="Out of stock" value={outCount} href="/admin/parts?status=out" />
        <StatTile icon={<Sparkles className="size-4" />} tint="bg-amber-50 text-amber-600" label="Featured" value={featuredCount} href="/admin/parts?status=featured" />
      </section>

      {/* New part — a quick draft; photos, fitment and content go in the editor. */}
      <SavedToast name={sp.saved} />
      <details
        open={sp.new === "1" || !!createError}
        className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
      >
        <summary className="flex cursor-pointer select-none items-center gap-2 px-4 py-3 text-sm font-semibold text-zinc-800 sm:px-5">
          <Plus className="size-4 text-brand-torch transition-transform group-open:rotate-45" />
          New part
        </summary>
        <form action={createPartAction} className="grid gap-3 border-t border-zinc-100 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
          {createError ? (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive sm:col-span-2 lg:col-span-4">
              {createError}
            </p>
          ) : null}
          <Field label="Name *" className="sm:col-span-2 lg:col-span-4">
            <input name="name" required placeholder="e.g. Front Brake Rotor Pair — C6 Corvette" className={inputCls} />
          </Field>
          <Field label="Price (USD)">
            <input name="priceDollars" inputMode="decimal" placeholder="0.00" className={`${inputCls} tabular-nums`} />
          </Field>
          <Field label="Stock">
            <input name="stock" inputMode="numeric" defaultValue="0" className={`${inputCls} tabular-nums`} />
          </Field>
          <Field label="Condition">
            <select name="condition" defaultValue="NEW" className={inputCls}>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Category">
            <select name="categoryId" defaultValue="" className={inputCls}>
              <option value="">— none —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center sm:gap-3 lg:col-span-4">
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-torch"
            >
              Create draft &amp; edit
            </button>
            <span className="text-xs text-zinc-500">
              Created as a draft — add photos, fitment and content in the editor, then publish.
            </span>
          </div>
        </form>
      </details>

      <PartsFilterBar
        initialQuery={q}
        initialCategory={catSlug}
        categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
      />

      <div className="flex flex-wrap items-center gap-2">
        {STATUSES.map((s) => (
          <StatusChip
            key={s.key}
            label={s.label}
            active={statusFilter === s.key}
            href={buildHref({ q, cat: catSlug, status: s.key })}
          />
        ))}
      </div>

      {/* Desktop table (lg+) */}
      <div className="hidden overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] lg:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50/60">
              <tr className="text-left text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                <th className="px-6 py-3 font-bold">Part</th>
                <th className="px-6 py-3 font-bold">Category</th>
                <th className="px-6 py-3 font-bold">Price</th>
                <th className="px-6 py-3 font-bold">Stock</th>
                <th className="px-6 py-3 font-bold">Fits</th>
                <th className="px-6 py-3 font-bold">Status</th>
                <th className="px-6 py-3 font-bold">Updated</th>
                <th className="px-6 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {parts.map((p) => (
                <PartRow key={p.id} part={p} back={back} />
              ))}
              {parts.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center text-sm text-zinc-400">
                    No parts match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile / tablet cards (< lg) */}
      <div className="space-y-3 lg:hidden">
        {parts.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-12 text-center text-sm text-zinc-400 shadow-sm">
            No parts match this filter.
          </div>
        ) : (
          parts.map((p) => <PartCardMobile key={p.id} part={p} back={back} />)
        )}
      </div>
    </div>
  );
}

type PartRowData = {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  brand: string | null;
  priceCents: number;
  compareAtCents: number | null;
  stock: number;
  active: boolean;
  featured: boolean;
  updatedAt: Date;
  category: { name: string } | null;
  images: { url: string }[];
  _count: { fitments: number };
};

const inputCls =
  "h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 focus:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-brand-torch/10";

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${className ?? ""}`}>
      <span className="text-xs font-medium text-zinc-500">{label}</span>
      {children}
    </label>
  );
}

function fmtDate(d: Date): string {
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function Thumb({ src, alt, size }: { src?: string; alt: string; size: string }) {
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-lg bg-zinc-100 ring-1 ring-zinc-200 ${size}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- R2 WebP, already sized; optimizer is off site-wide */}
      {src ? <img src={src} alt={alt} loading="lazy" className="size-full object-cover" /> : null}
    </div>
  );
}

function PublishToggle({ part }: { part: PartRowData }) {
  return (
    <form action={togglePartActiveAction}>
      <input type="hidden" name="id" value={part.id} />
      <input type="hidden" name="active" value={(!part.active).toString()} />
      <button
        type="submit"
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
      >
        <Archive className="size-3.5" />
        {part.active ? "Unpublish" : "Publish"}
      </button>
    </form>
  );
}

function PartCardMobile({ part, back }: { part: PartRowData; back: string }) {
  const editHref = `/admin/parts/${part.id}/edit?back=${encodeURIComponent(back)}`;
  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <Link href={editHref} className="flex items-start gap-3 p-3 sm:p-4">
        <Thumb src={part.images[0]?.url} alt={part.name} size="size-16 sm:size-20" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="line-clamp-2 break-words text-sm font-semibold leading-snug text-zinc-900">{part.name}</p>
          {(part.sku || part.brand) && (
            <p className="truncate text-[11px] text-zinc-400">{[part.brand, part.sku].filter(Boolean).join(" · ")}</p>
          )}
          <p className="mt-0.5 text-base font-bold tabular-nums text-zinc-900">
            {formatPrice(part.priceCents)}
            <span className={`ml-2 text-xs font-semibold ${part.stock <= 0 ? "text-destructive" : "text-zinc-400"}`}>
              {part.stock <= 0 ? "Out of stock" : `${part.stock} in stock`}
            </span>
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {part.category && (
              <span className="inline-flex items-center rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                {part.category.name}
              </span>
            )}
            <StatusBadge active={part.active} featured={part.featured} />
            <span className="text-[11px] text-zinc-400">
              · {part._count.fitments} fits · {fmtDate(part.updatedAt)}
            </span>
          </div>
        </div>
      </Link>
      <div className="flex items-center justify-end gap-1 border-t border-zinc-100 bg-zinc-50/60 px-3 py-2">
        <PublishToggle part={part} />
        <Link
          href={editHref}
          className="inline-flex items-center gap-1 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 ring-1 ring-zinc-200 hover:bg-rose-50 hover:text-brand-torch"
        >
          <Pencil className="size-3.5" /> Edit
        </Link>
        <PartDeleteButton id={part.id} name={part.name} />
      </div>
    </article>
  );
}

function PartRow({ part, back }: { part: PartRowData; back: string }) {
  const editHref = `/admin/parts/${part.id}/edit?back=${encodeURIComponent(back)}`;
  return (
    <tr className="group transition-colors hover:bg-zinc-50/60">
      <td className="px-6 py-4">
        <Link href={editHref} className="flex items-center gap-3">
          <Thumb src={part.images[0]?.url} alt={part.name} size="size-10" />
          <div className="min-w-0 max-w-[22rem]">
            <p className="truncate text-sm font-semibold text-zinc-900 group-hover:text-brand-torch">{part.name}</p>
            {(part.sku || part.brand) && (
              <p className="mt-0.5 truncate text-xs text-zinc-400">{[part.brand, part.sku].filter(Boolean).join(" · ")}</p>
            )}
          </div>
        </Link>
      </td>
      <td className="px-6 py-4">
        {part.category ? (
          <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
            {part.category.name}
          </span>
        ) : (
          <span className="text-xs text-zinc-400">—</span>
        )}
      </td>
      <td className="px-6 py-4">
        <p className="text-sm font-semibold tabular-nums text-zinc-900">{formatPrice(part.priceCents)}</p>
        {part.compareAtCents && part.compareAtCents > part.priceCents ? (
          <p className="text-[11px] tabular-nums text-zinc-400 line-through">{formatPrice(part.compareAtCents)}</p>
        ) : null}
      </td>
      <td className={`px-6 py-4 tabular-nums ${part.stock <= 0 ? "font-semibold text-destructive" : "text-zinc-700"}`}>
        {part.stock}
      </td>
      <td className="px-6 py-4 tabular-nums text-zinc-500">{part._count.fitments}</td>
      <td className="px-6 py-4">
        <StatusBadge active={part.active} featured={part.featured} />
      </td>
      <td className="px-6 py-4 text-sm text-zinc-500">{fmtDate(part.updatedAt)}</td>
      <td className="px-6 py-4 text-right">
        <div className="inline-flex items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
          <PublishToggle part={part} />
          <Link
            href={editHref}
            aria-label="Edit"
            className="grid size-8 place-items-center rounded-md text-zinc-400 transition-colors hover:bg-rose-50 hover:text-brand-torch"
          >
            <Pencil className="size-3.5" />
          </Link>
          <PartDeleteButton id={part.id} name={part.name} />
        </div>
      </td>
    </tr>
  );
}

function StatTile({
  icon,
  tint,
  label,
  value,
  href,
}: {
  icon: React.ReactNode;
  tint: string;
  label: string;
  value: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-all hover:-translate-y-0.5 hover:shadow-md"
    >
      <span className={`grid size-9 place-items-center rounded-xl ${tint}`}>{icon}</span>
      <div>
        <p className="text-2xl font-bold tabular-nums text-zinc-900">{value.toLocaleString()}</p>
        <p className="text-xs font-medium text-zinc-500">{label}</p>
      </div>
    </Link>
  );
}

function StatusChip({ label, active, href }: { label: string; active: boolean; href: string }) {
  return (
    <Link
      href={href}
      className={
        active
          ? "rounded-full bg-zinc-950 px-3.5 py-1.5 text-xs font-semibold text-white"
          : "rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-600 transition-colors hover:border-zinc-300 hover:text-zinc-900"
      }
    >
      {label}
    </Link>
  );
}

function StatusBadge({ active, featured }: { active: boolean; featured: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      {active ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-100">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          Published
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 ring-1 ring-zinc-200">
          <span className="size-1.5 rounded-full bg-zinc-400" />
          Draft
        </span>
      )}
      {featured && (
        <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-100">
          Featured
        </span>
      )}
    </span>
  );
}

function buildHref(o: { q: string; cat: string; status: string; open?: boolean }): string {
  const p = new URLSearchParams();
  if (o.q) p.set("q", o.q);
  if (o.cat) p.set("cat", o.cat);
  if (o.status && o.status !== "all") p.set("status", o.status);
  if (o.open) p.set("new", "1");
  const qs = p.toString();
  return qs ? `/admin/parts?${qs}` : "/admin/parts";
}

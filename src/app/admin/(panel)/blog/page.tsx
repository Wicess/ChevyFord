import Link from "next/link";
import {
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminBlogIndex({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; tag?: string }>;
}) {
  await requirePath("/admin/blog");
  const sp = await searchParams;
  const statusFilter = sp.status ?? "all";
  const q = sp.q?.trim() ?? "";
  const catSlug = sp.tag?.trim() ?? "";

  const where: Prisma.BlogPostWhereInput = {};
  if (statusFilter === "draft") where.published = false;
  if (statusFilter === "published") where.published = true;
  if (statusFilter === "featured") where.isFeatured = true;
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      { subtitle: { contains: q, mode: "insensitive" } },
    ];
  }
  if (catSlug) {
    where.tags = { has: catSlug };
  }

  const [posts, postCount, draftCount, publishedCount, featuredCount, authorCount, allTags] = await Promise.all([
    db.blogPost.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      take: 100,
      select: {
        id: true,
        slug: true,
        title: true,
        heroImageUrl: true,
        published: true,
        isFeatured: true,
        updatedAt: true,
        tags: true,
        partSlugs: true,
        readingMinutes: true,
        author: { select: { name: true, avatarUrl: true } },
      },
    }),
    db.blogPost.count(),
    db.blogPost.count({ where: { published: false } }),
    db.blogPost.count({ where: { published: true } }),
    db.blogPost.count({ where: { isFeatured: true } }),
    db.blogAuthor.count(),
    db.blogPost.findMany({ select: { tags: true } }),
  ]);

  // Topic chips = primary tags (first tag of each post), most used first.
  const topicCounts = new Map<string, number>();
  for (const p of allTags) if (p.tags[0]) topicCounts.set(p.tags[0], (topicCounts.get(p.tags[0]) ?? 0) + 1);
  const categories = [...topicCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([slug]) => ({ slug, name: slug.replace(/-/g, " ") }));
  const tagCount = new Set(allTags.flatMap((p) => p.tags)).size;

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-500">
            Editorial · Guides
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Blog posts
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {postCount} total · {authorCount} author{authorCount === 1 ? "" : "s"} ·{" "}
            {tagCount} tag{tagCount === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/blog/authors"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 shadow-sm transition-all hover:border-zinc-300 hover:bg-zinc-50"
          >
            <Users className="size-3.5" /> Authors
          </Link>
          <Link
            href="/admin/blog/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-zinc-800 hover:shadow-md"
          >
            <Plus className="size-4" /> New post
          </Link>
        </div>
      </header>

      {/* Stat strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat icon={<FileText className="size-4" />} tint="bg-rose-50 text-rose-600" label="Total" value={postCount} />
        <Stat icon={<FileText className="size-4" />} tint="bg-zinc-100 text-zinc-600" label="Drafts" value={draftCount} />
        <Stat icon={<FileText className="size-4" />} tint="bg-emerald-50 text-emerald-600" label="Published" value={publishedCount} />
        <Stat icon={<Sparkles className="size-4" />} tint="bg-amber-50 text-amber-600" label="Featured" value={featuredCount} />
        <Stat icon={<Users className="size-4" />} tint="bg-rose-50 text-rose-600" label="Authors" value={authorCount} />
      </section>

      {/* Search */}
      <form className="relative max-w-md">
        <input type="hidden" name="status" value={statusFilter === "all" ? "" : statusFilter} />
        {catSlug ? <input type="hidden" name="tag" value={catSlug} /> : null}
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search title, slug or subtitle…"
          className="h-10 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
        />
      </form>

      {/* Filter bar */}
      <section className="flex flex-wrap items-center gap-2">
        {[
          { v: "all", label: "All" },
          { v: "draft", label: "Drafts" },
          { v: "published", label: "Published" },
          { v: "featured", label: "Featured" },
        ].map((f) => (
          <Chip
            key={f.v}
            active={statusFilter === f.v}
            href={buildHref({ status: f.v, q, tag: catSlug })}
            label={f.label}
          />
        ))}
        <span className="mx-2 h-5 w-px bg-zinc-200" />
        <Chip
          active={!catSlug}
          href={buildHref({ status: statusFilter, q, tag: "" })}
          label="All topics"
        />
        {categories.map((c) => (
          <Chip
            key={c.slug}
            active={catSlug === c.slug}
            href={buildHref({ status: statusFilter, q, tag: c.slug })}
            label={c.name}
          />
        ))}
      </section>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {posts.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
          >
            <div className="flex items-start gap-3">
              <Link
                href={`/admin/blog/${p.id}`}
                className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-zinc-100 ring-1 ring-zinc-200"
              >
                {p.heroImageUrl && (
                  <img src={p.heroImageUrl} alt="" loading="lazy" className="size-full object-cover" />
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/admin/blog/${p.id}`} className="block min-w-0">
                  <p className="line-clamp-2 text-sm font-semibold text-brand-carbon">
                    {p.title}
                    {p.isFeatured && (
                      <span className="ml-2 inline-flex items-center gap-0.5 rounded bg-amber-50 px-1 py-0.5 text-[9px] font-bold text-amber-700 ring-1 ring-amber-100">
                        <Sparkles className="size-2.5" />
                        Featured
                      </span>
                    )}
                  </p>
                </Link>
                <p className="mt-1 truncate text-xs text-zinc-500">
                  /blog/{p.slug} · {p.tags[0]?.replace(/-/g, " ") ?? "untagged"} ·{" "}
                  {new Date(p.updatedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                  {p.author ? ` · ${p.author.name}` : ""} ·{" "}
                  {p.partSlugs.length ? `${p.partSlugs.length} parts` : "auto parts"}
                </p>
              </div>
              <div className="shrink-0">
                <StatusBadge published={p.published} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/admin/blog/${p.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
              >
                <Pencil className="size-3.5" /> Edit
              </Link>
              {p.published && (
                <a
                  href={`/blog/${p.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
                >
                  <ExternalLink className="size-3.5" /> View
                </a>
              )}
            </div>
          </div>
        ))}
        {posts.length === 0 && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-400 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            {postCount === 0 ? (
              <span>
                No posts yet —{" "}
                <Link href="/admin/blog/new" className="font-semibold text-brand-torch hover:underline">
                  write your first one
                </Link>
                .
              </span>
            ) : (
              "No posts match this filter."
            )}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50/60">
              <tr className="text-left text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                <th className="px-6 py-3">Post</th>
                <th className="px-6 py-3">Topic</th>
                <th className="px-6 py-3">Author</th>
                <th className="px-6 py-3 text-center">Parts</th>
                <th className="px-6 py-3 text-center">Status</th>
                <th className="px-6 py-3">Updated</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {posts.map((p) => (
                <tr key={p.id} className="group transition-colors hover:bg-zinc-50/60">
                  <td className="px-6 py-4">
                    <Link href={`/admin/blog/${p.id}`} className="flex items-center gap-3">
                      <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-zinc-100 ring-1 ring-zinc-200">
                        {p.heroImageUrl && (
                          <img src={p.heroImageUrl} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-110" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-sm font-semibold text-brand-carbon group-hover:text-brand-torch">
                          {p.title}
                          {p.isFeatured && (
                            <span className="ml-2 inline-flex items-center gap-0.5 rounded bg-amber-50 px-1 py-0.5 text-[9px] font-bold text-amber-700 ring-1 ring-amber-100">
                              <Sparkles className="size-2.5" />
                              Featured
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-zinc-400">
                          /blog/{p.slug}
                        </p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                      {p.tags[0]?.replace(/-/g, " ") ?? "untagged"}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {p.author ? (
                      <div className="flex items-center gap-2">
                        {p.author.avatarUrl ? (
                          <span className="relative size-6 overflow-hidden rounded-full bg-zinc-100 ring-1 ring-zinc-200">
                            <img src={p.author.avatarUrl} alt="" className="size-full object-cover" />
                          </span>
                        ) : (
                          <span className="grid size-6 place-items-center rounded-full bg-zinc-100 text-[10px] font-bold text-zinc-600">
                            {p.author.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <span className="text-xs text-zinc-700">{p.author.name}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-zinc-400">— No byline —</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    {p.partSlugs.length ? (
                      <span className="inline-flex items-center justify-center rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100">
                        {p.partSlugs.length}
                      </span>
                    ) : (
                      <span className="text-[11px] text-zinc-400" title="Picked from the tags automatically">
                        Auto
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <StatusBadge published={p.published} />
                  </td>
                  <td className="px-6 py-4 text-xs text-zinc-500">
                    {new Date(p.updatedAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="inline-flex items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
                      <Link
                        href={`/admin/blog/${p.id}`}
                        aria-label="Edit"
                        className="grid size-8 place-items-center rounded-md text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Pencil className="size-3.5" />
                      </Link>
                      {p.published && (
                        <a
                          href={`/blog/${p.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="View public page"
                          className="grid size-8 place-items-center rounded-md text-zinc-400 transition-colors hover:bg-emerald-50 hover:text-emerald-600"
                        >
                          <ExternalLink className="size-3.5" />
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {posts.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-sm text-zinc-400">
                    {postCount === 0 ? (
                      <span>
                        No posts yet —{" "}
                        <Link href="/admin/blog/new" className="font-semibold text-brand-torch hover:underline">
                          write your first one
                        </Link>
                        .
                      </span>
                    ) : (
                      "No posts match this filter."
                    )}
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

function Stat({
  icon,
  tint,
  label,
  value,
}: {
  icon: React.ReactNode;
  tint: string;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <span className={`grid size-9 place-items-center rounded-xl ${tint}`}>{icon}</span>
      <div>
        <p className="text-2xl font-bold tabular-nums text-zinc-900">{value.toLocaleString()}</p>
        <p className="text-xs font-medium text-zinc-500">{label}</p>
      </div>
    </div>
  );
}

function Chip({ active, href, label }: { active: boolean; href: string; label: string }) {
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

function StatusBadge({ published }: { published: boolean }) {
  if (published)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-100">
        <span className="size-1.5 rounded-full bg-emerald-500" /> Live
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 ring-1 ring-zinc-200">
      <span className="size-1.5 rounded-full bg-zinc-400" /> Draft
    </span>
  );
}

function buildHref(o: { status: string; q: string; tag: string }): string {
  const p = new URLSearchParams();
  if (o.status && o.status !== "all") p.set("status", o.status);
  if (o.q) p.set("q", o.q);
  if (o.tag) p.set("tag", o.tag);
  const qs = p.toString();
  return qs ? `/admin/blog?${qs}` : "/admin/blog";
}

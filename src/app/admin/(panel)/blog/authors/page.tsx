import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { ArrowLeft, Pencil, Plus, UserCircle2 } from "lucide-react";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AuthorsListPage() {
  await requirePath("/admin/blog");
  const authors = await db.blogAuthor.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { posts: true } } },
  });

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/blog"
            aria-label="Back"
            className="grid size-9 place-items-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-brand-carbon"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-500">
              Editorial · Authors
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
              Bylines
            </h1>
            <p className="mt-1 text-sm text-zinc-500">{authors.length} author{authors.length === 1 ? "" : "s"}</p>
          </div>
        </div>
        <Link
          href="/admin/blog/authors/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-zinc-800 hover:shadow-md"
        >
          <Plus className="size-4" /> New author
        </Link>
      </header>

      {authors.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center">
          <UserCircle2 className="mx-auto size-10 text-zinc-300" />
          <p className="mt-4 text-base font-bold text-zinc-700">No authors yet</p>
          <p className="mt-1 text-sm text-zinc-500">
            Create the first byline so posts can be attributed.
          </p>
          <Link
            href="/admin/blog/authors/new"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800"
          >
            <Plus className="size-4" /> Create author
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {authors.map((a) => (
            <Link
              key={a.id}
              href={`/admin/blog/authors/${a.id}`}
              className="group flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-torch hover:shadow-md"
            >
              <div className="relative size-14 shrink-0 overflow-hidden rounded-full bg-zinc-100 ring-1 ring-zinc-200">
                {a.avatarUrl ? (
                  <img src={a.avatarUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span className="grid h-full place-items-center text-lg font-bold text-zinc-400">
                    {a.name.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-brand-carbon group-hover:text-brand-torch">
                  {a.name}
                </p>
                {a.role && <p className="truncate text-[11px] text-zinc-500">{a.role}</p>}
                <p className="mt-0.5 text-[11px] font-semibold text-zinc-400">
                  {a._count.posts} post{a._count.posts === 1 ? "" : "s"}
                </p>
              </div>
              <Pencil className="size-3.5 text-zinc-300 group-hover:text-brand-torch" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

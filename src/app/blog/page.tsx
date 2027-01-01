import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { listPublishedPosts } from "@/lib/blog";
import { pageMeta } from "@/lib/seo";
import { PageHeader } from "@/components/layout/page-header";
import { BlogHero } from "@/components/blog/blog-hero";

export const revalidate = 3600;

const INTRO =
  "Buyer's guides, fitment help and upgrade walkthroughs for Corvette and Ford — Corvette, Mustang and F-150. Written for US owners doing real work on real cars.";

export const metadata: Metadata = pageMeta({
  title: "Guides & Resources — Corvette & Ford Parts",
  description: INTRO,
  path: "/blog",
});

function formatDate(d: Date | null): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function tagLabel(tag?: string): string {
  if (!tag) return "Guide";
  return tag.replace(/-/g, " ");
}

export default async function BlogIndex() {
  const posts = await listPublishedPosts();
  // The cover slot goes to the post marked "Featured" in the admin; with none
  // marked, the newest guide leads as before.
  const featured = posts.find((p) => p.isFeatured) ?? posts[0];
  const rest = posts.filter((p) => p !== featured);

  return (
    <div className="container py-8 md:py-12">
      <PageHeader
        eyebrow="Guides & Resources"
        title="Garage Notes"
        description={INTRO}
        aside={
          posts.length > 0 ? (
            <div className="flex items-baseline gap-3 lg:flex-col lg:items-end lg:gap-1">
              <span className="font-display text-4xl font-bold leading-none tracking-[-0.03em] text-[var(--c-ink)] lg:text-5xl">
                {posts.length}
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[color:var(--c-ink-3)]">
                in-depth guides
              </span>
            </div>
          ) : undefined
        }
      />

      {posts.length === 0 ? (
        <p className="mt-10 rounded-xl border border-dashed border-[color:var(--c-line)] bg-[var(--c-panel)] p-6 text-sm text-[color:var(--c-ink-2)]">
          New guides are on the way. In the meantime,{" "}
          <Link href="/parts" className="font-medium text-primary hover:underline">
            browse the catalog
          </Link>
          .
        </p>
      ) : (
        <>
          {/* ─── Featured guide — full-bleed editorial cover ─── */}
          <Link
            href={`/blog/${featured.slug}`}
            className="rise group relative mt-8 block overflow-hidden rounded-2xl border border-[color:var(--c-line)] shadow-soft-xl"
          >
            <div className="relative aspect-[4/3] sm:aspect-[16/9] lg:aspect-[40/15]">
              <BlogHero
                src={featured.heroImageUrl}
                alt={featured.heroImageAlt ?? featured.title}
                tag={featured.tags[0]}
                priority
                sizes="(min-width: 1536px) 1500px, 100vw"
                className="transition-transform duration-[600ms] ease-out group-hover:scale-[1.03]"
              />
              <div
                className="absolute inset-0 bg-[linear-gradient(to_top,rgba(6,7,9,0.94)_6%,rgba(6,7,9,0.6)_34%,rgba(6,7,9,0.14)_64%,transparent_86%)]"
                aria-hidden
              />
            </div>

            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 lg:p-10">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-white backdrop-blur-md">
                  Featured guide
                </span>
                <time className="text-xs font-medium text-white/65">{formatDate(featured.publishedAt)}</time>
              </div>
              <h2 className="mt-3 max-w-3xl text-balance font-display text-2xl font-bold leading-[1.04] tracking-[-0.02em] text-white sm:text-4xl lg:text-5xl">
                {featured.title}
              </h2>
              {featured.excerpt && (
                <p className="mt-3 line-clamp-2 max-w-2xl text-pretty text-sm leading-relaxed text-white/75 sm:text-base">
                  {featured.excerpt}
                </p>
              )}
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                Read the guide
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </div>
          </Link>

          {/* ─── The rest — classic editorial index, full-width 2-up rows on large screens ─── */}
          {rest.length > 0 && (
            <div className="mt-12 lg:mt-16">
              <div className="flex items-baseline justify-between border-b border-[color:var(--c-ink)] pb-3">
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.2em] text-[var(--c-ink)]">
                  More guides
                </h2>
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[color:var(--c-ink-3)]">
                  {rest.length} {rest.length === 1 ? "article" : "articles"}
                </span>
              </div>

              <div className="grid lg:grid-cols-2 lg:gap-x-12 xl:gap-x-16">
                {rest.map((p, i) => (
                  <article
                    key={p.slug}
                    className="rise border-t border-[color:var(--c-line)] first:border-t-0 lg:[&:nth-child(2)]:border-t-0"
                    style={{ animationDelay: `${Math.min(i * 45, 360)}ms` }}
                  >
                    <Link
                      href={`/blog/${p.slug}`}
                      className="group grid grid-cols-[88px_1fr] gap-4 py-6 sm:grid-cols-[168px_1fr] sm:gap-7 sm:py-8"
                    >
                      <div className="relative aspect-square overflow-hidden rounded-lg border border-[color:var(--c-line)] sm:aspect-[4/3]">
                        <BlogHero
                          src={p.heroImageUrl}
                          alt={p.heroImageAlt ?? p.title}
                          tag={p.tags[0]}
                          sizes="(min-width: 640px) 168px, 88px"
                          className="transition-transform duration-[600ms] ease-out group-hover:scale-[1.05]"
                        />
                      </div>
                      <div className="flex min-w-0 flex-col justify-center">
                        <div className="flex items-center gap-2.5 text-[11px]">
                          <span className="font-semibold uppercase tracking-[0.18em] text-primary">
                            {tagLabel(p.tags[0])}
                          </span>
                          <span aria-hidden className="h-3 w-px bg-[var(--c-line-2)]" />
                          <time className="font-medium text-[color:var(--c-ink-3)]">
                            {formatDate(p.publishedAt)}
                          </time>
                        </div>
                        <h3 className="mt-2 text-balance font-display text-lg font-semibold leading-snug tracking-[-0.015em] text-[var(--c-ink)] transition-colors duration-200 group-hover:text-primary sm:text-2xl">
                          {p.title}
                        </h3>
                        {p.excerpt && (
                          <p className="mt-2 hidden max-w-2xl text-pretty text-sm leading-relaxed text-[color:var(--c-ink-2)] sm:line-clamp-2 sm:block">
                            {p.excerpt}
                          </p>
                        )}
                        <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[color:var(--c-ink-3)] transition-colors duration-200 group-hover:text-primary">
                          Read the guide
                          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </span>
                      </div>
                    </Link>
                  </article>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

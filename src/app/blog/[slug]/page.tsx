import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ArrowRight, ArrowUpRight, Car, PackageSearch } from "lucide-react";
import { getPublishedPost, getRelatedPosts, listPublishedSlugs } from "@/lib/blog";
import { getGuideParts } from "@/lib/catalog";
import { linkEntities } from "@/lib/internal-links";
import { pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";
import { graph, articleSchema, breadcrumbSchema } from "@/lib/schema";
import { GuideShopLinks } from "@/components/links/related-links";
import { BlogHero } from "@/components/blog/blog-hero";
import { PartCard } from "@/components/catalog/part-card";
import { TRADEMARK_DISCLAIMER } from "@/lib/constants";

export const revalidate = 3600;

type Params = { slug: string };

export async function generateStaticParams() {
  const slugs = await listPublishedSlugs();
  return slugs.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) return { title: "Guide not found", robots: { index: false, follow: false } };
  return pageMeta({
    title: post.metaTitle ?? post.title,
    description: post.metaDescription ?? post.excerpt ?? undefined,
    path: `/blog/${post.slug}`,
    image: post.heroImageUrl,
    type: "article",
  });
}

function formatDate(d: Date | null): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

function tagLabel(tag?: string): string {
  if (!tag) return "Guide";
  return tag.replace(/-/g, " ");
}

/** Rough reading time from the stored HTML (strip tags, ~220 wpm). */
function readingTime(html: string | null): number {
  if (!html) return 0;
  const words = html.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export default async function BlogPostPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) notFound();

  const [related, guideParts] = await Promise.all([
    getRelatedPosts(post.slug, post.tags, 4),
    getGuideParts(post.tags, 6),
  ]);

  // Layer the internal-link mesh onto the stored HTML at render time so links
  // always point at live hubs.
  const html = linkEntities(post.contentHtml ?? "");
  const mins = readingTime(post.contentHtml);

  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Guides", path: "/blog" },
    { name: post.title, path: `/blog/${post.slug}` },
  ];

  const primaryTag = post.tags[0];

  return (
    <div className="container py-8 md:py-12">
      <JsonLd
        data={graph(
          articleSchema({
            title: post.title,
            slug: post.slug,
            description: post.metaDescription ?? post.excerpt,
            image: post.heroImageUrl,
            datePublished: post.publishedAt,
            dateModified: post.updatedAt,
          }),
          breadcrumbSchema(crumbs),
        )}
      />

      {/* Full-width feature: the article fills right up to the rail (no middle
          gutter), and the page uses the whole screen on large displays. */}
      <div className="w-full">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground">Home</Link>
          <ChevronRight className="h-3 w-3" />
          <Link href="/blog" className="hover:text-foreground">Guides</Link>
        </nav>

        {/* Masthead */}
        <header className="mt-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
            {primaryTag && (
              <span className="font-semibold uppercase tracking-[0.18em] text-primary">
                {tagLabel(primaryTag)}
              </span>
            )}
            <span aria-hidden className="h-3 w-px bg-border" />
            <time className="font-medium text-muted-foreground">{formatDate(post.publishedAt)}</time>
            {mins > 0 && (
              <>
                <span aria-hidden className="h-3 w-px bg-border" />
                <span className="font-medium text-muted-foreground">{mins} min read</span>
              </>
            )}
          </div>
          <h1 className="mt-4 font-display text-display-md font-bold uppercase leading-[0.95] tracking-tight [text-wrap:balance] md:text-display-lg">
            {post.title}
          </h1>
          {post.excerpt && (
            <p className="mt-5 max-w-3xl text-lg leading-relaxed text-muted-foreground [text-wrap:pretty]">
              {post.excerpt}
            </p>
          )}
        </header>

        {/* Hero band */}
        <div className="relative mt-8 aspect-[16/8] overflow-hidden rounded-2xl border border-border md:aspect-[21/8]">
          <BlogHero
            src={post.heroImageUrl}
            alt={post.heroImageAlt ?? post.title}
            tag={primaryTag}
            sizes="(min-width: 1024px) 1024px, 100vw"
            priority
          />
        </div>

        {/* Article + sticky rail */}
        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-16">
          <div className="min-w-0">
            <article
              className="prose prose-neutral prose-lg max-w-none dark:prose-invert prose-headings:font-display prose-headings:uppercase prose-headings:tracking-tight prose-a:text-primary prose-a:underline-offset-4"
              dangerouslySetInnerHTML={{ __html: html }}
            />

            <GuideShopLinks text={`${post.title} ${post.tags.join(" ")} ${post.excerpt ?? ""}`} />

            <p className="mt-10 text-xs leading-relaxed text-muted-foreground">{TRADEMARK_DISCLAIMER}</p>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">Find your parts</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Match parts to your exact Chevrolet or Ford by year, make and model.
              </p>
              <div className="mt-4 space-y-2">
                <Link
                  href="/#find"
                  className="group flex items-center justify-between rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-transform duration-150 ease-out hover:-translate-y-px active:scale-[0.98]"
                >
                  Find my vehicle
                  <Car className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/parts"
                  className="flex items-center justify-between rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-accent"
                >
                  Browse all parts
                  <PackageSearch className="h-4 w-4" />
                </Link>
                {guideParts.length > 0 && (
                  <a
                    href="#guide-parts"
                    className="flex items-center justify-between rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-accent"
                  >
                    Parts in this guide
                    <ArrowRight className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>

            {post.tags.length > 0 && (
              <div className="rounded-2xl border border-border bg-card p-5">
                <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">Topics</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {post.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium capitalize text-muted-foreground"
                    >
                      {tagLabel(t)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* ─── Parts for this guide — the blog→product bridge (real in-stock inventory) ─── */}
        {guideParts.length > 0 && (
          <section id="guide-parts" className="mt-16 scroll-mt-24 border-t border-border pt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold uppercase tracking-tight md:text-2xl">
                  Parts for this guide
                </h2>
                <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
                  In-stock parts that fit the vehicles and systems covered above — verified fitment,
                  shipped to all 50 states.
                </p>
              </div>
              <Link
                href="/parts"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
              >
                Shop the full catalog
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {guideParts.map((p) => (
                <PartCard key={p.id} part={p} />
              ))}
            </div>
          </section>
        )}

        {/* ─── Keep reading — related guides with cover art (blog↔blog mesh) ─── */}
        {related.length > 0 && (
          <section className="mt-16 border-t border-border pt-10">
            <h2 className="font-display text-xl font-bold uppercase tracking-tight md:text-2xl">
              Keep reading
            </h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {related.map((r) => (
                <Link
                  key={r.slug}
                  href={`/blog/${r.slug}`}
                  className="group grid grid-cols-[96px_1fr] gap-4 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-primary/40 sm:grid-cols-[120px_1fr]"
                >
                  <div className="relative aspect-square overflow-hidden rounded-xl border border-border">
                    <BlogHero
                      src={r.heroImageUrl}
                      alt={r.heroImageAlt ?? r.title}
                      tag={r.tags[0]}
                      sizes="120px"
                      className="transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                    />
                  </div>
                  <div className="flex min-w-0 flex-col justify-center pr-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                      {tagLabel(r.tags[0])}
                    </span>
                    <h3 className="mt-1.5 text-balance font-display text-base font-semibold leading-snug tracking-[-0.01em] transition-colors group-hover:text-primary">
                      {r.title}
                    </h3>
                    <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground transition-colors group-hover:text-primary">
                      Read
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

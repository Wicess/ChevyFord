import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ArrowRight, Car, PackageSearch } from "lucide-react";
import { getPublishedPost, getRelatedPosts, listPublishedSlugs } from "@/lib/blog";
import { linkEntities } from "@/lib/internal-links";
import { pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";
import { graph, articleSchema, breadcrumbSchema } from "@/lib/schema";
import { GuideShopLinks } from "@/components/links/related-links";
import { BlogHero } from "@/components/blog/blog-hero";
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

export default async function BlogPostPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) notFound();

  const related = await getRelatedPosts(post.slug, post.tags, 3);
  // Layer the internal-link mesh onto the stored HTML at render time so links
  // always point at live hubs.
  const html = linkEntities(post.contentHtml ?? "");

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

      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href="/blog" className="hover:text-foreground">Guides</Link>
      </nav>

      {/* Masthead — spans the full width so the page reads as a feature, not a column */}
      <header className="mt-5 max-w-4xl">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <time>{formatDate(post.publishedAt)}</time>
          {post.tags.map((t) => (
            <span key={t} className="rounded-full border border-border px-2 py-0.5">{t}</span>
          ))}
        </div>
        <h1 className="mt-3 font-display text-display-md font-bold uppercase leading-[0.95] tracking-tight [text-wrap:balance] md:text-display-lg">
          {post.title}
        </h1>
        {post.excerpt && (
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-muted-foreground">{post.excerpt}</p>
        )}
      </header>

      {/* Wide hero band */}
      <div className="relative mt-8 aspect-[16/7] overflow-hidden rounded-2xl border border-border md:aspect-[21/7]">
        <BlogHero
          src={post.heroImageUrl}
          alt={post.heroImageAlt ?? post.title}
          tag={primaryTag}
          sizes="(min-width: 1536px) 1536px, 100vw"
          priority
        />
      </div>

      {/* Article + sticky rail — fills the width without stretching the reading measure */}
      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] xl:gap-14">
        <div className="min-w-0 max-w-[54rem]">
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
            </div>
          </div>

          {related.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">Related guides</h2>
              <ul className="mt-3 space-y-3">
                {related.map((r) => (
                  <li key={r.slug}>
                    <Link
                      href={`/blog/${r.slug}`}
                      className="group flex items-start gap-2 text-sm font-medium leading-snug text-foreground/90 transition-colors hover:text-primary"
                    >
                      <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

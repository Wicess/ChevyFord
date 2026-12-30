import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronRight, ArrowRight } from "lucide-react";
import { getPublishedPost, getRelatedPosts, listPublishedSlugs } from "@/lib/blog";
import { linkEntities } from "@/lib/internal-links";
import { pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";
import { graph, articleSchema, breadcrumbSchema } from "@/lib/schema";
import { GuideShopLinks } from "@/components/links/related-links";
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

  return (
    <div className="container max-w-3xl py-8 md:py-12">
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

      <header className="mt-4">
        <h1 className="font-display text-display-md font-bold uppercase tracking-tight md:text-display-lg">
          {post.title}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <time>{formatDate(post.publishedAt)}</time>
          {post.tags.map((t) => (
            <span key={t} className="rounded-full border border-border px-2 py-0.5">{t}</span>
          ))}
        </div>
        {post.excerpt && (
          <p className="mt-4 border-l-2 border-primary pl-4 text-lg leading-relaxed text-muted-foreground">
            {post.excerpt}
          </p>
        )}
      </header>

      {post.heroImageUrl && (
        <div className="relative mt-6 aspect-[16/9] overflow-hidden rounded-lg border border-border">
          <Image src={post.heroImageUrl} alt={post.heroImageAlt ?? post.title} fill sizes="(min-width: 768px) 768px, 100vw" className="object-cover" unoptimized priority />
        </div>
      )}

      <article
        className="prose prose-neutral mt-8 max-w-none dark:prose-invert prose-headings:font-display prose-headings:uppercase prose-headings:tracking-tight prose-a:text-primary"
        dangerouslySetInnerHTML={{ __html: html }}
      />

      <GuideShopLinks text={`${post.title} ${post.tags.join(" ")} ${post.excerpt ?? ""}`} />

      {related.length > 0 && (
        <aside className="mt-12 border-t border-border pt-6">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">Related guides</h2>
          <ul className="mt-3 space-y-2">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/blog/${r.slug}`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                  {r.title} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}

      <p className="mt-10 text-xs leading-relaxed text-muted-foreground">{TRADEMARK_DISCLAIMER}</p>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { authorProfiles, getAuthorWithPosts } from "@/lib/blog";
import { pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";
import { BlogHero } from "@/components/blog/blog-hero";
import { graph, breadcrumbSchema, personSchema } from "@/lib/schema";

export const revalidate = 3600;

type Params = { slug: string };

/**
 * Public author profile: who writes the guides (bio, role, profiles) and
 * everything they've published. An author with no live guide has no page —
 * an empty profile would be a thin page — so it 404s until their first post.
 */
export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const a = await getAuthorWithPosts(slug);
  if (!a || a.posts.length === 0) return { title: "Author not found", robots: { index: false, follow: false } };
  const desc =
    a.bio?.slice(0, 158) ??
    `${a.name}${a.role ? `, ${a.role}` : ""} — ${a.posts.length} Corvette & Ford parts guide${a.posts.length === 1 ? "" : "s"}.`;
  return pageMeta({
    title: `${a.name} — Author`,
    description: desc,
    path: `/blog/author/${a.slug}`,
    image: a.avatarUrl,
  });
}

function formatDate(d: Date | null): string {
  return d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
}

export default async function AuthorPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const a = await getAuthorWithPosts(slug);
  if (!a || a.posts.length === 0) notFound();

  const profiles = authorProfiles(a);
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Guides", path: "/blog" },
    { name: a.name, path: `/blog/author/${a.slug}` },
  ];

  return (
    <div className="container py-8 md:py-12">
      <JsonLd
        data={graph(
          personSchema({ name: a.name, slug: a.slug, role: a.role, image: a.avatarUrl, sameAs: profiles.map((p) => p.url) }),
          breadcrumbSchema(crumbs),
        )}
      />
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href="/blog" className="hover:text-foreground">Guides</Link>
      </nav>

      <header className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center">
        {a.avatarUrl ? (
          <img src={a.avatarUrl} alt={a.name} className="size-20 shrink-0 rounded-full object-cover ring-1 ring-border sm:size-24" />
        ) : (
          <span className="grid size-20 shrink-0 place-items-center rounded-full bg-muted font-display text-3xl font-bold sm:size-24">
            {a.name.charAt(0)}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">Author</p>
          <h1 className="mt-1 font-display text-3xl font-bold uppercase tracking-tight sm:text-4xl">{a.name}</h1>
          {a.role && <p className="mt-1 text-muted-foreground">{a.role}</p>}
          {profiles.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {profiles.map((p) => (
                <li key={p.url}>
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer me"
                    className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-medium hover:bg-accent"
                  >
                    {p.label}
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      {a.bio && <p className="mt-6 max-w-3xl whitespace-pre-line text-lg leading-relaxed text-muted-foreground">{a.bio}</p>}

      <section className="mt-10" aria-labelledby="author-guides">
        <div className="flex items-baseline justify-between border-b border-foreground pb-3">
          <h2 id="author-guides" className="font-display text-sm font-bold uppercase tracking-[0.2em]">
            Guides by {a.name}
          </h2>
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            {a.posts.length} {a.posts.length === 1 ? "article" : "articles"}
          </span>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {a.posts.map((p) => (
            <Link key={p.slug} href={`/blog/${p.slug}`} className="group block">
              <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-border">
                <BlogHero
                  src={p.heroImageUrl}
                  alt={p.heroImageAlt ?? p.title}
                  tag={p.tags[0]}
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <time className="mt-3 block text-xs text-muted-foreground">{formatDate(p.publishedAt)}</time>
              <h3 className="mt-1 font-display text-lg font-bold leading-tight group-hover:text-primary">{p.title}</h3>
              {p.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.excerpt}</p>}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

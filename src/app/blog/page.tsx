import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { listPublishedPosts } from "@/lib/blog";
import { pageMeta } from "@/lib/seo";

export const revalidate = 3600;

const INTRO =
  "Buyer's guides, fitment help and upgrade walkthroughs for Chevrolet and Ford — Corvette, Camaro, Silverado, Mustang and F-150. Written for US owners doing real work on real cars.";

export const metadata: Metadata = pageMeta({
  title: "Guides & Resources — Chevy & Ford Parts",
  description: INTRO,
  path: "/blog",
});

function formatDate(d: Date | null): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default async function BlogIndex() {
  const posts = await listPublishedPosts();

  return (
    <div className="container py-8 md:py-12">
      <header className="max-w-3xl">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Guides &amp; Resources
        </p>
        <h1 className="mt-2 font-display text-display-md font-bold uppercase tracking-tight md:text-display-lg">
          Garage Notes
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{INTRO}</p>
      </header>

      {posts.length === 0 ? (
        <p className="mt-10 rounded-lg border border-dashed border-border bg-muted/30 p-6 text-sm text-muted-foreground">
          New guides are on the way. In the meantime,{" "}
          <Link href="/parts" className="font-medium text-primary hover:underline">browse the catalog</Link>.
        </p>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <article key={p.slug} className="group overflow-hidden rounded-lg border border-border bg-card">
              <Link href={`/blog/${p.slug}`} className="block">
                {p.heroImageUrl && (
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <Image
                      src={p.heroImageUrl}
                      alt={p.heroImageAlt ?? p.title}
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover transition duration-300 group-hover:scale-105"
                      unoptimized
                    />
                  </div>
                )}
                <div className="p-4">
                  <time className="text-xs text-muted-foreground">{formatDate(p.publishedAt)}</time>
                  <h2 className="mt-1 font-display text-lg font-semibold leading-tight tracking-tight">
                    {p.title}
                  </h2>
                  {p.excerpt && (
                    <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{p.excerpt}</p>
                  )}
                </div>
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

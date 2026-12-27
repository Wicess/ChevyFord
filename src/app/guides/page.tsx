import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { pageMeta } from "@/lib/seo";
import { listGenerationSummaries } from "@/lib/fitment-pages";
import { listPublishedPosts } from "@/lib/blog";

export const revalidate = 3600;

export const metadata: Metadata = pageMeta({
  title: "Parts Guides — Chevrolet & Ford Buying & Fitment Guides by Generation",
  description:
    "Fitment and buying guides for Chevrolet and Ford parts — Corvette C1–C8, Mustang Fox-body to S650, and more. Find the right part for your exact year, make and model.",
  path: "/guides",
});

function GenGrid({
  heading,
  marquePath,
  gens,
}: {
  heading: string;
  marquePath: "corvette" | "mustang";
  gens: { slug: string; label: string; years: string; count: number; indexable: boolean }[];
}) {
  const live = gens.filter((g) => g.indexable);
  if (live.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="font-display text-xl font-bold uppercase tracking-wide">{heading}</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {live.map((g) => (
          <Link
            key={g.slug}
            href={`/${marquePath}/${g.slug}`}
            className="group rounded-lg border border-border bg-card p-4 transition-colors hover:border-accent/40"
          >
            <p className="font-display text-base font-bold uppercase">{g.label}</p>
            <p className="text-xs text-muted-foreground">{g.years}</p>
            <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent">
              {g.count} parts <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function GuidesPage() {
  const [corvette, mustang, posts] = await Promise.all([
    listGenerationSummaries("corvette"),
    listGenerationSummaries("mustang"),
    listPublishedPosts(),
  ]);

  return (
    <div className="container py-10 md:py-14">
      <header className="max-w-3xl">
        <h1 className="font-display text-display-md font-bold uppercase tracking-wide">
          Parts Guides
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          Not sure which part fits your car or truck? Start with your generation. Each guide covers the
          parts that fit, what&apos;s worth upgrading, and the fitment details that matter — so you order
          the right part the first time. Know your exact vehicle?{" "}
          <Link href="/fitment" className="text-accent hover:underline">
            Use the vehicle selector
          </Link>
          .
        </p>
      </header>

      <GenGrid heading="Corvette parts by generation" marquePath="corvette" gens={corvette} />
      <GenGrid heading="Mustang parts by generation" marquePath="mustang" gens={mustang} />

      {posts.length > 0 ? (
        <section className="mt-12">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide">Buying &amp; how-to guides</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <Link
                key={p.slug}
                href={`/blog/${p.slug}`}
                className="group rounded-lg border border-border bg-card p-4 transition-colors hover:border-accent/40"
              >
                <p className="font-display text-base font-bold leading-snug group-hover:text-accent">
                  {p.title}
                </p>
                {p.excerpt ? (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.excerpt}</p>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

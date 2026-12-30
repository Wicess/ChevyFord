/**
 * Wire uploaded blog hero images to their posts.
 *
 *   pnpm tsx --env-file=.env.local scripts/wire-blog-images.ts
 *
 * Drop each image into /public/blog/<slug>.webp (or .jpg/.png), then run this.
 * For every published post whose image file exists, it sets heroImageUrl to the
 * public path. Posts without a file are left as-is (a branded placeholder shows
 * until their art lands). Idempotent and safe to re-run as you add images.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { db } from "@/lib/db";

const PUBLIC_BLOG = join(process.cwd(), "public", "blog");
const EXTS = ["webp", "jpg", "jpeg", "png"] as const;

function findImage(slug: string): string | null {
  for (const ext of EXTS) {
    if (existsSync(join(PUBLIC_BLOG, `${slug}.${ext}`))) return `/blog/${slug}.${ext}`;
  }
  return null;
}

async function main() {
  const posts = await db.blogPost.findMany({ select: { slug: true, heroImageUrl: true } });
  let wired = 0;
  let missing = 0;
  for (const p of posts) {
    const path = findImage(p.slug);
    if (!path) {
      missing++;
      console.log(`·  no image yet   ${p.slug}`);
      continue;
    }
    if (p.heroImageUrl === path) {
      console.log(`=  already set    ${p.slug}`);
      continue;
    }
    await db.blogPost.update({ where: { slug: p.slug }, data: { heroImageUrl: path } });
    wired++;
    console.log(`✓  wired          ${p.slug} → ${path}`);
  }
  console.log(`\nDone. ${wired} wired, ${missing} still awaiting art.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

import { z } from "zod";

/**
 * Shared create/update payload for blog posts (POST /api/admin/blog and
 * PUT /api/admin/blog/[id]). The body is a TipTap JSON document; the server
 * renders it to HTML on save, so public pages ship no editor runtime.
 */
// Full URL (R2 uploads) or a site path (older heroes live in /public/blog).
const imageRef = z
  .string()
  .max(500)
  .refine((v) => /^https?:\/\//.test(v) || /^\/[^/]/.test(v), { message: "Image must be a URL or a /path" });

export const blogPostInput = z.object({
  title: z.string().trim().min(1).max(200),
  slug: z.string().max(120).optional(),
  subtitle: z.string().max(300).optional().nullable(),
  excerpt: z.string().max(500).optional().nullable(),
  bodyJson: z.any(),
  heroImageUrl: imageRef.optional().nullable(),
  heroImageAlt: z.string().max(200).optional().nullable(),
  metaTitle: z.string().max(200).optional().nullable(),
  metaDescription: z.string().max(500).optional().nullable(),
  authorId: z.string().min(1).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  partSlugs: z.array(z.string().min(1).max(160)).max(24).default([]),
  resources: z.array(z.object({ label: z.string().trim().min(1).max(200), url: z.string().url() })).max(30).default([]),
  faqs: z.array(z.object({ question: z.string().trim().min(1).max(300), answer: z.string().trim().min(1).max(3000) })).max(30).default([]),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  isFeatured: z.boolean().default(false),
});

export type BlogPostInput = z.infer<typeof blogPostInput>;

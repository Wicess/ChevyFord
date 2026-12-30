import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";

/**
 * robots.txt. AI answer-engine crawlers are explicitly ALLOWED — being cited in
 * AI answers is a core channel for this store, and a blanket block would remove
 * us from those citations. Private/transactional surfaces are disallowed for
 * everyone. `constants.ts` is the single origin source.
 */
const AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "ClaudeBot",
  "anthropic-ai",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
];

const DISALLOW = ["/admin", "/api/", "/cart", "/checkout", "/orders/", "/search"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      // Named AI crawlers, explicitly allowed (same disallow list).
      ...AI_BOTS.map((userAgent) => ({ userAgent, allow: "/", disallow: DISALLOW })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

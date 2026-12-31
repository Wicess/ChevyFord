import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";

export const ANNOUNCEMENTS_TAG = "announcements";

export type BannerAnnouncement = {
  id: string;
  title: string;
  message: string;
  link: string | null;
};

/**
 * The newest published announcement for the storefront banner. Cached and
 * tagged so admin edits (which call revalidateTag(ANNOUNCEMENTS_TAG)) surface
 * immediately without a per-request DB hit — matters for the Neon cost rule.
 * Scheduled-in-the-future announcements are excluded.
 */
export const getBannerAnnouncement = unstable_cache(
  async (): Promise<BannerAnnouncement | null> => {
    const now = new Date();
    const a = await db.announcement.findFirst({
      where: {
        published: true,
        OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }],
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, message: true, link: true },
    });
    return a;
  },
  ["banner-announcement"],
  { tags: [ANNOUNCEMENTS_TAG], revalidate: 300 },
);

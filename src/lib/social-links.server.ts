import "server-only";
import { unstable_cache, revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import { SOCIAL_SETTING_KEY, normalizeSocialLinks, type SocialLinks } from "@/lib/social-links";

export const SOCIAL_LINKS_TAG = "social-links";

/** Live social/contact links. Cached (tagged) so the footer doesn't wake Neon on
 *  every render; saveSocialLinks busts the tag. Empty object until the owner sets
 *  anything — which is exactly when icons start appearing on the site. */
export const getSocialLinks = unstable_cache(
  async (): Promise<SocialLinks> => {
    try {
      const row = await db.setting.findUnique({ where: { key: SOCIAL_SETTING_KEY } });
      return normalizeSocialLinks(row?.value ?? {});
    } catch {
      return {};
    }
  },
  ["social-links"],
  { tags: [SOCIAL_LINKS_TAG], revalidate: 300 },
);

/** Persist the links (empty strings are dropped, so clearing a field hides it). */
export async function saveSocialLinks(input: SocialLinks): Promise<SocialLinks> {
  const value = normalizeSocialLinks(input);
  await db.setting.upsert({
    where: { key: SOCIAL_SETTING_KEY },
    create: { key: SOCIAL_SETTING_KEY, value },
    update: { value },
  });
  revalidateTag(SOCIAL_LINKS_TAG);
  return value;
}

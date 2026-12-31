import { getBannerAnnouncement } from "@/lib/announcements";
import { PromoBand } from "@/components/layout/promo-band";

/**
 * Server wrapper: reads the newest published announcement (cached, tagged) and
 * renders the dismissible promo band. Renders nothing when there is none.
 */
export async function AnnouncementBanner() {
  const a = await getBannerAnnouncement();
  if (!a) return null;
  return <PromoBand data={a} />;
}

/**
 * Social & contact links — the CLIENT-SAFE half. Admin-configured in
 * /admin/settings; a platform only appears on the site once its value is set.
 * The server half (Settings-backed read/write) lives in social-links.server.ts.
 */

export const SOCIAL_SETTING_KEY = "social.links";

export type SocialKey = "facebook" | "instagram" | "tiktok" | "twitter" | "phone";

export type SocialLinks = Partial<Record<SocialKey, string>>;

/** Display order. */
export const SOCIAL_KEYS: SocialKey[] = ["facebook", "instagram", "tiktok", "twitter", "phone"];

export const SOCIAL_META: Record<
  SocialKey,
  { label: string; placeholder: string; kind: "url" | "tel" }
> = {
  facebook: { label: "Facebook", placeholder: "https://facebook.com/yourpage", kind: "url" },
  instagram: { label: "Instagram", placeholder: "https://instagram.com/yourhandle", kind: "url" },
  tiktok: { label: "TikTok", placeholder: "https://tiktok.com/@yourhandle", kind: "url" },
  twitter: { label: "X (Twitter)", placeholder: "https://x.com/yourhandle", kind: "url" },
  phone: { label: "Phone number", placeholder: "+1 (555) 123-4567", kind: "tel" },
};

/** Keep only non-empty string values for known platforms. */
export function normalizeSocialLinks(input: unknown): SocialLinks {
  const out: SocialLinks = {};
  if (input && typeof input === "object") {
    const rec = input as Record<string, unknown>;
    for (const k of SOCIAL_KEYS) {
      const v = rec[k];
      if (typeof v === "string" && v.trim()) out[k] = v.trim();
    }
  }
  return out;
}

/** Href for a stored value: phone → tel:, else the URL (adding https:// if the
 *  admin omitted the scheme). */
export function socialHref(key: SocialKey, value: string): string {
  if (key === "phone") return `tel:${value.replace(/[^+0-9]/g, "")}`;
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}

/** Human label for a value (the phone number itself, or the platform name). */
export function socialDisplay(key: SocialKey, value: string): string {
  return key === "phone" ? value : SOCIAL_META[key].label;
}

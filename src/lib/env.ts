import { z } from "zod";

// Treat empty strings the same as undefined for URL/optional fields so that
// uncommented-but-blank `.env.local` rows don't trip URL validation.
const optionalUrl = z
  .string()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .pipe(z.string().url().optional());

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined));

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  DIRECT_URL: optionalUrl,
  AUTH_SECRET: z.string().min(16),
  NEXTAUTH_URL: optionalUrl,
  // Cloudflare R2 (part photos). All optional — the app runs on DATABASE_URL +
  // AUTH_SECRET alone; uploads no-op without these.
  R2_ACCOUNT_ID: optionalString,
  R2_ACCESS_KEY_ID: optionalString,
  R2_SECRET_ACCESS_KEY: optionalString,
  R2_BUCKET: optionalString,
  R2_PUBLIC_URL: optionalUrl,
  R2_ENDPOINT: optionalUrl,
  // Upstash Redis (rate-limit + cache). Degrades to no-op when absent.
  UPSTASH_REDIS_REST_URL: optionalUrl,
  UPSTASH_REDIS_REST_TOKEN: optionalString,
  // Email (Brevo transactional API). No-ops when absent. BREVO_SENDER_EMAIL
  // must be a sender/domain verified in Brevo. BREVO_SENDER_EMAIL accepts a
  // bare address or a "Name <email>" lockup.
  BREVO_API_KEY: optionalString,
  BREVO_SENDER_EMAIL: optionalString,
  BREVO_SENDER_NAME: optionalString,
  BREVO_REPLY_TO: optionalString,
  // Stripe — the SECONDARY/backup card rail (manual rails are the default).
  // Checkout works with manual rails alone when these are unset.
  STRIPE_SECRET_KEY: optionalString,
  STRIPE_WEBHOOK_SECRET: optionalString,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: optionalString,
  // Owner alert channels — all optional, each no-ops without config. Two ntfy
  // topics, never shared: NTFY_TOPIC = orders, NTFY_TOPIC_CHAT = live chat (so
  // each can carry its own ringtone/priority). Chat never falls back to orders.
  NTFY_TOPIC: optionalString,
  NTFY_TOPIC_CHAT: optionalString,
  TELEGRAM_BOT_TOKEN: optionalString,
  TELEGRAM_CHAT_ID: optionalString,
  // Automatic part-content engine (research + write). Optional: without the key a new part
  // still gets the deterministic, non-fabricating template content. PART_CONTENT_MODEL
  // overrides the default model (claude-sonnet-5-6).
  ANTHROPIC_API_KEY: optionalString,
  PART_CONTENT_MODEL: optionalString,
  // Web Push (VAPID). Push broadcasts (announcements) no-op until all three are
  // set. Generate a keypair with `npx web-push generate-vapid-keys`. The public
  // key is also exposed to the client as NEXT_PUBLIC_VAPID_PUBLIC_KEY.
  VAPID_PUBLIC_KEY: optionalString,
  VAPID_PRIVATE_KEY: optionalString,
  VAPID_SUBJECT: optionalString,
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: optionalString,
  // Canonical public origin. Set this to relocate the whole site to a new
  // domain. See SITE_URL in lib/constants.ts.
  NEXT_PUBLIC_SITE_URL: optionalUrl,
  NEXT_PUBLIC_CONTACT_EMAIL: optionalString,
  NEXT_PUBLIC_BTC_ADDRESS: optionalString,
  // Legacy origin fallback for NEXT_PUBLIC_SITE_URL.
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().default("American Muscle Parts Direct"),
  NEXT_PUBLIC_FREE_SHIPPING_THRESHOLD_CENTS: z.coerce.number().default(9900),
  CRON_SECRET: optionalString,
  REVALIDATE_SECRET: optionalString,
  // IndexNow key — pings Bing/Yandex/etc. on publish. No-op without it. The key
  // is also served at /indexnow.txt as the keyLocation.
  INDEXNOW_KEY: optionalString,
  ADMIN_EMAIL: optionalString,
  ADMIN_PASSWORD: optionalString,
  NEXT_PUBLIC_ENABLE_DARK_MODE: z.string().default("true"),
  NEXT_PUBLIC_ENABLE_PWA: z.string().default("true"),
  NEXT_PUBLIC_ENABLE_CHECKOUT: z.string().default("true"),
  NEXT_PUBLIC_ENABLE_STRIPE: z.string().default("false"),
  // When "true", the storefront also shows DRAFT (inactive) parts — a private
  // preview of the un-reviewed catalog. OFF in production so only owner-approved
  // (active) parts are ever public. Set locally to preview the full import.
  CATALOG_PREVIEW: z.string().default("false"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success && process.env.NODE_ENV !== "production") {
  // eslint-disable-next-line no-console
  console.warn(
    "⚠️  Invalid env detected — falling back to process.env. Errors:",
    parsed.error.flatten().fieldErrors,
  );
}

export const env = parsed.success
  ? parsed.data
  : (process.env as unknown as z.infer<typeof envSchema>);

export const featureFlags = {
  darkMode: env.NEXT_PUBLIC_ENABLE_DARK_MODE !== "false",
  pwa: env.NEXT_PUBLIC_ENABLE_PWA !== "false",
  // Checkout is ON by default; orders go through the manual payment-rail flow.
  checkout: env.NEXT_PUBLIC_ENABLE_CHECKOUT !== "false",
  // Stripe card rail is OFF until an owner enables it (manual rails are default).
  stripe: env.NEXT_PUBLIC_ENABLE_STRIPE === "true",
  // Show draft parts in the storefront (private catalog preview). OFF in prod.
  catalogPreview: env.CATALOG_PREVIEW === "true",
} as const;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The "Paid" receipt image (lib/order-paid-image.tsx) reads these fonts from
  // disk at render time; list them so every function that can confirm a
  // payment bundles them on Vercel.
  outputFileTracingIncludes: {
    "/api/**/*": ["./public/receipt/*.ttf"],
    "/admin/**/*": ["./public/receipt/*.ttf"],
  },
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  images: {
    // Bypass Vercel's Image Optimization entirely. Part photos are stored as
    // web-ready WebP on R2 (pre-resized by scripts/import-catalog.ts), so the
    // optimizer only adds a paid quota that, once exhausted, returns HTTP 402
    // for any uncached size and shows as broken images site-wide. `unoptimized`
    // makes next/image emit the original R2 URL directly: free, no quota, no
    // 402s. The config below stays inert but kept so re-enabling is one line.
    unoptimized: true,
    formats: ["image/webp"],
    deviceSizes: [360, 480, 640, 750, 828, 1080, 1200, 1536, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 365,
    qualities: [60, 75, 90, 100],
    remotePatterns: [
      { protocol: "https", hostname: "*.r2.cloudflarestorage.com" },
      { protocol: "https", hostname: "*.r2.dev" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "framer-motion",
      "recharts",
      "date-fns",
    ],
  },
  // Every Chevrolet part we stock is a Corvette part, so the marque lives at
  // /parts/corvette. Permanent redirects keep old links and rankings.
  async redirects() {
    return [
      { source: "/parts/chevrolet", destination: "/parts/corvette", permanent: true },
      { source: "/parts/chevrolet/corvette", destination: "/parts/corvette", permanent: true },
      { source: "/parts/chevrolet/:model", destination: "/parts/corvette/:model", permanent: true },
      { source: "/parts/chevy", destination: "/parts/corvette", permanent: true },
    ];
  },
  async headers() {
    // Pragmatic CSP locking down the origins the app actually loads from.
    // 'unsafe-inline' on scripts/styles stays because Next's runtime bootstrap
    // and Tailwind class attributes need it; a per-request nonce can be layered
    // on later. Stripe origins are included for the optional card rail.
    // The site answers on both the bare domain and www (one redirects to the
    // other), but 'self' only covers the host the page is on. Chat messages store
    // absolute links such as the invoice image at SITE_URL/orders/<n>/invoice, so
    // a page on www loading an image from the bare domain was blocked and showed
    // as a broken image. Allow both spellings of the site's own origin.
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "https://americanmusclepartsdirect.com";
    const siteHost = (() => {
      try {
        return new URL(siteUrl).hostname.replace(/^www\./, "");
      } catch {
        return "americanmusclepartsdirect.com";
      }
    })();
    const selfOrigins = siteHost.includes(".") ? `https://${siteHost} https://www.${siteHost}` : "";
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://va.vercel-scripts.com https://vitals.vercel-insights.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      `img-src 'self' ${selfOrigins} data: blob: https://*.r2.dev https://*.r2.cloudflarestorage.com https://images.unsplash.com https://*.googleusercontent.com https://flagcdn.com`,
      "media-src 'self' blob: https://*.r2.dev https://*.r2.cloudflarestorage.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      // ntfy.sh powers the chat inbox's EventSource so it refreshes on a real
      // message instead of polling the database on a timer. Stripe + Neon +
      // Upstash + Resend + Telegram round out the outbound connections.
      "connect-src 'self' https://api.stripe.com https://api.resend.com https://api.telegram.org https://*.neon.tech wss://*.neon.tech https://*.upstash.io https://ntfy.sh https://va.vercel-scripts.com https://vitals.vercel-insights.com",
      "frame-src https://js.stripe.com https://hooks.stripe.com",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "upgrade-insecure-requests",
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-DNS-Prefetch-Control", value: "on" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
      {
        // Brand logos, OG card and PWA/app icons are fixed-name static assets
        // that change rarely. Cache them hard at the CDN + browser so repeat
        // views skip the request entirely (faster loads); stale-while-revalidate
        // lets a logo swap propagate within a day without a hard-coded hash.
        source: "/brand/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/icons/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

import type { Metadata, Viewport } from "next";
import { Inter, Oswald, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { SITE, SITE_URL, IMAGE_ORIGIN } from "@/lib/constants";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeColorSync } from "@/components/theme-color-sync";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { AnnouncementBanner } from "@/components/layout/announcement-banner";
import { Header } from "@/components/layout/header";
import { buildPrimaryNav } from "@/lib/nav-data";
import { FALLBACK_NAV } from "@/lib/nav";
import { Footer } from "@/components/layout/footer";
import { HideOnAdmin } from "@/components/layout/hide-on-admin";
import { BottomNav } from "@/components/layout/bottom-nav";
import { RegisterSW } from "@/components/pwa/register-sw";
import { PwaInstallPrompt } from "@/components/pwa/pwa-install-prompt";
import { NotificationsPrompt } from "@/components/pwa/notifications-prompt";
import { IosInstallGuide } from "@/components/pwa/pwa-install-button";
import { ChatWidget } from "@/components/chat/chat-widget";
import { DiscountPopup } from "@/components/marketing/discount-popup";
import { PageTracker } from "@/components/analytics/page-tracker";
import { JsonLd } from "@/components/seo/json-ld";
import { graph, organizationSchema, websiteSchema } from "@/lib/schema";
import "./globals.css";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

// Condensed editorial display for headlines / vehicle names — automotive feel
// without cloning any OEM typeface.
const display = Oswald({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

// Monospace for part numbers (MPN/GTIN) so they read cleanly.
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE.name} — Corvette & Ford Performance & Restoration Parts`,
    template: `%s · ${SITE.shortName}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  robots: { index: true, follow: true },
  // Search-engine ownership verification. `google` emits the
  // google-site-verification meta; Bing's token goes through `other` as
  // msvalidate.01. Both render into <head> on every page.
  verification: {
    google: "rsJr9tfF8qaH0RkKjoM6gbbKVRB_86aIOG2Xg9qslk8",
    other: { "msvalidate.01": "A8C9495020F192A25CD68B7F02D73D38" },
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: SITE.shortName,
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    url: SITE_URL,
    title: `${SITE.name} — Corvette & Ford Performance & Restoration Parts`,
    description: SITE.description,
    images: [
      {
        url: `${SITE_URL}/brand/og-default.jpg`,
        width: 1200,
        height: 630,
        alt: SITE.name,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE.name} — Corvette & Ford Performance & Restoration Parts`,
    description: SITE.description,
    images: [`${SITE_URL}/brand/og-default.jpg`],
  },
};

export const viewport: Viewport = {
  // SSR default matches the default theme (dark canvas). ThemeColorSync updates
  // this at runtime to follow the user's actual chosen theme, so the mobile
  // status bar / browser chrome always matches the page.
  themeColor: "#0a0b0d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Live, availability-filtered nav; fall back to a DB-free menu if the build
  // fails (e.g. transient DB error at request time) so the header still renders.
  const nav = await buildPrimaryNav().catch(() => FALLBACK_NAV);
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Start the TLS handshake to the image CDN before the LCP hero image
            is requested — shaves the connection cost off the largest paint. */}
        <link rel="preconnect" href={IMAGE_ORIGIN} crossOrigin="anonymous" />
        <link rel="dns-prefetch" href={IMAGE_ORIGIN} />
      </head>
      <body className={`${sans.variable} ${display.variable} ${mono.variable} font-sans`}>
        <JsonLd data={graph(organizationSchema(), websiteSchema())} />
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          <ThemeColorSync />
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
          >
            Skip to content
          </a>
          <div className="flex min-h-dvh flex-col">
            <HideOnAdmin>
              <AnnouncementBanner />
              <AnnouncementBar />
              <Header items={nav} />
            </HideOnAdmin>
            <main id="main" className="flex-1">
              {children}
            </main>
            <HideOnAdmin also={["/account/messages"]}>
              <Footer />
            </HideOnAdmin>
          </div>
          <BottomNav />
          <Toaster
            position="top-center"
            closeButton
            theme="dark"
            toastOptions={{
              classNames: {
                toast:
                  "group border border-border bg-popover text-popover-foreground shadow-lg",
                description: "text-muted-foreground",
                actionButton: "bg-primary text-primary-foreground",
                error: "border-destructive/40",
              },
            }}
          />
          <PageTracker />
          <ChatWidget />
          <HideOnAdmin also={["/account/messages"]}>
            <DiscountPopup />
          </HideOnAdmin>
          <RegisterSW />
          {/* PWA growth layer — each self-suppresses on /admin and /checkout.
              Install banner (5s/10s), notifications opt-in, and the iOS guide.
              Also hidden on the focused /account/messages chat page so they never
              sit over the composer. */}
          <HideOnAdmin also={["/account/messages"]}>
            <PwaInstallPrompt />
            <NotificationsPrompt />
            <IosInstallGuide />
          </HideOnAdmin>
        </ThemeProvider>
      </body>
    </html>
  );
}

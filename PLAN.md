# American Muscle Parts Direct — Build Plan (25 steps to live)

Premium, SEO/GEO-first e-commerce storefront for **Chevrolet + Ford** spare parts (all models,
incl. Corvette & Mustang). Ships to all 50 US states. Domain: **americanmusclepartsdirect.com**.
Stack mirrors WHAM: Next.js 15 · React 19 · TS · Prisma 6 (Neon) · Auth.js v5 · Tailwind +
shadcn/ui · Vercel · Cloudflare R2.

**Workflow:** do one step → verify (`pnpm typecheck && pnpm lint && pnpm build`) → **commit +
push** → move to the next.

**Locked decisions:** manual payment rails are the DEFAULT (Stripe is a secondary toggle);
full WHAM-parity admin; small curated catalog (<100 SKUs); full per-part ACES-style fitment;
nominative-fair-use trademark handling (independent retailer, not GM/Ford); "Developed by W!CE"
footer credit.

---

## Progress

### Phase A — Foundation
- [x] **1. Scaffold** — Next.js 15 + React 19 + TS, Prisma 6, Auth.js-ready, Tailwind + shadcn,
  WHAM `db`/`env`/`constants` patterns, project `CLAUDE.md`. _(build green)_
- [x] **2. Brand & premium design system** — `DESIGN.md` written (carbon/chrome + torch-red,
  light/dark, motion, hero pattern, a11y/perf rules, competitor positioning); base shadcn/ui
  primitives styled to tokens (Button + chrome variant, Card, Badge, Input, Label, Separator).
  Rejected Liquid Glass as a system (CWV cost); kept dark+action-red validated by the design CLI.
- [x] **3. Data model** — full Prisma schema with ACES-style fitment (Part/Vehicle/Fitment,
  +oemPartNumber/installNotes), orders + manual-rail lifecycle + Stripe-backup, chat/analytics/
  CRM/blog/settings for WHAM-parity admin. _(pushed to Neon)_
- [x] **4. Catalog intake pipeline** — `import-catalog.ts` ingests the Telegram Desktop export:
  groups album photos into products, dedupes repeats, drops non-Chevy/Ford, parses captions
  (name/price/condition/make/model/generation/year-range/category/OEM#/specs), uploads all images
  to R2 as WebP, seeds **64 draft parts + 336 images + 83 vehicles + 371 fitment rows** (+ 13
  categories) into Neon. All `active:false` pending owner review; `scripts/catalog-review.csv`
  lists parsed fields + flags. R2 public serving verified (HTTP 200). _(done)_

### Phase B — Storefront
- [x] **5. App shell + PWA** — sticky header (desktop mega-menu + mobile sheet, marque/generation
  nav), carbon footer with W!CE sheen credit + non-affiliation disclaimer, announcement strip,
  theme provider (dark default), Sonner toaster, skip-link. PWA: `manifest.ts`, offline-shell
  service worker (network-first navs, SWR assets, never-cache api/account/cart), offline fallback,
  prod-only SW registration, generated placeholder icons. Premium carbon homepage with hero +
  trust strip + generation-hub grids (internal-link mesh seeded). _(build green)_
- [x] **6. YMM fitment selector** — Make→Model→Year picker (client-safe reference data from
  constants: generation-accurate year bounds for Corvette/Mustang, broad range elsewhere; exact
  bounds refined at vehicle-seed time). Saved vehicle persists in the `amp_vehicle` garage cookie
  (180-day, tolerant parse, server+client safe); submit routes to the generation hub (Corvette/
  Mustang) or make/model hub. Selector is the homepage hero centerpiece + powers the `/fitment`
  "Shop by Vehicle" page (marque/model/generation internal-link mesh + fitment FAQ). Added shadcn
  Select primitive. "Fits your vehicle" product badges activate once the catalog is seeded (Step 4).
  _(build green)_
- [x] **7. Catalog / category / search** — `src/lib/catalog.ts` (server-only queries, visibility
  gated by CATALOG_PREVIEW), shared `CatalogBrowse` surface with faceted filters (category/
  condition/price), search, sort, pagination. Routes: `/parts`, `/parts/[seg]` (make | category |
  product dispatch), `/parts/[seg]/[model]` make/model hub, `/search` (noindex). _(smoke-tested)_
- [x] **8. Product detail page** — gallery (thumbnails), price/condition/stock, quantity +
  Add-to-Cart (localStorage cart store, full cart in step 9), trust row, brand/OEM/MPN meta,
  description, specs table, **visible fitment table**, non-affiliation disclaimer, related parts.
  _(product page renders name/price/fitment on real data; bad slug → 404)_
- [x] **9. Cart + checkout** — persisted cart, 50-state shipping, totals, order lifecycle.
  _(localStorage cart + header badge; server-authoritative repricing in `lib/checkout.ts`;
  `POST /api/checkout` validates US state + non-empty cart, creates Order
  AWAITING_DETAILS; `/orders/[number]` confirmation. Smoke-tested end-to-end: order created,
  bad state/empty cart → 400.)_
- [x] **10. Payments** — manual rails (default) + Stripe backup toggle; proof upload; owner confirm.
  _(client-safe `payment-rails.ts` [keys, tiers, 24h TTL expiry, template fill] + server
  `payment-methods.ts` [Setting-backed rail config, per-rail floors, snapshot resolution];
  owner alerts via ntfy+Telegram (`alerts.ts`, no-op without env); `POST
  /api/orders/[number]/select-rail` + `/proof` (sharp→webp→R2) + admin `/confirm`;
  Stripe Checkout + webhook gated behind the `stripe` flag. Lifecycle smoke-tested end-to-end:
  AWAITING_DETAILS→DETAILS_SENT→PROOF_SUBMITTED→PAID; invalid rail 400, no-token confirm 401.
  Owner-confirm uses a temporary ADMIN_PASSWORD bearer — Step 20 moves it behind Auth.js RBAC.)_

### Phase C — SEO / GEO / AIO engine
- [x] **11. Programmatic hubs** — `/corvette/[gen]`, `/mustang/[gen]`, make/model/year, category (demand + ≥3 parts only).
  _(Marque landings `/corvette` + `/mustang` and 15 generation hubs `/corvette/[c1..c8]`,
  `/mustang/[gen-1,mustang-ii,fox-body,sn95,s197,s550,s650]`, each with hand-written unique
  content (intro answer-block, "known for", FAQs) in `generation-content.ts`. `fitment-pages.ts`
  joins Part↔Vehicle↔Fitment by generation year-range under catalog visibility; a hub is only
  indexable at ≥3 visible fitting parts (`MIN_HUB_PARTS`) — below that it renders but noindex, so
  nothing thin gets indexed and in prod nothing indexes until the catalog is activated. Hubs link
  to flat `/parts/[slug]` product URLs (canonical), sibling generations, category facets and the
  model hub; BreadcrumbList + FAQPage JSON-LD inline. Nav already pointed here. Smoke-tested:
  C7 (32 parts) indexable, C1 (0) noindex, bad slug 404. make/model exists (step 7); the
  make/model/YEAR + vehicle×category matrix is deferred until catalog depth clears the ≥3 gate.)_
- [x] **12. Metadata system** — keyword-first titles, canonical, OG; product title template.
  _(`lib/seo.ts` `pageMeta()` — one helper → keyword-first brandless title (layout template adds
  `· AMP Direct`), self-canonical, matching Open Graph + Twitter cards, optional noindex — applied
  to home, all-parts, make, category, model, product and all generation hubs + marque landings.
  `productSeoTitle()` builds "[Product] for [Years] [Make] [Model]" but defers to an owner-set
  metaTitle and never double-names the model. Twitter default added to the root layout; `constants`
  stays the single origin. Verified rendered canonical/OG/Twitter on product + hub + home.)_
- [x] **13. Structured data** — Product/Offer/Vehicle, Org/WebSite, Breadcrumb, FAQ, Review (eligible only).
  _(`lib/schema.ts` builders + `<JsonLd>` component. Sitewide `AutoPartsStore` + `WebSite`
  (with SearchAction) graph in the layout; product pages emit `Product` + `Offer`
  (price/availability/condition/seller) + `isAccessoryOrSparePartFor` → `Car` fitment targets
  + `BreadcrumbList`; CatalogBrowse (make/category/model/all-parts) emits BreadcrumbList; hubs
  keep their Breadcrumb+FAQPage from step 11. No AggregateRating yet — gated on real reviews
  (step 22). Verified: all JSON-LD blocks parse; types present on home/product/category.)_
- [x] **14. Crawl surfaces** — robots (AI bots allowed), sitemap index, llms.txt, IndexNow, 410/301.
  _(`robots.ts` allows `*` + named AI crawlers (GPTBot, OAI-SearchBot, PerplexityBot, ClaudeBot,
  Google/Applebot-Extended), disallows admin/api/cart/checkout/orders/search. `sitemap.ts`
  (revalidate 3600) lists only indexable URLs — products + hubs that clear the ≥3 gate + model
  hubs with parts — so thin pages and the draft catalog stay out until activated. `/llms.txt`
  AEO index; `lib/indexnow.ts` + `/indexnow.txt` key file (ping-on-publish wires in with the
  blog/admin, step 15/20). `middleware.ts` noindexes non-canonical hosts (previews/backup).
  DeletedSlug→410 edge check deferred to step 23/24 (needs Upstash + live domains) — TODO in
  middleware. Verified robots, 94-URL sitemap (C1 excluded), llms.txt, 404 key, preview noindex.)_
- [x] **15. Content + internal-link mesh** — ~100 articles split Chevy/Ford, answer-blocks, dense linking.
  _(Public blog: `/blog` index + `/blog/[slug]` (prose, BlogPosting+Breadcrumb JSON-LD, related
  reading), `lib/blog.ts` queries (published-only). `lib/internal-links.ts` auto-links the first
  mention of any generation/model/category to its hub at render time — once per term, never in
  anchors/headings — the #1 ranking lever. 3 cornerstone guides seeded (C8 mods, Fox-body 5.0,
  reading fitment), each a 40–60w answer-block + H2 sections + FAQs. Blog wired into sitemap +
  llms.txt. Verified mesh auto-links to /corvette/c8, /parts/brakes, /parts/exhaust. TipTap admin
  editor = step 20; the full ~100-article run is an ongoing post-launch publishing queue.)_
- [x] **16. Product feeds** — Merchant Center standard Shopping feed + AI feeds (parts fitment stays on-site).
  _(`lib/feed.ts` one source → `/feeds/google.xml` (RSS 2.0 + g: namespace: id/title/description/
  link/image/availability/price/condition/brand + gtin|mpn or identifier_exists=no; fitment
  omitted — Vehicle Ads exclude parts) and `/feeds/products.json` (flat AI/agent feed WITH a
  compact fitment summary for GEO). Only visible, priced products are fed, so prod feeds stay
  empty until the catalog is activated. Feeds linked from llms.txt. Verified: 64-item valid XML,
  64-product JSON with fits[]. Merchant Center connection is manual at launch (step 25).)_
- [x] **17. Performance, CWV & a11y** — R2 WebP, LCP/INP/CLS budget, Lighthouse target.
  _(Code-level CWV posture confirmed: R2 WebP with images.unoptimized (no paid optimizer), every
  next/image `fill` now carries `sizes` (blog cards/hero, proof thumb) so no oversized loads, LCP
  images (`priority` on the gallery main + first hub cards) set, aspect-ratio containers prevent
  CLS, next/font `display:swap`, prefers-reduced-motion handled globally. a11y: aria-labels on all
  icon buttons, skip-link, semantic nav/landmarks, lang set, labelled form fields. Full Lighthouse
  mobile run is deferred to the deployed preview (step 23/25) — needs a live URL + headless Chrome.
  Query caching (unstable_cache/Upstash) left for later to avoid stale-content on catalog activation.)_

### Phase D — Polish & motion
- [x] **18. Motion/animation pass** — hero, transitions, micro-interactions (reduced-motion safe).
  _(Emil-design principles applied: added strong custom easing tokens (smooth/move/drawer) to
  tailwind; Button now transitions named properties with ease-smooth + active:scale-[0.97] (was
  transition-all); PartCard uses property-scoped transition + ease-smooth + a subtle hover lift;
  add-to-cart gets a 1.4s "Added ✓" success state that transitions to emerald. All gated by the
  global prefers-reduced-motion block; only transform/opacity/color animate. Build verified.)_
- [x] **19. UI polish + responsive QA** — every breakpoint, professional proportions.
      Code-level responsive audit passed clean: no fixed-px widths, no `w-screen`/`100vw`
      overflow risks, announcement bar has `overflow-hidden`, container uses mobile-first
      padding (1rem→2rem lg, max 1440px), grids are mobile-first (only the part-gallery
      thumbnail strip uses `grid-cols-5 sm:grid-cols-6`, by design), display fonts clamp
      (`display-md`/`display-lg`), product detail stacks `lg:grid-cols-2`, header has a
      Sheet mobile menu. A11y polish: added a scoped `:focus-visible` keyboard ring in
      `globals.css` for bare interactive buttons (qty steppers, gallery thumbs, filter
      controls) — scoped with `:not([class*="ring"])` so the shadcn Button, which styles
      its own focus ring, is untouched. Live cross-breakpoint visual QA is scheduled for
      the deployed Vercel preview (Steps 23/25).

### Phase E — Admin, analytics, trust (full WHAM parity)
- [x] **20. Admin back-office** — orders+invoice, payments config, catalog/fitment CRUD, CRM, chat, blog, analytics, reviews, settings, RBAC.
      Auth.js v5 (JWT, 90-day sliding) + Credentials provider; Upstash brute-force
      rate-limit (no-op without it); scripts/create-admin bootstraps the owner
      SUPERADMIN. RBAC via lib/admin-areas (SUPERADMIN=all, ADMIN=all but
      /admin/users, STAFF=granted areas) + lib/admin-guard; edge middleware does a
      cheap cookie-presence gate, the (panel) layout does real enforcement; login
      escapes the panel via a route group. Areas built: dashboard (KPIs + recent
      orders), orders (full manual-rail lifecycle: send/mark-paid/reject, status
      workflow, carrier+tracking — temp ADMIN_PASSWORD bearer on the confirm route
      replaced by requireAdmin), catalog + per-part fitment CRUD, payments config
      (manual rails + Stripe status), settings (admin-editable shipping via
      lib/store-settings *FromSettings pattern), team/RBAC users, review
      moderation, blog CMS (list/create/edit metadata+body+publish), newsletter,
      visitors (sessions + pageviews + VPN flag), customers (deduped from orders),
      chat inbox (threads + reply/archive). DEFERRED: email campaigns (needs an
      EmailCampaign model) and the invoice/PNG builder — both fold into a later
      phase. Idle-pause auto-refresh is moot: every admin page is static
      server-render with no polling (cost-safe by construction).
- [x] **21. Analytics / CRM + alerts** — visitor stitching, bot filter, ntfy/Telegram, GA4 + Clarity.
      lib/analytics (recordPageView upserts a Visitor by the durable amp_sid cookie
      + inserts a PageView; linkVisitorEmail stitches email from checkout) +
      lib/bot-detection (UA filter). Client PageTracker beacon fires ONE /api/track
      POST per real navigation (sendBeacon), skips /admin, captures UTM via
      window.location.search for campaign attribution; the route reads Vercel geo
      headers (x-vercel-ip-*, NOT an analytics package per the cost rule) and writes
      in after() so it never blocks. Owner alerts: new order now fires ntfy/Telegram
      with a deep link (after()); chat already alerts. /admin/analytics (7-day views,
      unique visitors, orders, top pages, top referrers) + existing /admin/visitors
      and /admin/customers. NEON COST: tracking is client-driven on real navigation
      so JS-less bots never touch Postgres, bots that do are UA-filtered, and there
      are zero background timers/polls — the DB is woken only by genuine human
      activity. DEFERRED (opt-in, needs keys/IDs): GA4 + Microsoft Clarity snippets,
      PROXYCHECK VPN flagging (Visitor.isVpn wired, set false until keyed).
- [x] **22. Trust, policy & legal** — shipping/returns/warranty, non-affiliation disclaimer, CARB/off-road labels.
      Trust pages (all static, in the sitemap): /policies/shipping (ships all 50
      states, free over $99, freight), /policies/returns (30-day + fitment
      guarantee + warranty), /policies/privacy, /policies/terms (emissions/off-road
      + trademark clauses), /about. /contact + ContactForm → /api/contact funnels
      into the unified chat thread + owner alert (no separate silo). Non-affiliation
      disclaimer already in footer + product pages; "Fits"/"Compatible" wording and
      the off-road badge already on product pages. Reviews surface: lib/reviews
      (APPROVED-only aggregate), /api/reviews (always PENDING → owner approves in
      /admin/reviews, fires an alert), ProductReviews + star ReviewForm on every
      product page, and productSchema now emits AggregateRating ONLY when real
      approved reviews exist (never fabricated — matches the COA/no-unsupported-
      claims rule). CARB EO# is editable per part in admin; shown as off-road badge.

### Phase F — Launch
- [~] **23. Provision infra + first deploy** — Neon ✓, R2 (write pending), Vercel; seed real catalog; preview.
      DONE (2026-12-27): Neon live + schema confirmed in sync (prisma db push → "already
      in sync"); catalog taken LIVE — all 64 parts activated via scripts/go-live.ts (all
      sellable: price + >=1 image; 2 have no fitment rows, live but off the vehicle hubs);
      owner SUPERADMIN bootstrapped (scripts/create-admin, owner@americanmusclepartsdirect.com).
      Production build green against the real DB — SSG prerender of generation hubs + sitemap
      hit live Neon successfully, confirming real data renders through the prod pipeline.
      Images serve from the public R2 URL baked into each image row (no R2 keys needed to
      serve; keys only needed for new uploads). BLOCKED on creds: the Vercel deploy itself —
      no VERCEL_TOKEN / .vercel in the env — waits with Step 24 (domain) and Step 25. Env the
      Vercel project will need: DATABASE_URL, DIRECT_URL, AUTH_SECRET, NEXT_PUBLIC_SITE_URL,
      + optional service keys (R2 upload, Upstash, Resend, ntfy/Telegram, Stripe).
- [ ] **24. Domain + email** — custom domain DNS, SITE_URL, Resend/Brevo + SPF/DKIM/DMARC, transactional emails.
- [ ] **25. Final QA + go-live + indexing** — full gate, submit GSC/Bing/Merchant Center, IndexNow, flip live.

---

## Infrastructure status
- **Neon** — connected; schema pushed (all tables live).
- **GitHub** — `github.com/Wicess/ChevyFord` (`main`).
- **Cloudflare R2** — bucket `chevyford`, read + **write + public-read verified** (new token); smoke test passed, bucket clean.
- **Brand logo, email, domain DNS, product images** — set at the end per client.

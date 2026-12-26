# DESIGN.md — American Muscle Parts Direct

The visual system for a **premium, fitment-first Chevrolet + Ford parts storefront**. Agent-
and human-readable source of truth for look, feel, and component behavior. Tokens live in
`tailwind.config.ts` + `src/app/globals.css`; this doc explains *how and why* to use them.

> **Guiding tension:** the brand should feel like a premium American-muscle garage — dark
> carbon, machined chrome, a torch-red accent — **without sacrificing performance or SEO**.
> ~80% of traffic is organic search and Core Web Vitals are load-bearing, so we deliberately
> **reject heavy glassmorphism/backdrop-blur as a system** (allowed only as a small, cheap
> accent). Clarity of fitment and findability beat decoration.

## 1. Brand personality
Expertise · reliability · performance · American heritage · trustworthy. Not flashy, not
playful, not "generic parts catalog." Think machined metal + motorsport, restrained.

Positioning vs. competitors (Corvette/Chevy: Zip, West Coast Corvette, Keen, GM Parts Club;
Mustang/Ford: AmericanMuscle, CJ Pony Parts, LMR, Steeda): most are dense, utilitarian catalogs.
**Our wedge = a cleaner, more premium, genuinely fitment-confident experience** with strong
generation hubs (C1–C8 / Fox-body→S650) and honest, specific product data. We do **not** out-
page them on catalog breadth (small curated range) — we win on clarity, trust, and SEO depth.

## 2. Color
Carbon base, cool steel/chrome neutrals, **torch red** as the single action accent, muted gold
for premium/limited cues. Semantic tokens are HSL CSS variables (`globals.css`); brand literals
live under `brand.*` in Tailwind.

| Role | Light | Dark | Use |
|------|-------|------|-----|
| background | near-white 220 20% 99% | carbon 222 16% 7% | page surface |
| foreground | ink 220 18% 11% | 210 20% 96% | body text |
| primary (torch red) | 351 74% 48% | 351 82% 56% | **primary CTAs, active states only** |
| secondary | 220 14% 96% | 222 12% 16% | subtle surfaces/buttons |
| muted-foreground | 220 9% 44% | 220 11% 64% | secondary text, labels |
| border | 220 13% 90% | 222 12% 18% | hairlines, dividers |

Brand literals: `brand.ink/carbon/graphite/steel/chrome/silver/paper`, `brand.torch(.bright/.dark)`,
`brand.gold`. Gradients: `bg-carbon-gradient` (dark hero), `bg-chrome-sheen` (metallic text),
`bg-torch-gradient` (accent sweep).

**Rules:** torch-red is an accent — never a full page/section background. One primary CTA per
view. All text pairs meet WCAG AA (4.5:1); verify red-on-dark and muted text in both themes.
Functional color (error/success) always pairs with an icon or text, never color alone.

## 3. Typography
- **Display — Oswald** (`font-display`): condensed, motorsport/muscle character. Headlines,
  vehicle names, section titles. UPPERCASE + tight tracking for hero/eyebrows.
- **Body — Inter** (`font-sans`): UI and prose. 16px base min on mobile, line-height 1.5–1.7,
  measure 60–75ch desktop / 35–60ch mobile.
- **Mono — JetBrains Mono** (`font-mono`): part numbers (MPN/OEM/GTIN), SKUs, specs, prices in
  tables (tabular figures prevent layout shift).
- Scale tokens: `text-display-xl/lg/md` (clamped, fluid). Weight hierarchy: headings 600–700,
  body 400, labels 500.

## 4. Spacing, layout & radius
- 4/8px spacing rhythm; section rhythm tiers 16 / 24 / 32 / 48 / 64.
- Container: centered, `2xl` max 1440px, padding 1rem mobile / 2rem desktop.
- Radius: `--radius` 0.625rem (`lg`); `md`/`sm` derive. Mobile-first; breakpoints 375 / 768 /
  1024 / 1440. No horizontal scroll; `min-h-dvh` over `100vh`.

## 5. Elevation & effects
- Soft, low shadows (premium e-commerce, not brutalist). One consistent elevation scale for
  cards → sheets → modals.
- **Glass/backdrop-blur: accent only** (e.g. a sticky YMM bar), never page-wide — performance.
- Metallic `chrome-text` sheen for the wordmark + the "Developed by W!CE" credit; **disabled
  under `prefers-reduced-motion`**.

## 6. Motion
- Micro-interactions 150–300ms; transitions ≤400ms. `transform`/`opacity` only (no width/height/
  top/left). ease-out entering, ease-in exiting; exits ~60–70% of enter duration.
- Press: subtle scale 0.95–1.05 on tappable cards/buttons. Hero may use a video-first treatment
  (dark 60% overlay, torch-red CTA) — compressed, captioned, reduced-motion fallback to a still.
- Respect `prefers-reduced-motion` globally (already enforced in `globals.css`).

## 7. Hero pattern (home)
Video-first or cinematic still: dark carbon with 60% overlay, condensed display headline, the
**YMM fitment selector** as the hero's primary action (not a generic "Shop now"), torch-red CTA,
trust row beneath (ships 50 states · verified fitment · tested quality · returns).

## 8. Components (vocabulary)
shadcn/ui "new-york", neutral base, lucide icons (never emoji). Core primitives in
`src/components/ui/`:
- **Button** — variants: `default` (torch red), `secondary`, `outline`, `ghost`, `chrome`
  (metallic), `link`, `destructive`; sizes `sm/default/lg/icon`. 44px min touch target.
- **Card** — surface for product/category/vehicle tiles; soft border + low shadow.
- **Badge** — `default/secondary/outline/success/torch` for condition (NEW/OEM/REMAN/USED),
  "Fits your vehicle", "Off-road only", "Free shipping".
- **Input / Label** — visible labels always; helper + error below field; 44px height on mobile.
- **Separator**, **Container/Section** — layout rhythm.
More (Select, Dialog, Sheet, Tabs, Accordion, Tooltip, Sonner toaster) added as storefront steps
need them, all styled to these tokens.

## 9. Accessibility & performance (non-negotiable)
- WCAG AA contrast in both themes; visible focus rings; keyboard nav; icon-only buttons get
  `aria-label`; color never the sole signal.
- Images: R2 WebP, width/height set (no CLS), `next/image` (unoptimized, direct R2). Lazy-load
  below the fold. Fonts `display: swap`. Reserve space for async content.
- Reduced-motion disables sheen/parallax. Touch targets ≥44px, ≥8px apart.

## 10. Anti-patterns (reject)
Vibrant/playful palettes; block-based clip-art look; emoji as icons; torch-red as a background;
page-wide glass/blur; more than one primary CTA per view; raw hex in components (use tokens);
tiny (<16px) mobile body text; low-contrast gray-on-gray; GM bow-tie / Ford Blue Oval as site
identity (trademark).

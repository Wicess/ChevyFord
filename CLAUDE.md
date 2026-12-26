# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

**American Muscle Parts Direct** (americanmusclepartsdirect.com) — a premium e-commerce
storefront selling **quality, road-tested spare parts for Chevrolet and Ford** vehicles (all
models: Corvette, Camaro, Silverado … and Mustang, F-150, Bronco …). Next.js 15 App Router +
React 19 + TypeScript,
Prisma 6 on Neon Postgres, Auth.js v5, Tailwind + shadcn/ui, deployed on Vercel. Customers are
**US-based**; the business runs almost entirely on **organic search**, so SEO / GEO (AI search)
/ AIO are load-bearing, not decoration. Ships to **all 50 US states**.

Separate project from WHAM — same stack and proven patterns, but its own repo, DB, R2, Vercel
project, domain and email. Mirror WHAM (`~/Desktop/projects/WHAM`) for patterns; never share
data or infra.

## Commands

```bash
pnpm dev        # dev server (Turbopack), http://localhost:3000
pnpm build      # prisma generate && next build
pnpm typecheck  # tsc --noEmit  ← primary verification gate
pnpm lint       # next lint
pnpm db:push    # push schema to Neon (no migration files)
pnpm db:studio  # Prisma Studio
pnpm db:seed    # tsx prisma/seed.ts
```

Node 20 (`.nvmrc`), pnpm 10. `postinstall` runs `prisma generate`. Scripts run with
`pnpm tsx --env-file=.env.local scripts/<name>.ts`.

## Architecture notes

- **`src/lib/db.ts`** — `db` is a lazy retrying Prisma proxy (defers missing-env to query time;
  5-attempt jittered retry on transient Neon errors; IPv4-first DNS). Import `db`; never
  construct a PrismaClient.
- **`src/lib/constants.ts`** — single source of truth for origin/domain/contact/brand. Setting
  `NEXT_PUBLIC_SITE_URL` relocates the whole site. Never hardcode the domain.
- **`src/lib/env.ts`** — Zod-validated env; empty strings treated as undefined. Optional
  services (R2, Redis, Resend, Stripe, ntfy, Telegram) all degrade gracefully to no-ops.
- **Money is integer cents** everywhere.
- **Images**: `images.unoptimized: true` deliberately (R2 WebP; avoids Vercel's paid optimizer).

## Project rules (standing conventions — violating them causes real damage)

- **Payments: manual rails are the DEFAULT.** Cash App / Apple Pay / Zelle / Chime / Bitcoin
  with admin-configured instruction templates, proof upload, owner confirm, and the
  `AWAITING_DETAILS → DETAILS_SENT → PROOF_SUBMITTED → PAID|REJECTED` lifecycle. **Stripe is a
  secondary, admin-toggleable card rail** (`NEXT_PUBLIC_ENABLE_STRIPE`), never the only path.
- **Admin panel targets full WHAM parity** (orders + invoice builder, payments config,
  catalog/fitment CRUD, customers CRM, chat inbox, blog/CMS, analytics/visitors, newsletter,
  reviews moderation, settings, RBAC/users), adapted to auto parts.
- **Fitment is the SEO engine.** Programmatic vehicle/year/category pages are built **only
  where real demand exists AND ≥3 in-stock parts fit** — never thin "year with no parts" pages.
  Every programmatic page carries unique, vehicle-specific content. Internal linking is the #1
  ranking lever.
- **Trademark (nominative fair use).** Chevrolet/Corvette marks belong to GM; Ford/Mustang
  marks belong to Ford. Copy says **"Compatible with / Fits the 2020 Ford Mustang GT"** or
  **"Fits the C8 Corvette"**, never "recommended/endorsed for". Keep the **non-affiliation
  disclaimer** (`TRADEMARK_DISCLAIMER`) in the footer + product pages. Never use the GM bow-tie
  or Ford Blue Oval / logos as site identity. NOTE brand-confusion risk: `AmericanMuscle.com`
  (Turn 5) is an established competitor — lean SEO on specific model/fitment terms, not the
  "american muscle" head term.
- **Compliance.** Some performance/emissions parts are **CARB-regulated / off-road-only**
  (`Part.offRoadOnly`, `Part.carbEo`) — label them even though we ship to all 50 states.
- **Ships to all 50 states** — never write don't-ship / banned-state copy.
- **Never publish a claim the data can't support.** Reviews are **owner-approved only**; never
  fabricate ratings. "Tested/quality" claims only where true.
- **Mobile-first, always** (~85% mobile). Soft, premium automotive aesthetic (carbon + chrome +
  restrained torch-red accent); brand colors are accents, never full backgrounds.
- **Footer developer credit: "Developed by W!CE"** (mailto kenj52974@gmail.com) with the sheen,
  per global instructions. This project uses the W!CE credit.
- **Cost discipline (Neon/Vercel).** No timers hitting the DB when idle; admin auto-refresh must
  idle-pause when the tab is hidden/idle.
- Conventional commits (`feat(catalog): …`). **Commit finished work; never `git push` unless
  explicitly asked.**

## Conventions

- `@/*` → `src/*`. shadcn/ui "new-york", neutral base, CSS variables, lucide icons.
- Zod validates every boundary. Server-only modules import `"server-only"`.
- Creating a part/category/page means updating the sitemap + URL inventory in the same change.

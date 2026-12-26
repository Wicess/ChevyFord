# American Muscle Parts Direct

Premium e-commerce storefront for **Chevrolet & Ford spare parts** (Corvette, Camaro, Silverado,
Mustang, F-150 and more) — verified fitment by year/make/model, SEO/GEO-first, PWA, ships to all
50 US states. Domain: **americanmusclepartsdirect.com**.

Next.js 15 · React 19 · TypeScript · Prisma 6 (Neon Postgres) · Auth.js v5 · Tailwind + shadcn/ui
· deployed on Vercel. See [CLAUDE.md](./CLAUDE.md) for architecture and project rules.

## Getting started

```bash
nvm use                 # Node 20
pnpm install
cp .env.example .env.local   # fill in DATABASE_URL + AUTH_SECRET at minimum
pnpm db:push            # push schema to Neon
pnpm dev                # http://localhost:3000
```

Verification gate: `pnpm typecheck && pnpm lint && pnpm build`.

> The operating legal entity + email are placeholders in `src/lib/constants.ts` / `.env` until
> supplied — swap them there (single source of truth) and ship.

/**
 * Seed stub. Real catalog seeding lands in scripts/import-catalog.ts (Step 4),
 * fed by the client's Telegram export. This file exists so `pnpm db:seed` runs;
 * extend it to seed a bootstrap admin + reference vehicles once DB access is set.
 */
async function main() {
  // eslint-disable-next-line no-console
  console.log("Seed stub — nothing to seed yet. See scripts/import-catalog.ts.");
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});

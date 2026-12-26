/**
 * Create (or promote) the owner SUPERADMIN account.
 *
 *   pnpm tsx --env-file=.env.local -r tsconfig-paths/register scripts/create-admin.ts
 *
 * Reads ADMIN_EMAIL + ADMIN_PASSWORD from the environment (gitignored
 * .env.local). Idempotent: upserts by email, re-hashes the password, and sets
 * role = SUPERADMIN. Use it once to bootstrap admin login after db:push, and
 * any time you need to reset the owner password. The password is only ever
 * stored as a bcrypt hash.
 */
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env.local first.");
  }
  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters.");
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await db.user.upsert({
    where: { email },
    update: { hashedPassword, role: "SUPERADMIN" },
    create: { email, hashedPassword, role: "SUPERADMIN", name: "Owner" },
    select: { id: true, email: true, role: true },
  });

  // eslint-disable-next-line no-console
  console.log(`✅ ${user.role} ready: ${user.email} (${user.id})`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error("❌", err instanceof Error ? err.message : err);
    process.exit(1);
  });

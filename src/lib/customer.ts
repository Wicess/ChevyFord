import "server-only";
import { db } from "@/lib/db";

/** Title-case an email local-part into a display name ("james.okafor" → "James Okafor"). */
function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  const words = local
    .replace(/[._\-+]+/g, " ")
    .replace(/\d+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (!words.length) return email;
  return words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ").slice(0, 80);
}

/**
 * Ensure a real customer account exists for an email the moment it enters the
 * system (checkout, chat). Passwordless by design — the customer signs in with
 * a magic link (order-session), so there is no password to store. Idempotent:
 * creates the User on first sight, backfills a display name if we learn one, and
 * never downgrades an existing account's role. Returns the user's id, or null if
 * the write failed (callers treat account creation as best-effort).
 */
export async function ensureCustomerUser(
  rawEmail: string | null | undefined,
  name?: string | null,
): Promise<{ id: string } | null> {
  const email = (rawEmail ?? "").trim().toLowerCase();
  if (!email.includes("@")) return null;
  const display = (name ?? "").trim() || nameFromEmail(email);
  try {
    const user = await db.user.upsert({
      where: { email },
      // New account: role defaults to CUSTOMER in the schema.
      create: { email, name: display },
      // Existing account: no-op (never touch role/password/name here).
      update: {},
      select: { id: true, name: true },
    });
    // Backfill a display name only if the account doesn't have one yet.
    if (name?.trim() && !user.name) {
      await db.user.update({ where: { id: user.id }, data: { name: display } }).catch(() => {});
    }
    return { id: user.id };
  } catch {
    return null;
  }
}

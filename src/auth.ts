import NextAuth, { type DefaultSession, type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { signInSchema } from "@/lib/validators";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { canAccessAdminPath, firstAllowedAdminPath } from "@/lib/admin-areas";
import { verifyOrderLoginToken } from "@/lib/order-login";
import { verifyAdminLoginToken } from "@/lib/admin-login";
import { ensureCustomerUser } from "@/lib/customer";
import type { UserRole } from "@prisma/client";

const ADMIN_ROLES: UserRole[] = ["ADMIN", "SUPERADMIN", "STAFF"];

/** Title-case an email local part into a display name, for the account greeting. */
function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  const words = local
    .replace(/[._\-+]+/g, " ")
    .replace(/\d+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1);
  return words.length ? words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ") : "Customer";
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      adminAreas: string[];
    } & DefaultSession["user"];
  }
  interface User {
    role: UserRole;
    adminAreas?: string[];
  }
}

type TokenWithRole = {
  id?: string;
  role?: UserRole;
  adminAreas?: string[];
} & Record<string, unknown>;

export const { handlers, auth, signIn, signOut } = NextAuth({
  // PrismaAdapter type drifts between @auth/core minor versions; runtime shape
  // is compatible.
  adapter: PrismaAdapter(db) as NextAuthConfig["adapter"],
  // JWT sessions last 90 days and slide: every session read re-signs the token
  // with a fresh 90 days, keeping the same id/role/adminAreas. Rotating
  // AUTH_SECRET signs every device out at once. Cookie stays SameSite=Lax so an
  // admin link opened from an ntfy/Telegram notification still carries it.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 90, updateAge: 60 * 60 * 24 },
  pages: { signIn: "/admin/login", error: "/admin/login" },
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = signInSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        // ── Brute-force protection (no-ops without Upstash) ───────────────
        const ip = await getClientIp().catch(() => "unknown");
        const ipLimit = await enforceRateLimit({
          name: "auth-signin-ip",
          identifier: `ip:${ip}`,
          requests: 8,
          window: "15 m",
        });
        if (!ipLimit.success) {
          throw new Error("Too many sign-in attempts. Try again in 15 minutes.");
        }
        const emailLimit = await enforceRateLimit({
          name: "auth-signin-email",
          identifier: `email:${email}`,
          requests: 5,
          window: "15 m",
        });
        if (!emailLimit.success) {
          throw new Error("Too many sign-in attempts for this account. Try again later.");
        }

        const user = await db.user.findUnique({ where: { email } });
        if (!user?.hashedPassword) return null;

        const valid = await bcrypt.compare(password, user.hashedPassword);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          adminAreas: user.adminAreas,
        };
      },
    }),
    // Passwordless customer sign-in. Accepts a server-signed, short-lived token
    // (lib/order-login.ts) proving ownership of an email — issued at checkout and
    // via "email me a sign-in link". The account is keyed by verified email, so
    // there is no customer password. Role is always CUSTOMER (never admin), and
    // the id is a `cust:` marker, not a User row (guests have no User record).
    Credentials({
      id: "order-session",
      name: "Order sign-in",
      credentials: { token: { label: "Token", type: "text" } },
      async authorize(raw) {
        const token = typeof raw?.token === "string" ? raw.token : null;
        const email = verifyOrderLoginToken(token);
        if (!email) return null;
        // A verified sign-in token means this email is in the system → ensure a
        // real account exists and sign in AS it, so the session carries the
        // account's durable user id (orders, messages and profile all resolve
        // to one record). Fall back to a transient marker only if the write
        // fails (e.g. DB hiccup) so login still works.
        const ensured = await ensureCustomerUser(email);
        const user = ensured
          ? await db.user.findUnique({
              where: { id: ensured.id },
              select: { id: true, email: true, name: true, role: true, adminAreas: true },
            })
          : null;
        if (user) {
          return {
            id: user.id,
            email: user.email,
            name: user.name ?? nameFromEmail(email),
            role: user.role,
            adminAreas: user.adminAreas,
          };
        }
        return {
          id: `cust:${email}`,
          email,
          name: nameFromEmail(email),
          role: "CUSTOMER" as UserRole,
          adminAreas: [],
        };
      },
    }),
    // Admin deep-link sign-in. A notification (ntfy/Telegram) carries a
    // server-signed token (lib/admin-login) pinned to one admin user id; tapping
    // it lands the owner in the admin panel without re-entering a password. The
    // token only proves "this server minted a link for user U" — we still load
    // U fresh and REJECT anyone who is no longer an admin, so a stale link can
    // never grant or escalate access.
    Credentials({
      id: "admin-link",
      name: "Admin link",
      credentials: { token: { label: "Token", type: "text" } },
      async authorize(raw) {
        const token = typeof raw?.token === "string" ? raw.token : null;
        const payload = verifyAdminLoginToken(token);
        if (!payload) return null;
        const user = await db.user.findUnique({
          where: { id: payload.userId },
          select: { id: true, email: true, name: true, image: true, role: true, adminAreas: true },
        });
        if (!user || !ADMIN_ROLES.includes(user.role)) return null;
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          adminAreas: user.adminAreas,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const t = token as TokenWithRole;
        t.id = user.id;
        t.role = user.role;
        t.adminAreas = (user as { adminAreas?: string[] }).adminAreas ?? [];
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        const t = token as TokenWithRole;
        session.user.id = t.id ?? "";
        session.user.role = (t.role ?? "CUSTOMER") as UserRole;
        session.user.adminAreas = t.adminAreas ?? [];
      }
      return session;
    },
    async authorized({ auth, request }) {
      const path = request.nextUrl.pathname;
      // /admin/login and /admin/link (the notification deep-link sign-in bridge)
      // must be reachable while signed out, or the auto-login can never happen.
      if (!path.startsWith("/admin") || path === "/admin/login" || path === "/admin/link")
        return true;

      const role = auth?.user?.role ?? "";
      const areas = auth?.user?.adminAreas ?? [];
      if (canAccessAdminPath(role, areas, path)) return true;

      // Logged-in admin hitting a section they lack → bounce to a page they CAN
      // see (ADMIN → dashboard; STAFF → their first granted section). Anyone
      // else → deny, which redirects to the login page.
      if (role === "ADMIN" && path !== "/admin") {
        return Response.redirect(new URL("/admin", request.nextUrl));
      }
      if (role === "STAFF") {
        const dest = firstAllowedAdminPath(areas);
        if (dest !== path) return Response.redirect(new URL(dest, request.nextUrl));
      }
      return false;
    },
  },
});

export async function requireUser() {
  const session = await auth();
  if (!session?.user) throw new Error("UNAUTHENTICATED");
  return session.user;
}

/** STAFF/ADMIN/SUPERADMIN — any admin-panel user. Area-level checks still apply
 *  per route via canAccessAdminPath / the middleware. */
export async function requireAdmin() {
  const user = await requireUser();
  if (!["ADMIN", "SUPERADMIN", "STAFF"].includes(user.role)) {
    throw new Error("FORBIDDEN");
  }
  return user;
}

/** Only the owner (SUPERADMIN) — used for user management. */
export async function requireSuperAdmin() {
  const user = await requireUser();
  if (user.role !== "SUPERADMIN") throw new Error("FORBIDDEN");
  return user;
}

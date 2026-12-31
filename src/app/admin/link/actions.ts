"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { sanitizeAdminPath, verifyAdminLoginToken } from "@/lib/admin-login";

/**
 * Consume an admin deep-link token and establish the session, then redirect to
 * the target admin path. Runs as a POST (never a bare GET) so a link-preview
 * crawler that merely fetches the URL can't sign anyone in. On success signIn
 * throws NEXT_REDIRECT, which must propagate.
 */
export async function adminLinkSignInAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const payload = verifyAdminLoginToken(token);
  // Resolve the redirect from the (signed) token, not from a form field, so the
  // destination can't be tampered with. Fall back to the dashboard.
  const redirectTo = sanitizeAdminPath(payload?.path ?? "/admin");

  try {
    await signIn("admin-link", { token, redirectTo });
  } catch (err) {
    if (err instanceof AuthError) {
      // Bad/expired token → send them to the normal login, preserving intent.
      const { redirect } = await import("next/navigation");
      redirect(`/admin/login?from=${encodeURIComponent(redirectTo)}`);
    }
    throw err; // NEXT_REDIRECT and everything else propagates.
  }
}

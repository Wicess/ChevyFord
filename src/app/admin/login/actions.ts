"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export type LoginState = { error?: string };

/**
 * Server action backing the admin login form. On success signIn throws a
 * NEXT_REDIRECT (to `redirectTo`) which must propagate — so we only catch
 * AuthError and surface a generic message. The generic message avoids
 * confirming whether an email exists.
 */
export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const from = String(formData.get("from") ?? "/admin");
  const redirectTo = from.startsWith("/admin") ? from : "/admin";

  try {
    await signIn("credentials", { email, password, redirectTo });
    return {};
  } catch (err) {
    if (err instanceof AuthError) {
      const msg =
        err.cause && typeof err.cause === "object" && "err" in err.cause
          ? String((err.cause as { err?: { message?: string } }).err?.message ?? "")
          : "";
      return { error: msg || "Incorrect email or password." };
    }
    throw err; // NEXT_REDIRECT and everything else propagates.
  }
}

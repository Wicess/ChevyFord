"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { createOrderLoginToken } from "@/lib/order-login";
import { sendAccountLoginLink } from "@/lib/email";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/constants";

/** "Email me a sign-in link." Always responds the same way (whether or not the
 *  address has orders) so it can't be used to probe who has an account. The link
 *  email no-ops until Resend is configured. */
export async function requestLoginLinkAction(formData: FormData) {
  const email = z.string().email().safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!email.success) redirect("/account?error=email");

  const ip = await getClientIp().catch(() => "unknown");
  const limit = await enforceRateLimit({
    name: "account-login-link",
    identifier: `ip:${ip}`,
    requests: 5,
    window: "15 m",
  });
  if (!limit.success) redirect("/account?error=rate");

  const token = createOrderLoginToken(email.data);
  const loginUrl = `${SITE_URL}/account/login?token=${encodeURIComponent(token)}`;
  after(async () => {
    await sendAccountLoginLink(email.data, loginUrl);
  });

  redirect("/account?sent=1");
}

/** One-click sign-in from a login link (the /account/login page posts this). */
export async function signInWithTokenAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  await signIn("order-session", { token, redirectTo: "/account" });
}

/** Customer sign-out. */
export async function signOutAction() {
  await signOut({ redirectTo: "/account" });
}

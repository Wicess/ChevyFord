"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/auth";
import { ADMIN_AREA_SLUGS } from "@/lib/admin-areas";

const ROLES = ["STAFF", "ADMIN", "SUPERADMIN"] as const;

function pickAreas(formData: FormData): string[] {
  return ADMIN_AREA_SLUGS.filter((slug) => formData.get(`area.${slug}`) === "on");
}

/** Create a restricted admin login. STAFF is scoped to the checked areas; ADMIN
 *  gets everything but user management (areas are ignored for ADMIN). */
export async function createUserAction(formData: FormData) {
  await requireSuperAdmin();

  const email = z.string().email().parse(String(formData.get("email") ?? "").toLowerCase().trim());
  const name = String(formData.get("name") ?? "").trim() || null;
  const role = z.enum(ROLES).parse(formData.get("role"));
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) throw new Error("Password must be at least 8 characters.");

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) throw new Error("A user with that email already exists.");

  await db.user.create({
    data: {
      email,
      name,
      role,
      adminAreas: role === "STAFF" ? pickAreas(formData) : [],
      hashedPassword: await bcrypt.hash(password, 12),
    },
  });
  revalidatePath("/admin/users");
}

/** Update a user's role + granted areas (and optionally reset their password). */
export async function updateUserAction(formData: FormData) {
  await requireSuperAdmin();

  const id = String(formData.get("id") ?? "");
  const role = z.enum(ROLES).parse(formData.get("role"));
  const password = String(formData.get("password") ?? "");

  await db.user.update({
    where: { id },
    data: {
      role,
      adminAreas: role === "STAFF" ? pickAreas(formData) : [],
      ...(password.length >= 8 ? { hashedPassword: await bcrypt.hash(password, 12) } : {}),
    },
  });
  revalidatePath("/admin/users");
}

export async function deleteUserAction(formData: FormData) {
  const me = await requireSuperAdmin();
  const id = String(formData.get("id") ?? "");
  if (id === me.id) throw new Error("You can't delete your own account.");
  await db.user.delete({ where: { id } });
  revalidatePath("/admin/users");
}

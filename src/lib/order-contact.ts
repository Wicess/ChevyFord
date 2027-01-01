import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";

/**
 * The buyer's name, phone and shipping address ON AN ORDER — what the owner's
 * "Save to order" changes. Everything downstream (the admin order page, the
 * customer's order page, the invoice) reads the order's own ship* columns, so
 * writing here is what makes a corrected address actually reach the package.
 */

const text = (max: number) => z.string().trim().max(max);

export const orderContactSchema = z.object({
  firstName: text(60).min(1, "Enter a first name."),
  lastName: text(60).optional().default(""),
  phone: text(30).optional().default(""),
  line1: text(200).min(3, "Enter the street address."),
  line2: text(200).optional().default(""),
  city: text(80).min(1, "Enter the city."),
  state: text(40).min(2, "Enter the state."),
  postalCode: text(20).min(3, "Enter the ZIP code."),
});

/** Admin only: the order email can change too. */
export const adminOrderContactSchema = orderContactSchema.extend({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
});

export type OrderContactInput = z.infer<typeof orderContactSchema> & { email?: string };

/** The ship* columns for a contact edit. */
export function contactData(input: OrderContactInput) {
  const state = input.state.trim();
  return {
    shipFullName: `${input.firstName} ${input.lastName ?? ""}`.trim(),
    shipLine1: input.line1,
    shipLine2: input.line2 || null,
    shipCity: input.city,
    shipState: state.length === 2 ? state.toUpperCase() : state,
    shipPostal: input.postalCode,
    phone: input.phone || null,
    ...(input.email ? { email: input.email } : {}),
  };
}

/** Split a stored full name back into the editor's first/last fields. */
export function splitName(full: string | null | undefined): { firstName: string; lastName: string } {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

/**
 * Carry a corrected buyer name to the chat inbox and the CRM row (every thread under the
 * order's email or its device session). Best-effort: a failure here must not
 * undo the order edit.
 */
export async function syncBuyerName(number: string): Promise<void> {
  try {
    const order = await db.order.findUnique({
      where: { number },
      select: { email: true, sessionId: true, shipFullName: true },
    });
    const name = (order?.shipFullName ?? "").trim().slice(0, 80);
    if (!order || !name) return;
    const email = order.email.trim().toLowerCase();
    await Promise.all([
      db.chatThread.updateMany({
        where: {
          OR: [
            { email: { equals: email, mode: "insensitive" } },
            ...(order.sessionId ? [{ sessionId: order.sessionId }] : []),
          ],
        },
        data: { name, displayName: name },
      }),
      db.customer.updateMany({ where: { email }, data: { name } }),
    ]);
  } catch (error) {
    console.error("[order-contact] name sync failed", error);
  }
}

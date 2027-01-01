import { SITE, SITE_URL } from "@/lib/constants";

/**
 * The copy-and-send reminder for an order that hasn't been paid yet. The owner
 * chases payment by hand on SMS/WhatsApp, so this makes it one tap.
 *
 * It carries NO payment credentials — those are snapshotted per order and
 * rotate; a handle pasted into a chat outlives the order and can be forwarded
 * long after the account is dead. The message links to the order page, where
 * the live details are. Plain text only (SMS renders markdown literally).
 */
export type OrderReminderItem = { title: string; quantity: number };

export type OrderReminderInput = {
  orderNumber: string;
  totalCents: number;
  customerFirstName?: string | null;
  items?: OrderReminderItem[];
  /** The buyer has sent proof and is waiting on us. */
  awaitingVerification?: boolean;
};

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

function itemLines(items: OrderReminderItem[]): string[] {
  const MAX = 4;
  const shown = items.slice(0, MAX).map((i) => `• ${i.quantity}x ${i.title}`);
  const rest = items.length - MAX;
  if (rest > 0) shown.push(`• +${rest} more item${rest === 1 ? "" : "s"}`);
  return shown;
}

export function composeOrderReminder(input: OrderReminderInput): string {
  const { orderNumber, totalCents, customerFirstName, items = [], awaitingVerification } = input;
  const name = (customerFirstName ?? "").trim();
  const greeting = name ? `Hi ${name} —` : "Hi —";
  const orderUrl = `${SITE_URL}/orders/${encodeURIComponent(orderNumber)}`;
  const brand = SITE.shortName;

  if (awaitingVerification) {
    return [
      `${greeting} it's ${brand}. We've got your payment confirmation for order ${orderNumber}.`,
      "",
      `Order: ${orderNumber}`,
      `Total: ${money(totalCents)}`,
      ...(items.length ? ["", ...itemLines(items)] : []),
      "",
      "We're verifying it now and your parts ship as soon as it clears. I'll message you the moment it's on its way.",
      "",
      `Track it here: ${orderUrl}`,
    ].join("\n");
  }

  return [
    `${greeting} it's ${brand}. Your order is still waiting on payment.`,
    "",
    `Order: ${orderNumber}`,
    `Total: ${money(totalCents)}`,
    ...(items.length ? ["", ...itemLines(items)] : []),
    "",
    orderUrl,
    "",
    "If you've already paid or want to change anything, reply here or message us on the site:",
    SITE_URL,
  ].join("\n");
}

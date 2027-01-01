/**
 * Preset cancellation reasons for the admin "cancel/delete order" action.
 *
 * The owner shouldn't have to type an explanation every time, so the admin UI
 * offers these as one-tap options. Each maps a short admin-facing `label` to a
 * polished, customer-facing `message` that is stored on Order.cancellationReason
 * and shown on the buyer's cancelled-order card. Client-safe (no server imports)
 * so both the admin button and the API route can share the list.
 */

export type CancelReasonKey =
  | "payment-unconfirmed"
  | "delay"
  | "period-overdue"
  | "customer-request"
  | "item-unavailable"
  | "duplicate"
  | "other";

export type CancelReason = {
  key: CancelReasonKey;
  /** Short label shown in the admin menu. */
  label: string;
  /** Professional note the customer sees on their cancelled order. */
  message: string;
};

export const ORDER_CANCEL_REASONS: CancelReason[] = [
  {
    key: "payment-unconfirmed",
    label: "No payment confirmation",
    message:
      "This order was cancelled because we weren't able to confirm payment for it in time. No payment is due — if you'd still like these items, just message us and we'll be glad to set it up for you again.",
  },
  {
    key: "delay",
    label: "Payment delayed",
    message:
      "This order was cancelled due to a delay in completing payment. No payment is due — if you'd still like these items, message us and we'll gladly reorder them for you.",
  },
  {
    key: "period-overdue",
    label: "Payment period overdue",
    message:
      "This order was cancelled because its payment window has now passed. No payment is due — if you'd still like these items, just message us and we'll set up a fresh order for you.",
  },
  {
    key: "customer-request",
    label: "Requested by customer",
    message:
      "This order was cancelled at your request. No payment is due. If you'd like to order again, we're here to help anytime.",
  },
  {
    key: "item-unavailable",
    label: "Item unavailable",
    message:
      "This order was cancelled because one or more items became unavailable. No payment is due — message us and we'll help you find an in-stock alternative.",
  },
  {
    key: "duplicate",
    label: "Duplicate order",
    message:
      "This order was cancelled because it duplicated another order on your account. No payment is due — only your original order stands.",
  },
  {
    key: "other",
    label: "Other",
    message:
      "This order has been cancelled. No payment is due — if you have any questions, just message us and we'll be glad to help.",
  },
];

/** The reason applied when the admin cancels without picking one explicitly. */
export const DEFAULT_CANCEL_REASON_KEY: CancelReasonKey = "payment-unconfirmed";

/** Resolve a reason key to its customer-facing message (safe fallback). */
export function cancelReasonMessage(key: string | null | undefined): string {
  const found = ORDER_CANCEL_REASONS.find((r) => r.key === key);
  return (found ?? ORDER_CANCEL_REASONS[0]!).message;
}

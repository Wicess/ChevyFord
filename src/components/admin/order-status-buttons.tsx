"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ORDER_CANCEL_REASONS } from "@/lib/order-cancel-reasons";

// Shipping/delivery live on the tracking site now, so those statuses are no
// longer set from here. The buckets still fold them into "Confirmed" (see
// order-buckets.ts), so a legacy SHIPPED/DELIVERED order still lights up the
// Confirmed button rather than looking unselected.
const ACTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;

/** Every status that reads as "paid / confirmed" for the active-state + refund. */
const CONFIRMED_STATUSES = new Set(["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"]);

/** Which ACTIONS button should show active for a given raw order status. */
function isActionActive(actionValue: string, status: string): boolean {
  if (actionValue === "PENDING") return status === "PENDING";
  if (actionValue === "CONFIRMED") return CONFIRMED_STATUSES.has(status);
  if (actionValue === "CANCELLED") return status === "CANCELLED";
  return false;
}

export function OrderStatusButtons({
  orderId,
  currentStatus,
}: {
  orderId: string;
  currentStatus: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(currentStatus);
  const [pending, start] = useTransition();
  const [deleting, setDeleting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Two-step refund confirm: the first click arms, the second commits. Auto
  // disarms so a stray arm never lingers as a one-click money action.
  const [refundArmed, setRefundArmed] = useState(false);
  // Fixed viewport coords for the portalled menu (null = closed / not placed).
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const MENU_W = 240;

  function openMenu() {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Rough menu height (header + one row per reason) to decide flip direction.
    const estH = 48 + ORDER_CANCEL_REASONS.length * 40;
    const openUp = r.bottom + estH > window.innerHeight && r.top > estH;
    setCoords({
      top: openUp ? Math.max(8, r.top - estH - 6) : r.bottom + 6,
      left: Math.max(8, Math.min(r.right - MENU_W, window.innerWidth - MENU_W - 8)),
    });
    setMenuOpen(true);
  }

  function closeMenu() {
    setMenuOpen(false);
    setCoords(null);
  }

  // Close the reason menu on an outside click, Escape, scroll or resize. The
  // menu is portalled to <body>, so "outside" must allow clicks on both the
  // trigger and the floating menu itself.
  useEffect(() => {
    if (!menuOpen) return;
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      closeMenu();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeMenu();
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("resize", closeMenu);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("resize", closeMenu);
    };
  }, [menuOpen]);

  function setOrderStatus(next: string) {
    if (next === status || pending) return;
    start(async () => {
      try {
        const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: next }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error ?? "Update failed");
        setStatus(next);
        toast.success(
          next === "REFUNDED"
            ? "Order refunded — the customer now sees “Refunded”"
            : `Order marked ${next.toLowerCase().replace(/_/g, " ")}`,
        );
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Update failed");
      }
    });
  }

  // Auto-disarm the refund confirm after a short window.
  useEffect(() => {
    if (!refundArmed) return;
    const t = window.setTimeout(() => setRefundArmed(false), 4000);
    return () => window.clearTimeout(t);
  }, [refundArmed]);

  const isRefunded = status === "REFUNDED";
  const isPaid = CONFIRMED_STATUSES.has(status);
  // A refund only makes sense once money is in. Offer it on paid orders, and
  // keep showing it (as the active state) once refunded.
  const showRefund = isPaid || isRefunded;

  function onRefundClick() {
    if (pending || isRefunded) return;
    if (!refundArmed) {
      setRefundArmed(true);
      return;
    }
    setRefundArmed(false);
    setOrderStatus("REFUNDED");
  }

  async function remove(reasonKey: string) {
    closeMenu();
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reasonKey }),
      });
      if (!res.ok) throw new Error("Cancel failed");
      setStatus("CANCELLED");
      toast.success("Order cancelled — the customer has been notified");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cancel failed");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-zinc-50/70 p-2.5 ring-1 ring-zinc-100">
      <div className="flex flex-1 flex-wrap items-center gap-1.5">
        {ACTIONS.map((a) => {
          const active = isActionActive(a.value, status);
          return (
            <button
              key={a.value}
              type="button"
              disabled={pending}
              onClick={() => setOrderStatus(a.value)}
              className={
                active
                  ? "rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-sm transition-all disabled:opacity-50"
                  : "rounded-md border border-transparent px-3 py-1.5 text-xs font-semibold text-zinc-500 transition-all hover:bg-white hover:text-zinc-900 disabled:opacity-50"
              }
            >
              {a.label}
            </button>
          );
        })}
      </div>
      {showRefund && (
        <button
          type="button"
          disabled={pending || isRefunded}
          onClick={onRefundClick}
          onBlur={() => setRefundArmed(false)}
          aria-label={isRefunded ? "Order refunded" : "Refund this order"}
          className={
            isRefunded
              ? "inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700"
              : refundArmed
                ? "inline-flex items-center gap-1.5 rounded-md border border-amber-400 bg-amber-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-all disabled:opacity-50"
                : "inline-flex items-center gap-1.5 rounded-md border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-600 transition-all hover:bg-amber-50 disabled:opacity-50"
          }
        >
          <RotateCcw className="size-3.5" />
          {isRefunded ? "Refunded" : refundArmed ? "Confirm refund?" : "Refund"}
        </button>
      )}
      <div>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => (menuOpen ? closeMenu() : openMenu())}
          disabled={deleting}
          aria-label="Cancel order and notify the customer"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="grid size-8 place-items-center rounded-md text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
        >
          <Trash2 className="size-4" />
        </button>
        {menuOpen &&
          coords &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              ref={menuRef}
              role="menu"
              style={{ position: "fixed", top: coords.top, left: coords.left, width: MENU_W }}
              className="z-[100] overflow-hidden rounded-xl border border-zinc-200 bg-white p-1 shadow-xl"
            >
              <p className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                Cancel &amp; notify — reason
              </p>
              {ORDER_CANCEL_REASONS.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  role="menuitem"
                  disabled={deleting}
                  onClick={() => remove(r.key)}
                  className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-zinc-700 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                >
                  {r.label}
                </button>
              ))}
            </div>,
            document.body,
          )}
      </div>
    </div>
  );
}

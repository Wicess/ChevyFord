"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"];

/** Move the order through fulfillment. Confirming records the payment too. */
export function OrderStatusForm({ orderNumber, status }: { orderNumber: string; status: string }) {
  const router = useRouter();
  const [s, setS] = useState(status);
  const [pending, start] = useTransition();

  function save() {
    start(async () => {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderNumber)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: s }),
      });
      const data = await res.json().catch(() => null);
      if (!data?.ok) {
        toast.error(data?.error ?? "Save failed");
        return;
      }
      toast.success("Order updated");
      router.refresh();
    });
  }

  return (
    <div className="mt-2 space-y-3">
      <div>
        <Label>Status</Label>
        <select
          className="mt-1 h-11 w-full rounded-md border bg-background px-2 text-base sm:h-10 sm:text-sm"
          value={s}
          onChange={(e) => setS(e.target.value)}
        >
          {STATUSES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <Button onClick={save} disabled={pending || s === status} size="sm" className="w-full">
        {pending ? "Saving…" : "Save"}
      </Button>
    </div>
  );
}

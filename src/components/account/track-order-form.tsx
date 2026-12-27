"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Track an order by its number. Order pages are public by number (with the
 *  email masked), so no login is needed — this just routes to /orders/[number]. */
export function TrackOrderForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const num = value.trim().toUpperCase();
    if (!/^AMP-[A-Z0-9-]+$/.test(num)) {
      setError("Enter an order number like AMP-XXXXXXXX.");
      return;
    }
    router.push(`/orders/${encodeURIComponent(num)}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="order">Order number</Label>
        <Input
          id="order"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
          }}
          placeholder="AMP-XXXXXXXX"
          autoComplete="off"
          autoCapitalize="characters"
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit">Track order</Button>
    </form>
  );
}

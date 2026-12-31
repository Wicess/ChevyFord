"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeAdminPasswordAction, type PasswordActionState } from "./actions";

const initial: PasswordActionState = { ok: false, message: "" };

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changeAdminPasswordAction, initial);
  const formRef = useRef<HTMLFormElement>(null);

  // Clear the fields after a successful change so the password isn't left on screen.
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state.ok]);

  return (
    <form ref={formRef} action={formAction} className="mt-6 space-y-4 rounded-lg border bg-card p-4">
      <div>
        <h2 className="font-display text-base uppercase tracking-wide">Admin password</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Change the password you use to sign in at <code className="rounded bg-muted px-1 py-0.5 text-xs">/admin/login</code>.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="current_password">Current password</Label>
        <Input
          id="current_password"
          name="current_password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="new_password">New password</Label>
          <Input
            id="new_password"
            name="new_password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm_password">Confirm new password</Label>
          <Input
            id="confirm_password"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
      </div>

      {state.message && (
        <p
          role="status"
          aria-live="polite"
          className={
            state.ok
              ? "rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600"
              : "rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          }
        >
          {state.message}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Updating…" : "Update password"}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Owner pastes the real payment details for the method the buyer chose, then
 * one click sends them to the buyer's chat + email (with invoice) and advances
 * the order to DETAILS_SENT.
 */
export function PaymentDetailsComposer({
  orderNumber,
  railLabel,
  isCrypto,
  defaultDestination,
  defaultAccountName,
  defaultNetwork,
  defaultInstructions,
  alreadySent,
}: {
  orderNumber: string;
  railLabel: string;
  isCrypto: boolean;
  defaultDestination: string;
  defaultAccountName: string;
  defaultNetwork: string;
  defaultInstructions: string;
  alreadySent: boolean;
}) {
  const router = useRouter();
  const [destination, setDestination] = useState(defaultDestination);
  const [accountName, setAccountName] = useState(defaultAccountName);
  const [network, setNetwork] = useState(defaultNetwork);
  const [instructions, setInstructions] = useState(defaultInstructions);
  const [sending, setSending] = useState(false);

  async function send() {
    if (!destination.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderNumber}/payment-details`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination: destination.trim(),
          accountName: accountName.trim() || undefined,
          network: network.trim() || undefined,
          instructions: instructions.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Couldn't send the details.");
        return;
      }
      toast.success("Payment details sent to the customer's chat and email.");
      router.refresh();
    } catch {
      toast.error("Network error — try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-3 space-y-3 rounded-md border border-border bg-muted/30 p-3">
      <p className="text-xs text-muted-foreground">
        {alreadySent
          ? `Re-send the ${railLabel} details — replaces what the customer has and re-notifies them.`
          : `The customer chose ${railLabel}. Paste the details and send — they land in their chat and email instantly, with the invoice.`}
      </p>
      <div>
        <Label htmlFor="pd-destination">
          {isCrypto ? "Wallet address" : "Handle / $cashtag / email"}
        </Label>
        <Input
          id="pd-destination"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          placeholder={isCrypto ? "bc1q…" : "$amp or you@email"}
          className="mt-1"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="pd-account">Account name (optional)</Label>
          <Input
            id="pd-account"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="e.g. AMP Direct"
            className="mt-1"
          />
        </div>
        {isCrypto ? (
          <div>
            <Label htmlFor="pd-network">Network label (optional)</Label>
            <Input
              id="pd-network"
              value={network}
              onChange={(e) => setNetwork(e.target.value)}
              placeholder="Bitcoin (BTC) — on-chain"
              className="mt-1"
            />
          </div>
        ) : null}
      </div>
      <div>
        <Label htmlFor="pd-instructions">Instructions (optional — auto-filled if blank)</Label>
        <textarea
          id="pd-instructions"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          rows={3}
          placeholder="Use {{amount}}, {{destination}}, {{orderNumber}} — or leave blank for the default."
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
        />
      </div>
      <Button type="button" onClick={() => void send()} disabled={!destination.trim() || sending} className="w-full">
        {sending ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" /> Sending…
          </>
        ) : (
          <>
            <Send className="mr-2 size-4" /> {alreadySent ? "Re-send payment details" : "Send payment details"}
          </>
        )}
      </Button>
    </div>
  );
}

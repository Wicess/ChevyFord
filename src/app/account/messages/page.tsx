import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft } from "lucide-react";
import { SITE } from "@/lib/constants";
import { StaffOnlineLabel } from "@/components/chat/presence";
import { ChatConversation } from "@/components/chat/chat-conversation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Messages",
  robots: { index: false, follow: false },
};

/**
 * The customer's full-page conversation, inside their account — the "expand"
 * target from the floating chat widget. Same ChatConversation the widget uses,
 * just in a larger, focused frame. Works for guests too (the thread resolves by
 * the session cookie), so expanding never bounces anyone to a sign-in page.
 */
export default function AccountMessagesPage() {
  return (
    <div className="container pb-24 pt-5 md:py-8">
      <div className="mx-auto flex h-[calc(100svh-10rem)] min-h-[26rem] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[color:var(--c-line)] bg-[var(--c-panel)] text-[var(--c-ink)] shadow-soft-xl dark:text-white">
        {/* Header — identity + presence + a way back to the account. */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[color:var(--c-line-2)] bg-[var(--c-bg-2)] px-4 py-3 dark:border-white/8 dark:bg-[#0b0d11]">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="relative grid size-10 shrink-0 place-items-center">
              <Image
                src="/brand/amp-shield.webp"
                alt={SITE.shortName}
                fill
                sizes="40px"
                className="object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-bold uppercase leading-tight tracking-tight text-[var(--c-ink)]">
                {SITE.shortName} Messages
              </p>
              <StaffOnlineLabel className="text-[11px] text-[var(--c-ink-2)] dark:text-white/55" />
            </div>
          </div>
          <Link
            href="/account"
            aria-label="Back to account"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-[var(--c-ink-2)] transition-colors hover:bg-[var(--c-fill-2)] hover:text-[var(--c-ink)] dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <ChevronLeft className="size-4" /> Account
          </Link>
        </div>

        <ChatConversation active claimPanelOpen />
      </div>
    </div>
  );
}

import { cn } from "@/lib/utils";

/**
 * "Active now" dot — emerald with one slow breathing ring (ambient presence, so
 * it pulses rather than blinks). Ring drops under reduced-motion; colour alone
 * still carries the state.
 */
export function PresenceDot({ online = true, className }: { online?: boolean; className?: string }) {
  return (
    <span className={cn("relative inline-flex size-2 shrink-0", className)} aria-hidden>
      {online && (
        <span className="absolute inset-0 rounded-full bg-emerald-500 motion-safe:animate-pulse-ring" />
      )}
      <span className={cn("relative size-2 rounded-full", online ? "bg-emerald-500" : "bg-zinc-500")} />
    </span>
  );
}

/** "We're here" label — always-on by design (a constant, so it costs nothing). */
export function StaffOnlineLabel({
  text = "Online — replies fast",
  className,
}: {
  text?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex min-w-0 max-w-full items-center gap-1.5", className)}>
      <PresenceDot online />
      <span className="min-w-0 truncate">{text}</span>
    </span>
  );
}

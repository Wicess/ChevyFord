"use client";

import { Trash2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteAnnouncementAction, pushAnnouncementAction } from "@/app/admin/(panel)/announcements/actions";

/** Delete with a confirm guard so a stray click can't wipe an announcement. */
export function AnnouncementDeleteButton({ id, title }: { id: string; title: string }) {
  return (
    <form
      action={deleteAnnouncementAction}
      onSubmit={(e) => {
        if (!confirm(`Delete "${title}"? This cannot be undone.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="ghost" size="sm" className="gap-1.5 text-destructive hover:text-destructive">
        <Trash2 className="h-3.5 w-3.5" /> Delete
      </Button>
    </form>
  );
}

/** Broadcast-to-push button. Disabled when there are no subscribers. */
export function AnnouncementPushButton({
  id,
  disabled,
  label = "Send push",
}: {
  id: string;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <form
      action={pushAnnouncementAction}
      onSubmit={(e) => {
        if (!confirm("Send this as a push notification to all subscribers?")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="outline" size="sm" disabled={disabled} className="gap-1.5">
        <Send className="h-3.5 w-3.5" /> {label}
      </Button>
    </form>
  );
}

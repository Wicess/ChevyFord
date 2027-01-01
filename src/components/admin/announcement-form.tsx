"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { toast } from "sonner";
import { ImagePlus, Loader2, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadBlogImage } from "@/lib/blog-editor/upload-client";
import { LocalDateTimeInput } from "@/components/admin/local-datetime-input";
import { LinkTargetPicker, type LinkCategory, type LinkProduct } from "@/components/admin/link-target-picker";

export type AnnouncementInitial = {
  id?: string;
  title?: string;
  message?: string;
  content?: string | null;
  heroImageUrl?: string | null;
  link?: string | null;
  published?: boolean;
  scheduledAt?: string | null; // ISO instant; shown in the browser's local time
};

/**
 * Announcement editor (layout ported from WHAM): headline + body with live
 * character counts, a 16:9 hero picker that uploads straight to R2, a deep-link
 * picker (parts, categories, shop pages or a raw URL), schedule + publish, and
 * "Save & send push". Posts to the existing server actions, so it keeps
 * working the same way on the server.
 */
export function AnnouncementForm({
  action,
  initial,
  products,
  categories,
  canPush,
  subscribers,
}: {
  action: (fd: FormData) => Promise<void>;
  initial?: AnnouncementInitial;
  products: LinkProduct[];
  categories: LinkCategory[];
  canPush: boolean;
  subscribers: number;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [message, setMessage] = useState(initial?.message ?? "");
  const [heroImageUrl, setHeroImageUrl] = useState(initial?.heroImageUrl ?? "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [uploading, setUploading] = useState(false);

  async function uploadHero(file: File) {
    setUploading(true);
    try {
      setHeroImageUrl(await uploadBlogImage(file, { folder: "announcements" }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form
      action={action}
      onSubmit={(e) => {
        const push = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "push";
        if (push && !confirm(`Save, publish and send this as a push notification to ${subscribers.toLocaleString()} subscriber${subscribers === 1 ? "" : "s"}?`)) {
          e.preventDefault();
        }
      }}
      className="space-y-5 rounded-2xl border bg-card p-4 shadow-sm sm:p-6 lg:max-w-3xl"
    >
      <div>
        <Label htmlFor="ann-title">Title</Label>
        <Input
          id="ann-title"
          name="title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="C6 hood restock — ships this week"
          maxLength={140}
          className="mt-1.5"
        />
        <p className="mt-1 text-xs text-muted-foreground">Banner headline and push title. {title.length}/140</p>
      </div>

      <div>
        <Label htmlFor="ann-message">Message</Label>
        <Input
          id="ann-message"
          name="message"
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="OEM-fit carbon hoods back in stock — limited run."
          maxLength={140}
          className="mt-1.5"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Keep under ~120 characters so it isn&apos;t cut off on a phone. {message.length}/140
        </p>
      </div>

      <div>
        <Label>Hero image (big preview in the push + announcement page)</Label>
        <input
          id="ann-hero"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void uploadHero(f);
            e.target.value = "";
          }}
        />
        {heroImageUrl ? (
          <div className="relative mt-2 aspect-video overflow-hidden rounded-xl border bg-muted sm:max-w-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroImageUrl} alt="" className="size-full object-cover" />
            <button
              type="button"
              onClick={() => setHeroImageUrl("")}
              aria-label="Remove image"
              className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/70 text-white transition-colors hover:bg-black/90"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <label
            htmlFor="ann-hero"
            className="mt-2 grid aspect-video w-full cursor-pointer sm:max-w-md place-items-center rounded-xl border-2 border-dashed border-input bg-muted/40 p-6 text-center transition-colors hover:border-brand-torch/60 hover:bg-brand-torch/5"
          >
            {uploading ? (
              <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Uploading…
              </span>
            ) : (
              <span className="flex flex-col items-center gap-1 text-xs font-semibold text-muted-foreground">
                <ImagePlus className="size-5" />
                Tap to upload
              </span>
            )}
          </label>
        )}
        <p className="mt-1 text-[11px] text-muted-foreground">The app icon is used automatically as the notification badge.</p>
      </div>

      <div>
        <Label>Deep link (where a tap opens)</Label>
        <div className="mt-2">
          <LinkTargetPicker value={link} products={products} categories={categories} onChange={setLink} />
        </div>
      </div>

      <div>
        <Label htmlFor="ann-content">Long-form content (optional)</Label>
        <textarea
          id="ann-content"
          name="content"
          rows={4}
          defaultValue={initial?.content ?? ""}
          className="mt-2 w-full rounded-md border border-input bg-background p-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-torch/30 sm:text-sm"
          placeholder="Full announcement body — shown on the public announcement page."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="ann-schedule">Schedule (optional)</Label>
          <div className="mt-1.5">
            <LocalDateTimeInput id="ann-schedule" name="scheduledAt" defaultValue={initial?.scheduledAt} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm sm:items-end sm:pb-2">
          <input
            type="checkbox"
            name="published"
            defaultChecked={initial?.published ?? false}
            className="size-4 accent-[hsl(var(--primary))]"
          />
          Published (banner shows on the site)
        </label>
      </div>

      {/* Hidden fields last, so space-y doesn't pad the top of the card. */}
      {initial?.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="heroImageUrl" value={heroImageUrl} />
      <input type="hidden" name="link" value={link} />
      <Actions isNew={!initial?.id} canPush={canPush && subscribers > 0} busy={uploading} />
    </form>
  );
}

function Actions({ isNew, canPush, busy }: { isNew: boolean; canPush: boolean; busy: boolean }) {
  const { pending, data } = useFormStatus();
  const pushing = pending && data?.get("then") === "push";
  return (
    <div className="flex flex-wrap items-center gap-3 border-t pt-5">
      <Button type="submit" name="then" value="save" disabled={pending || busy} variant={canPush ? "outline" : "default"}>
        {pending && !pushing ? <Loader2 className="size-4 animate-spin" /> : null}
        {isNew ? "Save" : "Save changes"}
      </Button>
      {canPush ? (
        <Button type="submit" name="then" value="push" disabled={pending || busy}>
          {pushing ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          {pushing ? "Sending…" : "Save & send push"}
        </Button>
      ) : null}
      <Button asChild variant="ghost">
        <Link href="/admin/announcements">Cancel</Link>
      </Button>
    </div>
  );
}

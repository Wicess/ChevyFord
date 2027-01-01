"use client";

import * as React from "react";
import Image from "next/image";
import { ImageOff, Play } from "lucide-react";
import { cn } from "@/lib/utils";

type Img = { url: string; alt: string | null };

export function PartGallery({
  images,
  name,
  videoUrl,
}: {
  images: Img[];
  name: string;
  /** Optional part video — shown as the last gallery item (WHAM pattern). */
  videoUrl?: string | null;
}) {
  const [active, setActive] = React.useState(0);
  const count = images.length + (videoUrl ? 1 : 0);

  if (count === 0) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-sm border border-border bg-muted text-muted-foreground">
        <ImageOff className="h-10 w-10" />
      </div>
    );
  }

  const idx = Math.min(active, count - 1);
  const showVideo = !!videoUrl && idx === images.length;
  const main = showVideo ? null : images[idx];

  return (
    <div className="flex flex-col gap-2.5 max-md:-mx-4">
      {/* On mobile the image IS the card: full-bleed, borderless, no rounding. */}
      <div className="group relative aspect-square overflow-hidden border border-border bg-[radial-gradient(120%_90%_at_50%_12%,var(--c-panel-2),var(--c-panel-3))] max-md:border-x-0 md:rounded-sm">
        {main ? (
          <Image
            key={main.url}
            src={main.url}
            alt={main.alt ?? name}
            fill
            priority
            sizes="(max-width:1024px) 100vw, 560px"
            className="animate-fade-in object-contain p-3 max-md:p-5"
          />
        ) : (
          <video
            key={videoUrl!}
            src={videoUrl!}
            controls
            playsInline
            autoPlay
            muted
            preload="metadata"
            className="absolute inset-0 h-full w-full animate-fade-in bg-black object-contain"
            aria-label={`${name} video`}
          />
        )}
      </div>

      {count > 1 && (
        <div className="grid grid-cols-5 gap-2 max-md:px-4 sm:grid-cols-6 lg:grid-cols-7">
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setActive(i)}
              className={cn(
                "relative aspect-square overflow-hidden rounded-sm border bg-[var(--c-panel-2)] transition-colors",
                i === idx ? "border-foreground ring-1 ring-foreground" : "border-border hover:border-foreground/50",
              )}
              aria-label={`View image ${i + 1}`}
              aria-current={i === idx}
            >
              <Image
                src={img.url}
                alt={img.alt ?? `${name} thumbnail ${i + 1}`}
                fill
                sizes="80px"
                className="object-cover"
              />
            </button>
          ))}
          {videoUrl && (
            <button
              type="button"
              onClick={() => setActive(images.length)}
              className={cn(
                "relative grid aspect-square place-items-center overflow-hidden rounded-sm border bg-brand-carbon text-white transition-colors",
                showVideo ? "border-foreground ring-1 ring-foreground" : "border-border hover:border-foreground/50",
              )}
              aria-label="Play video"
              aria-current={showVideo}
            >
              <Play className="size-5 fill-current" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

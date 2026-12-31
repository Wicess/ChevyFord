"use client";

import * as React from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

type Img = { url: string; alt: string | null };

export function PartGallery({ images, name }: { images: Img[]; name: string }) {
  const [active, setActive] = React.useState(0);

  if (images.length === 0) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-sm border border-border bg-muted text-muted-foreground">
        <ImageOff className="h-10 w-10" />
      </div>
    );
  }

  const main = images[Math.min(active, images.length - 1)];

  return (
    <div className="flex flex-col gap-2.5 max-md:-mx-4">
      {/* On mobile the image IS the card: full-bleed, borderless, no rounding. */}
      <div className="group relative aspect-square overflow-hidden border border-border bg-[radial-gradient(120%_90%_at_50%_12%,var(--c-panel-2),var(--c-panel-3))] max-md:border-x-0 md:rounded-sm">
        <Image
          key={main.url}
          src={main.url}
          alt={main.alt ?? name}
          fill
          priority
          sizes="(max-width:1024px) 100vw, 560px"
          className="animate-fade-in object-contain p-3 max-md:p-5"
        />
      </div>

      {images.length > 1 && (
        <div className="grid grid-cols-5 gap-2 max-md:px-4 sm:grid-cols-6 lg:grid-cols-7">
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setActive(i)}
              className={cn(
                "relative aspect-square overflow-hidden rounded-sm border bg-[var(--c-panel-2)] transition-colors",
                i === active ? "border-foreground ring-1 ring-foreground" : "border-border hover:border-foreground/50",
              )}
              aria-label={`View image ${i + 1}`}
              aria-current={i === active}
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
        </div>
      )}
    </div>
  );
}

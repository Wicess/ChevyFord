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
      <div className="flex aspect-square w-full items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
        <ImageOff className="h-10 w-10" />
      </div>
    );
  }

  const main = images[Math.min(active, images.length - 1)];

  return (
    <div className="flex flex-col gap-3">
      <div className="img-sheen group relative aspect-square overflow-hidden rounded-xl border border-border bg-gradient-to-br from-muted to-secondary">
        <Image
          key={main.url}
          src={main.url}
          alt={main.alt ?? name}
          fill
          priority
          sizes="(max-width:1024px) 100vw, 460px"
          className="animate-fade-in object-contain p-2 transition-transform duration-500 ease-smooth group-hover:scale-105"
        />
      </div>

      {images.length > 1 && (
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setActive(i)}
              className={cn(
                "relative aspect-square overflow-hidden rounded-md border bg-muted transition-colors",
                i === active ? "border-primary ring-1 ring-primary" : "border-border hover:border-primary/50",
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

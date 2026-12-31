import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

async function load(id: string) {
  return db.announcement.findFirst({
    where: { id, published: true },
    select: {
      id: true,
      title: true,
      message: true,
      content: true,
      heroImageUrl: true,
      link: true,
      createdAt: true,
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const a = await load(id);
  if (!a) return { title: "Announcement" };
  return {
    title: a.title,
    description: a.message,
    robots: { index: false }, // transient promos shouldn't accrue thin indexed pages
  };
}

export default async function AnnouncementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await load(id);
  if (!a) notFound();

  // Attribute the open (push click-through) without blocking the response.
  after(async () => {
    try {
      await db.$transaction(async (tx) => {
        await tx.announcement.update({ where: { id: a.id }, data: { clickCount: { increment: 1 } } });
        await tx.notificationClick.create({ data: { announcementId: a.id } });
      });
    } catch {
      /* best-effort analytics */
    }
  });

  return (
    <div className="container max-w-3xl py-10 sm:py-16">
      <h1 className="font-display text-3xl uppercase tracking-wide sm:text-4xl">{a.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{a.createdAt.toLocaleDateString()}</p>

      {a.heroImageUrl ? (
        <div className="mt-6 overflow-hidden rounded-xl border">
          <Image
            src={a.heroImageUrl}
            alt={a.title}
            width={1200}
            height={630}
            unoptimized
            className="h-auto w-full object-cover"
          />
        </div>
      ) : null}

      <p className="mt-6 text-lg">{a.message}</p>

      {a.content ? (
        <div className="mt-4 whitespace-pre-wrap text-base leading-relaxed text-muted-foreground">{a.content}</div>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        {a.link ? (
          <Button asChild>
            <Link href={a.link}>Shop the drop</Link>
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <Link href="/parts">Browse all parts</Link>
        </Button>
      </div>
    </div>
  );
}

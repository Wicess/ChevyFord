import { Send } from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { countryName } from "@/lib/country-names";
import { formatPrice } from "@/lib/utils";
import { blastProgressFor } from "@/lib/email-blast";
import { EmailBlastComposer, type ComposerPart, type ComposerSubscriber } from "@/components/admin/email-blast-composer";
import { EmailBlastCampaigns, type CampaignRow } from "@/components/admin/email-blast-campaigns";

export const dynamic = "force-dynamic";

/** Layout ported from WHAM's Email Blast: composer + live preview, then the
 *  shift campaigns with progress and Brevo delivery verification. */
export default async function EmailBlastPage() {
  const admin = await requirePath("/admin/email-blast");

  const [partRows, subRows, blasts] = await Promise.all([
    db.part.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        priceCents: true,
        images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        category: { select: { name: true } },
      },
    }),
    db.newsletterSubscriber.findMany({
      where: { active: true },
      orderBy: { createdAt: "desc" },
      select: { email: true, ipCity: true, ipRegion: true, ipCountry: true },
    }),
    db.emailBlast.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, subject: true, heading: true, status: true, shiftSize: true, createdAt: true, partId: true },
    }),
  ]);

  const parts: ComposerPart[] = partRows.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    imageUrl: p.images[0]?.url ?? null,
    priceText: p.priceCents > 0 ? formatPrice(p.priceCents) : null,
    categoryName: p.category?.name ?? null,
  }));
  const subscribers: ComposerSubscriber[] = subRows.map((s) => {
    const loc = [s.ipCity, s.ipRegion, s.ipCountry ? countryName(s.ipCountry) : null].filter(Boolean).join(", ");
    return { email: s.email, location: loc || null };
  });

  const progress = await blastProgressFor(blasts.map((b) => b.id));
  const partName = new Map(parts.map((p) => [p.id, p.name]));
  const rows: CampaignRow[] = blasts.map((b) => ({
    id: b.id,
    subject: b.subject,
    heading: b.heading,
    status: b.status,
    shiftSize: b.shiftSize,
    createdAt: b.createdAt.toISOString(),
    partName: b.partId ? partName.get(b.partId) ?? null : null,
    progress: progress.get(b.id)!,
  }));

  const brevoReady = Boolean(env.BREVO_API_KEY);

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Send className="size-6 text-brand-torch" /> Email Blast
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Pick a part, write your pitch, and send it to your {subscribers.length.toLocaleString()} active subscriber
          {subscribers.length === 1 ? "" : "s"} in daily shifts over Brevo — or to the ones you choose. Then verify
          what was actually delivered: sent isn&apos;t delivered.
        </p>
      </div>

      {!brevoReady ? (
        <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
          Brevo isn&apos;t configured — you can compose and preview, but sending is off until BREVO_API_KEY and a verified
          sender are set.
        </p>
      ) : null}

      <EmailBlastComposer parts={parts} subscribers={subscribers} adminEmail={admin.email} brevoReady={brevoReady} />

      <section className="space-y-3 border-t pt-6">
        <h2 className="text-lg font-semibold">Campaigns</h2>
        <EmailBlastCampaigns rows={rows} brevoReady={brevoReady} />
      </section>
    </div>
  );
}

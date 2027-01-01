import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

async function unsubscribeAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (email) {
    await db.newsletterSubscriber.updateMany({ where: { email }, data: { active: false, unsubscribedAt: new Date() } });
    revalidatePath("/admin/newsletter");
  }
  redirect("/unsubscribe?done=1");
}

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; done?: string }>;
}) {
  const { email = "", done } = await searchParams;

  return (
    <div className="container flex min-h-[60vh] max-w-md flex-col items-center justify-center py-16 text-center">
      {done ? (
        <>
          <h1 className="font-display text-2xl uppercase tracking-wide">You’re unsubscribed</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            You won’t receive marketing emails from us anymore. Order and payment emails still go through.
          </p>
        </>
      ) : (
        <>
          <h1 className="font-display text-2xl uppercase tracking-wide">Unsubscribe</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {email ? (
              <>Stop marketing emails to <strong>{email}</strong>?</>
            ) : (
              "We couldn’t read your email from the link."
            )}
          </p>
          {email ? (
            <form action={unsubscribeAction} className="mt-6">
              <input type="hidden" name="email" value={email} />
              <Button type="submit">Confirm unsubscribe</Button>
            </form>
          ) : null}
        </>
      )}
    </div>
  );
}

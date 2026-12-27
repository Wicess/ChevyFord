import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/constants";
import { TrustPage } from "@/components/legal/trust-page";

export const metadata: Metadata = pageMeta({
  title: "About — Specialist Chevrolet & Ford Parts, Verified Fitment",
  description:
    "American Muscle Parts Direct is an independent specialist in road-tested Chevrolet and Ford parts — Corvette, Camaro, Silverado, Mustang, F-150 and more — with verified fitment and fast shipping to all 50 states.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <TrustPage
      title="About AMP Direct"
      intro="An independent specialist in road-tested Chevrolet and Ford parts — built around getting the fitment right the first time."
    >
      <p>
        {SITE.name} focuses on two American performance and work-vehicle families: Chevrolet (including
        the Corvette and Camaro) and Ford (including the Mustang and F-150). We don&apos;t try to stock
        everything for everyone — we curate quality, road-tested parts for the vehicles enthusiasts and
        owners actually drive, and we verify how each one fits.
      </p>

      <h2>Fitment first</h2>
      <p>
        Buying the wrong part is the most frustrating thing in this hobby. Every part we list carries
        verified fitment by year, make and model — and, where it matters, engine and trim — so you can
        confirm it fits before you buy. Use the vehicle selector to filter the whole catalog to parts for
        your exact car or truck.
      </p>

      <h2>Quality you can trust</h2>
      <p>
        We sell premium, road-tested parts and stand behind them with a straightforward return and
        warranty process. Orders ship with tracking to all 50 states.
      </p>

      <h2>Independent &amp; honest</h2>
      <p>
        We&apos;re an independent retailer — not affiliated with, sponsored by, or endorsed by General
        Motors or Ford. We use vehicle names only to tell you what a part fits.
      </p>

      <p>
        Looking for something specific? <Link href="/contact">Get in touch</Link> or{" "}
        <Link href="/fitment">find parts for your vehicle</Link>.
      </p>
    </TrustPage>
  );
}

import type { Metadata } from "next";
import { listGenerationSummaries } from "@/lib/fitment-pages";
import { MarqueLandingView } from "@/components/catalog/marque-landing";
import { pageMeta } from "@/lib/seo";

const INTRO =
  "Shop Chevrolet Corvette parts by generation, C1 through the mid-engine C8. Every part is matched to the exact years it fits — from solid-axle restoration hardware to LS and LT drivetrain upgrades — and ships to all 50 states.";

export const metadata: Metadata = pageMeta({
  title: "Corvette Parts by Generation (C1–C8)",
  description: INTRO,
  path: "/corvette",
});

export default async function CorvetteLandingPage() {
  const generations = await listGenerationSummaries("corvette");
  return (
    <MarqueLandingView
      marque="corvette"
      title="Corvette Parts"
      intro={INTRO}
      generations={generations}
    />
  );
}

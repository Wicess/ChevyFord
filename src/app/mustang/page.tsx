import type { Metadata } from "next";
import { listGenerationSummaries } from "@/lib/fitment-pages";
import { MarqueLandingView } from "@/components/catalog/marque-landing";

const INTRO =
  "Shop Ford Mustang parts by generation, from the classic 1964½–1973 cars through Fox-body, SN95, S197, S550 and the latest S650. Every part is matched to the exact years it fits — restoration, Coyote and EcoBoost — and ships to all 50 states.";

export const metadata: Metadata = {
  title: "Mustang Parts by Generation (Classic to S650)",
  description: INTRO,
  alternates: { canonical: "/mustang" },
};

export default async function MustangLandingPage() {
  const generations = await listGenerationSummaries("mustang");
  return (
    <MarqueLandingView
      marque="mustang"
      title="Mustang Parts"
      intro={INTRO}
      generations={generations}
    />
  );
}

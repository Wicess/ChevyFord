import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { listGenerationSummaries } from "@/lib/fitment-pages";
import { AboutView } from "@/components/about/about-view";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbSchema } from "@/lib/schema";

export const metadata: Metadata = pageMeta({
  title: "About — Specialist Chevrolet & Ford Parts, Verified Fitment",
  description:
    "American Muscle Parts Direct is an independent specialist in road-tested Chevrolet and Ford parts — Corvette, Camaro, Silverado, Mustang, F-150 and more — with verified fitment and fast shipping to all 50 states.",
  path: "/about",
});

export const revalidate = 3600;

export default async function AboutPage() {
  const [corvetteGens, mustangGens] = await Promise.all([
    listGenerationSummaries("corvette"),
    listGenerationSummaries("mustang"),
  ]);

  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "About", path: "/about" },
        ])}
      />
      <AboutView corvetteGens={corvetteGens} mustangGens={mustangGens} />
    </>
  );
}

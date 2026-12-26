import { SITE } from "@/lib/constants";

/**
 * Temporary landing placeholder (Step 1 scaffold). The real premium homepage —
 * hero, YMM fitment selector, featured categories, trust row — lands in the
 * storefront phase (Steps 5–8).
 */
export default function HomePage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-carbon-gradient px-6 text-center text-brand-silver">
      <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] [background-size:44px_44px]" />
      <div className="relative z-10 animate-fade-in">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.4em] text-brand-torch-bright">
          Chevrolet · Ford · Verified Fitment
        </p>
        <h1 className="font-display text-display-lg font-semibold uppercase tracking-tight text-white">
          {SITE.name}
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-balance text-base leading-relaxed text-brand-chrome">
          {SITE.description}
        </p>
        <p className="mt-10 font-mono text-[11px] uppercase tracking-[0.3em] text-brand-steel-light">
          Site under construction — premium storefront in progress
        </p>
      </div>
    </main>
  );
}

import { cn } from "@/lib/utils";

/**
 * The storefront's shared page masthead — mirrors the landing page's section
 * language (torch kicker + chrome display headline + torch hairline) so every
 * interior page reads as one system. Fully theme-aware (tokens + primary), so
 * it looks right in both the default dark and the premium light theme.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  align = "left",
  className,
  children,
  aside,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
  children?: React.ReactNode;
  /** Optional right-column slot. When set, the header becomes a two-column
   *  layout (text left, aside right) on large screens — used to fill the
   *  masthead's empty right half with a purposeful control (e.g. search). */
  aside?: React.ReactNode;
}) {
  const centered = align === "center";
  const headline = (
    <>
      {eyebrow && (
        <p
          className={cn(
            // Mobile drops the red kicker entirely (looked AI-templated); it
            // stays on md+ where the editorial rhythm wants it.
            "mb-3 hidden items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-primary md:inline-flex",
            centered && "justify-center",
          )}
        >
          <span className="h-px w-6 bg-primary/60" />
          {eyebrow}
          {centered && <span className="h-px w-6 bg-primary/60" />}
        </p>
      )}
      <h1 className="rise font-display text-[clamp(2rem,8.5vw,2.75rem)] font-bold uppercase leading-[0.95] tracking-tight text-foreground [text-wrap:balance] md:text-display-md">
        {title}
      </h1>
      <span
        className={cn(
          // Mobile: a short centered torch bar under the (centered) title.
          "mt-4 block h-[3px] w-16 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent",
          "md:mx-0 md:h-px md:w-full md:max-w-[34rem] md:rounded-none md:from-primary/60 md:via-border md:to-transparent",
          "mx-auto",
          centered && "md:mx-auto md:from-transparent md:via-primary/60 md:to-transparent",
        )}
      />
      {description && (
        <p
          className={cn(
            "mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground max-md:text-justify md:text-[0.95rem]",
            "mx-auto md:mx-0",
            centered && "md:mx-auto",
          )}
        >
          {description}
        </p>
      )}
      {children}
    </>
  );

  return (
    <header className={cn("relative max-md:text-center", centered && "text-center", className)}>
      {aside ? (
        <div className="grid gap-x-10 gap-y-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="min-w-0">{headline}</div>
          <div className="min-w-0">{aside}</div>
        </div>
      ) : (
        headline
      )}
    </header>
  );
}

/**
 * In-page section heading with the same torch-kicker rhythm, for the sub
 * sections of a page (description, specs, fitment, reviews, related …).
 */
export function SectionHeading({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2
      className={cn(
        "flex items-center gap-3 font-display text-xl font-bold uppercase tracking-tight text-foreground",
        className,
      )}
    >
      <span className="h-5 w-1 rounded-full bg-primary" aria-hidden />
      {children}
    </h2>
  );
}

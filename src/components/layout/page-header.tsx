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
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
  children?: React.ReactNode;
}) {
  const centered = align === "center";
  return (
    <header className={cn("relative", centered && "text-center", className)}>
      {eyebrow && (
        <p
          className={cn(
            "mb-3 inline-flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-primary",
            centered && "justify-center",
          )}
        >
          <span className="h-px w-6 bg-primary/60" />
          {eyebrow}
          {centered && <span className="h-px w-6 bg-primary/60" />}
        </p>
      )}
      <h1 className="font-display text-display-md font-bold uppercase leading-[0.95] tracking-tight text-foreground [text-wrap:balance]">
        {title}
      </h1>
      <span
        className={cn(
          "mt-4 block h-px w-full max-w-[34rem] bg-gradient-to-r from-primary/60 via-border to-transparent",
          centered && "mx-auto from-transparent via-primary/60 to-transparent",
        )}
      />
      {description && (
        <p
          className={cn(
            "mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-[0.95rem]",
            centered && "mx-auto",
          )}
        >
          {description}
        </p>
      )}
      {children}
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

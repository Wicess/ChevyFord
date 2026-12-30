import Link from "next/link";
import type { LinkItem } from "@/lib/part-links";

/**
 * Restrained link list used across the mesh: a hairline rule, a small uppercase tracking heading
 * with a tiny brand-red mark, and plain descriptive links (fitment as muted detail).
 * Renders nothing for an empty list.
 */
export function LinkBlock({
  heading,
  items,
  more,
  as: Tag = "h2",
  columns = false,
}: {
  heading: string;
  items: LinkItem[];
  more?: LinkItem;
  as?: "h2" | "h3";
  columns?: boolean;
}) {
  if (!items.length && !more) return null;
  return (
    <section className="border-t border-border pt-5">
      <Tag className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground">
        <span aria-hidden className="h-1.5 w-1.5 bg-primary" />
        {heading}
      </Tag>
      {items.length > 0 && (
        <ul className={columns ? "mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2" : "mt-3 space-y-2"}>
          {items.map((it) => (
            <li key={it.href} className="text-sm leading-snug">
              <Link href={it.href} className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline">
                {it.label}
              </Link>
              {it.detail && <span className="ml-2 text-xs text-muted-foreground">{it.detail}</span>}
            </li>
          ))}
        </ul>
      )}
      {more && (
        <p className="mt-3 text-sm">
          <Link href={more.href} className="font-medium text-primary underline-offset-4 hover:underline">
            {more.label} →
          </Link>
        </p>
      )}
    </section>
  );
}

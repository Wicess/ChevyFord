import type { PartContent } from "@/lib/part-content";

/**
 * Researched part content, rendered as plain crawlable HTML (no client JS, nothing collapsed):
 * answer-first summary, overview, uses, key facts, fitment, installation, buying guide, FAQ and
 * references. Classic and restrained: hairline rules, small uppercase headings, a tiny brand-red
 * mark. The page H1 is owned by the product page; everything here is H2 / H3.
 * Renders nothing without content.
 */

const DIFFICULTY: Record<string, string> = {
  "bolt-on": "Bolt-on",
  moderate: "Moderate",
  professional: "Professional installation recommended",
};

function Heading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground">
      <span aria-hidden className="h-1.5 w-1.5 bg-primary" />
      {children}
    </h2>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-border pt-5">
      <Heading id={id}>{title}</Heading>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function PartContentSections({ partName, content }: { partName: string; content: PartContent | null }) {
  if (!content) return null;
  const { summary, overview, uses, keyFacts, fitmentNotes, installation, buyingGuide, faqs, sources } = content;
  const p = "text-sm leading-relaxed text-muted-foreground max-md:text-justify md:text-[0.95rem]";

  return (
    <div className="space-y-7" data-part-content aria-label={`About ${partName}`}>
      {/* Answer-first: the quotable block. */}
      <section aria-labelledby="pc-summary">
        <Heading id="pc-summary">In short</Heading>
        <p className="mt-3 max-w-prose text-base leading-relaxed text-foreground max-md:text-justify md:text-[1.05rem]">{summary}</p>
      </section>

      <Section id="pc-overview" title="Overview">
        <div className="max-w-prose space-y-3">
          {overview.map((para, i) => (
            <p key={i} className={p}>{para}</p>
          ))}
        </div>
      </Section>

      {uses.length > 0 && (
        <Section id="pc-uses" title="What it is used for">
          <ul className="max-w-prose list-disc space-y-1.5 pl-5 marker:text-primary/70">
            {uses.map((u, i) => (
              <li key={i} className={p}>{u}</li>
            ))}
          </ul>
        </Section>
      )}

      {keyFacts.length > 0 && (
        <Section id="pc-facts" title="Key facts">
          <dl className="max-w-xl divide-y divide-border border-y border-border text-sm">
            {keyFacts.map((f, i) => (
              <div key={i} className="grid grid-cols-[minmax(7rem,2fr)_3fr] gap-4 py-2">
                <dt className="text-muted-foreground">{f.label}</dt>
                <dd className="text-foreground">{f.value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {fitmentNotes && (
        <Section id="pc-fitment" title="Fitment notes">
          <p className={`max-w-prose ${p}`}>{fitmentNotes}</p>
        </Section>
      )}

      {installation && (installation.notes.length > 0 || installation.difficulty || !!installation.toolsAndHardware?.length) && (
        <Section id="pc-install" title="Installation">
          {installation.difficulty && (
            <p className="text-sm text-foreground">
              <span className="text-muted-foreground">Difficulty: </span>
              {DIFFICULTY[installation.difficulty]}
            </p>
          )}
          {installation.notes.length > 0 && (
            <ul className="mt-2 max-w-prose list-disc space-y-1.5 pl-5 marker:text-primary/70">
              {installation.notes.map((n, i) => (
                <li key={i} className={p}>{n}</li>
              ))}
            </ul>
          )}
          {installation.toolsAndHardware && installation.toolsAndHardware.length > 0 && (
            <>
              <h3 className="mt-4 text-sm font-semibold text-foreground">Tools and hardware</h3>
              <ul className="mt-1.5 max-w-prose list-disc space-y-1 pl-5 marker:text-primary/70">
                {installation.toolsAndHardware.map((t, i) => (
                  <li key={i} className={p}>{t}</li>
                ))}
              </ul>
            </>
          )}
        </Section>
      )}

      {buyingGuide && buyingGuide.length > 0 && (
        <Section id="pc-buying" title="Buying guide">
          <div className="max-w-prose space-y-3">
            {buyingGuide.map((b, i) => (
              <p key={i} className={p}>{b}</p>
            ))}
          </div>
        </Section>
      )}

      {faqs.length > 0 && (
        <Section id="pc-faq" title="Frequently asked questions">
          <div className="max-w-prose divide-y divide-border border-y border-border">
            {faqs.map((f, i) => (
              <details key={i} open={i === 0} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-semibold leading-snug text-foreground transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
                  <h3 className="text-sm font-semibold leading-snug">{f.question}</h3>
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-out group-open:rotate-180"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </summary>
                <p className={`pb-3 ${p}`}>{f.answer}</p>
              </details>
            ))}
          </div>
        </Section>
      )}

      {sources.length > 0 && (
        <Section id="pc-refs" title="References">
          <ul className="space-y-1 text-xs text-muted-foreground">
            {sources.map((s, i) => (
              <li key={i}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-foreground hover:underline">
                  {s.label}
                </a>
                <span className="ml-1.5 opacity-70">({host(s.url)})</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

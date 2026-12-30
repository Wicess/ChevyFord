import type { PartContent } from "@/lib/part-content";

/** Everything the engine knows about a part: the seller's own listing. Base truth for THIS item. */
export type PartInput = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  mpn: string | null;
  oemPartNumber: string | null;
  condition: "NEW" | "OEM" | "REMANUFACTURED" | "USED";
  category: string | null;
  categorySlug: string | null;
  offRoadOnly: boolean;
  carbEo: string | null;
  shortDescription: string | null;
  description: string | null;
  specs: unknown;
  installNotes: string | null;
  warranty: string | null;
  imageCount: number;
  fitments: FitmentInput[];
};

export type FitmentInput = {
  make: string;
  model: string;
  year: number;
  generation: string | null;
  trim: string | null;
  engine: string | null;
  notes: string | null;
};

export type Source = { label: string; url: string };

export type Research = {
  /** Plain-text notes, one fact per line, each ending with the URL it came from. */
  notes: string;
  /** Only addresses the search tool actually returned. */
  sources: Source[];
};

export type GenerationStatus =
  | { status: "researched"; sources: number; retried: boolean }
  | { status: "template"; reason: string }
  | { status: "skipped"; reason: "owner-content" | "in-flight" | "kept-existing" | "no-change" | "template-not-published" }
  | { status: "not-found" }
  | { status: "error"; message: string };

export type Gated = { ok: true; content: PartContent } | { ok: false; problems: string[] };

/**
 * The slice of the Anthropic SDK the engine uses. Injected so the research/write path is
 * unit-testable with a fake; the real `Anthropic` client satisfies it structurally.
 */
export type LlmClient = {
  messages: {
    create(params: any): Promise<{ content: any[]; stop_reason?: string | null }>;
  };
};

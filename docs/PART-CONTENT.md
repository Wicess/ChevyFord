# Part content: the writing standard

Every part page carries researched content (`Part.content`, contract in `src/lib/part-content.ts`).
This is the bar for anyone or anything that writes it: the automatic writer, a Claude agent, the owner.

## Goal
A page a buyer, Google, Bing and an AI answer engine can all trust and quote. The business lives on
organic search, so each page must be the most useful, specific, honest page on the web for that part.

## What a part page contains (and what to research)
1. **summary** (answer-first, 40 to 60 words): what the part is, which vehicles, the one thing a buyer needs.
2. **overview** (2 to 4 short paragraphs): what the part is and does, the product line / brand context,
   what makes this version different (finish, size, generation), factory vs aftermarket.
3. **uses**: real situations it serves (replacement of worn part, upgrade, restoration, track day, etc).
4. **keyFacts**: label/value pairs that are TRUE: brand, part type, material, finish, position
   (front/rear/driver), included hardware, condition, part numbers (OEM/MPN) that the listing gives.
5. **fitmentNotes**: generations/years/trims, what to check (VIN, trim, option codes), known variants.
6. **installation**: difficulty and notes ONLY if a source or the listing states them.
7. **buyingGuide**: what to inspect, what is and is not included, used-part notes from the listing only.
8. **faqs** (5 to 8): the questions people actually type ("Will this fit my 2008 Z06?", "Is this OEM?",
   "Do I need a tune?"). Each answer 25 to 70 words, direct, standalone.
9. **seo**: metaTitle (<=62 chars, leads with the part and fitment), metaDescription (<=158), keywords.
10. **linkTopics**: guide/blog subjects and neighbouring part types a link could be built from.
11. **sources**: the pages the facts came from (maker, reputable forums/retailers, parts catalogues).

## Research method
- Search the exact part: brand + product line + part number + generation. Prefer the maker's own site,
  GM/Ford parts catalogues, established retailers, and long-standing enthusiast references.
- Cross-check any number or compatibility claim with a second source. If sources disagree, say less.
- Record every URL you rely on in `sources`. Do not cite a page you did not open or get from a search.
- Read the listing (`description`, `specs`, `fitments`): it is the seller's own data and the base truth
  for THIS item (condition, mileage, what is included). Never contradict it, never upgrade it.

## Hard rules (a violation is a defect)
- **No claim the data cannot support.** No horsepower/torque/mpg/dyno numbers, no "gains", no "best",
  "perfect", "guaranteed", "like new", "OEM quality" unless the maker publishes it and it is in `sources`,
  or the listing says it. No invented part numbers, years, dimensions or compatibility.
- **Nominative fair use.** Write "Fits the 2006-2013 Corvette C6 Z06" / "Compatible with". Never
  "official", "authorized", "endorsed", "licensed", and never imply GM/Ford/Chevrolet affiliation.
- **Used / one-off items** are described from the listing: mileage, condition, what is included. If the
  listing is silent, say nothing about it.
- **Compliance.** If `offRoadOnly` or `carbEo` applies, say so plainly. We ship to all 50 states: never
  write "does not ship to" copy.
- **Price never appears in copy** (it lives in the price field).
- No first person, no marketplace noise, no keyword stuffing, no filler. Unique wording per part:
  two pages must never share paragraphs.
- Write like an experienced parts counter specialist: plain, specific, useful. No hype, no emojis.
- American English. Numbers as digits. Years as 2006-2013 with an en dash.

## Checks before a file is accepted
`pnpm tsx scripts/validate-part-content.ts <file-or-dir>` runs the schema, the unsupported-claims gate,
word-count bands, duplicate-paragraph detection and a source check.

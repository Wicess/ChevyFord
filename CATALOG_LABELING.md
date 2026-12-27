# Catalog Labeling — Punch List & Standards

Working reference for labeling the 64 live parts in `/admin/parts`. Copy is already
cleaned (titles, brands, short + long descriptions — no prices, no VINs, no scraped
junk). What remains is **accuracy and completeness** work that only you can confirm,
because it depends on the physical part and on business/legal judgment.

Order of priority: **1 (must-fix) → 2 (gaps) → 3 (standard) → 4 (compliance)**.

---

## 1. Must-fix before launch — per-part complaints

These are wrong or unverifiable from the source data. Each would mislead a buyer or
break a vehicle page if left as-is.

| Part | Complaint | Recommendation |
|---|---|---|
| **"2017 C7" (`2017-c7-still-in-perfect-shape`)** | Source names **no part type at all** — only "metallic black, like-new, fits 14-19". Title is a placeholder. | Identify the actual part from the photos and retitle it (`year make model gen part`). If you can't tell, hide it. |
| **"1) OEM taillights w/" (`1-oem-taillights-w`)** | The source was **two different offers in one listing**: OEM taillights + bezels, *and* separate brand-new C8-style taillights (no cover/reverse light). It's now a single product. | Split into **two products**, or keep one and delete the other offer. Set the right price/condition/images on each. |
| **"2018+ C7 competition seats" (`brand-new-2018-c7-...`)** | **Year conflict**: title says 2018+, fitment rows say 2014–2017. Source says 2018+ harness "can still work with 2014–2017". | Decide the fitment story: set the correct year range and, if it's cross-compatible, say so in `installNotes` rather than in the year range. |
| **14–17 competition seats (`a-pair-of-14-17-...`)** | **No fitment rows** → will not appear on any vehicle/generation page. | Add fitment: Chevrolet Corvette C7, 2014–2017. |
| **Aristo Sport wheels (`...aristo-sport-14-3pc-wheels`)** | **No fitment rows**; also the "14" in the name is ambiguous (model? size?). Source says 5×120, built for Corvette (fits C6/C7). | Add fitment (Corvette C6/C7) and confirm what "14" means; fix or drop it. |
| **Steeda S550 suspension (`...steeda-suspension-...`)** | Scraped data contained **"1 BENT"** — one strut may be bent. Currently condition = Used, no defect noted. | Inspect. If a component is bent, disclose it in `installNotes`/description or don't sell it as a usable set. |
| **C7 Z51 gold wheels (`c7-251-corvette-wheels-19-20-gold`)** | "**251**" was dropped from the title as ambiguous — almost certainly a typo for **Z51**. | Confirm it's Z51 and add it back to the title + fitment trim. |
| **Two front bumper covers** (`14-19-...c7-z06`, `...z06-oem-front`) | Resolved from their descriptions (both C7 Z06 front bumper covers). | Just confirm condition: one is "New OEM", one has a carbon-fiber splitter. |

### Condition mislabeled as NEW (should be USED)
Used take-offs are labeled **NEW** — this is a returns/trust risk. Set to **USED** and
put the low-mileage note in the description:

- `factory-catback-exhaust-...` — "taken from a 2017 Z06, < 1,000 miles" → **USED**
- `corvette-...-corsa-exhaust-...` — "used, like brand new, under 3,000 miles" → **USED**
- `c8-seats-like-new-...` — "pulled at 700 miles" → **USED**

---

## 2. Catalog-wide gaps to fill while labeling

| Field | State | Why it matters | Recommendation |
|---|---|---|---|
| **Fitment** | 2 parts have none; most have only make/model/year | Fitment is the #1 SEO lever and drives "fits your vehicle" | Add the 2 missing. Where a part fits only certain **trims/engines/transmissions**, add that (e.g., Corsa fits **Z06 / ZR1 / Grand Sport manual only** — not every 2014–2019 Corvette). |
| **Brand** | 52 of 64 blank | Required for Product schema + Google Merchant feed | Fill it: genuine OEM Chevy/Corvette parts → **"GM"**; OEM Ford/Mustang → **"Ford"**; aftermarket already set (Steeda, Edelbrock, Corsa, aFe, Brembo, Aristo Sport, Texas Speed). |
| **Part numbers** (`mpn` / `oemPartNumber`) | 59 of 64 blank | People search by part number; strong SEO + feed signal | Recover from the original listings where known: Mach-E headlight **RJ8B13E014AD**, 1969 console **C9ZZ-65045A36-ATD**, Corsa **14766BLK**, T-5 **WC 13-52-169**, Edelbrock **#31**, Steeda interchange **599.FD1I19**. Add others off the physical parts. |
| **Specs** (`specs` JSON) | 57 of 64 empty | Powers the visible specs table + schema + filtering | Populate PIES-style attributes the source already had: engine size, material, color, diameter, **bolt pattern, offset, width** (wheels), placement (front/rear, left/right). |
| **Weight / oversized** | not set | Shipping cost + freight handling | Flag hoods, roofs, bumpers, fenders, seats, wheels, transmissions as **oversized** and set `weightGrams`. |
| **GTIN/UPC** | none | Optional, helps Merchant Center for new aftermarket items | Add where a retail UPC exists (new parts). Skip for used/OE. |

---

## 3. The labeling standard — apply to every part

Keep new/edited parts consistent with the cleanup already done:

- **Title:** keyword-first — `YEAR MAKE MODEL GENERATION PART — qualifier`. Lead with the
  **vehicle + part + the real part manufacturer** (Steeda, Edelbrock, Brembo…).
  **Never** put "American Muscle Parts Direct" in a product name — no brand search
  demand yet, and the page title already adds the store suffix.
- **No prices in any copy.** Price lives in the price field; copy goes stale, price doesn't.
- **No first-person, no marketplace noise** ("For Sale", "I have", "DMs", "*Read", "Asking").
- **No VINs or scraped listing tables** in descriptions — ever.
- **Only claims the data supports.** Don't state a fitment year, trim, or condition you
  can't verify from the part. If unsure, leave it out or mark it for review.
- **"Compatible with / Fits the C8 Corvette"**, never "endorsed/approved by GM or Ford"
  (nominative fair use — the non-affiliation disclaimer stays in the footer + product pages).
- **Condition = NEW / USED / REMANUFACTURED** describes the part's state. "OEM vs
  aftermarket" is a *separate* fact — keep it in the title/brand, not the condition.
  (Right now 15 parts use "OEM" as the condition; a genuine OEM part is still either
  new or used — relabel accordingly.)
- **Alt text:** unique and descriptive per image (format × angle), never a repeated template.

---

## 4. Compliance — CARB / off-road (legal labeling)

We ship all 50 states, but some **emissions / performance** parts are **CARB-regulated**
and may be **off-road-use-only** or need a CARB **Executive Order (EO) number** for
California street use. The `offRoadOnly` flag and `carbEo` field exist for this and are
**not set on any part yet**.

Review these candidates and set `offRoadOnly` / `carbEo` per the part's actual status:

- **Corsa Xtreme cat-back exhaust** (`...corsa-exhaust-...`)
- **aFe Power cold air intake** (`...afe-power-cold-air-intake`)
- **Texas Speed & Performance headers + mid-pipe** (`...texas-speed-...`) — headers are
  the most likely to be off-road-only in CA
- **Edelbrock Performer RPM II intake** (`87-95-...edelbrock-...`)
- **Factory cat-back exhaust** (`factory-catback-...`) — OEM, likely street-legal, but confirm

Put a short "California street-legal / off-road only" line in `installNotes` for anything
flagged, so the label is visible on the product page.

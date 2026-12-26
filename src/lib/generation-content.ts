/**
 * Hand-written, generation-specific editorial for the Corvette and Mustang
 * generation hubs. Every generation carries its OWN intro, "known for" points
 * and FAQs so each hub page is genuinely unique content — not a template with
 * the code swapped — which is what keeps these out of doorway-page territory
 * (and satisfies the Bing thin-content rule).
 *
 * Facts here are general, well-established enthusiast knowledge (eras, engines,
 * chassis, notable trims). Do NOT add specific claims the catalog can't support
 * (stock, price, "guaranteed fit") — those belong on the live product data.
 *
 * Pure data, client-safe (no db import), keyed `"<marque>:<code>"`.
 */

export type GenerationContent = {
  /** Short SEO + H1 helper, keyword-first (no brand — the title template adds it). */
  heading: string;
  /** 40–60 word answer block — the first paragraph, optimised for AEO extraction. */
  intro: string;
  /** What this generation is known for (chassis, engines, notable trims). */
  knownFor: string[];
  faqs: { q: string; a: string }[];
};

type Key = `${"corvette" | "mustang"}:${string}`;

export const GENERATION_CONTENT: Record<Key, GenerationContent> = {
  // ── Corvette ────────────────────────────────────────────────────────────────
  "corvette:c1": {
    heading: "C1 Corvette Parts (1953–1962)",
    intro:
      "The C1 is the first-generation Corvette (1953–1962): a solid-axle, fiberglass-bodied roadster that began as a six-cylinder show car and grew into a small-block V8 sports car with the 283 and 327. C1 restoration parts focus on trim, brightwork, chassis and the early small-block drivetrain.",
    knownFor: [
      "Solid rear axle and a hand-laid fiberglass body — the original Corvette formula",
      "Transition from the 'Blue Flame' six to the 265/283/327 small-block V8",
      "Fuel-injected 'Fuelie' 283 and the quad-headlight 1958–1962 restyle",
      "A restoration-driven parts market: chrome, emblems, interior and suspension",
    ],
    faqs: [
      {
        q: "What years are a C1 Corvette?",
        a: "1953 through 1962 — the first generation, built on a solid-axle chassis before the 1963 Sting Ray introduced independent rear suspension.",
      },
      {
        q: "Are C1 Corvette parts hard to find?",
        a: "Core restoration parts (trim, brightwork, suspension, small-block components) are well supported; we list the parts we have in stock that fit C1 years below.",
      },
    ],
  },
  "corvette:c2": {
    heading: "C2 Corvette Sting Ray Parts (1963–1967)",
    intro:
      "The C2 Sting Ray (1963–1967) introduced independent rear suspension and the iconic 1963 split-window coupe. Over its short run it moved from small-block 327s to the big-block 396 and 427, making C2 one of the most collectible Corvette generations and a focus for precise restoration parts.",
    knownFor: [
      "First Corvette with independent rear suspension",
      "The one-year-only 1963 split-window coupe",
      "Big-block 396 and 427 arriving mid-generation",
      "High-value restoration market — correct trim and drivetrain matter",
    ],
    faqs: [
      {
        q: "Why is the 1963 split-window special?",
        a: "The divided rear window was only used in 1963; it was replaced by a single-pane window for 1964, making split-window coupes the most sought-after C2.",
      },
    ],
  },
  "corvette:c3": {
    heading: "C3 Corvette Parts (1968–1982)",
    intro:
      "The C3 (1968–1982) is the longest-running Corvette generation, wearing the Mako Shark-inspired body. It spanned chrome-bumper small- and big-blocks through the lower-output emissions era, so C3 parts cover everything from 427/454 big-block hardware to late-model trim and interior restoration.",
    knownFor: [
      "Mako Shark II styling and T-top removable roof panels",
      "Big-block 427 and 454 early, emissions-era small-blocks later",
      "Longest production run of any Corvette generation",
      "Huge restoration and restomod aftermarket",
    ],
    faqs: [
      {
        q: "What's the difference between early and late C3s?",
        a: "Early C3s (1968–1972) have chrome bumpers and higher-output big-blocks; later cars adopt body-color urethane bumpers and lower emissions-era power.",
      },
    ],
  },
  "corvette:c4": {
    heading: "C4 Corvette Parts (1984–1996)",
    intro:
      "The C4 (1984–1996) was a clean-sheet redesign with a digital dash and modern chassis. It ran the L98, then the LT1 and LT4, and spawned the DOHC LT5-powered ZR-1. C4 parts range from electronics and interior to suspension and the small-block and LT5 drivetrains.",
    knownFor: [
      "All-new chassis, digital instrument cluster and glass hatch",
      "L98 tuned-port injection, then the LT1 and LT4",
      "The ZR-1 'King of the Hill' with the Lotus-developed DOHC LT5",
      "Approachable entry point into Corvette ownership and mods",
    ],
    faqs: [
      {
        q: "What makes the C4 ZR-1 different?",
        a: "The ZR-1 used a unique all-aluminum DOHC LT5 V8 built by Mercury Marine, with wider rear bodywork — distinct from the pushrod L98/LT1 cars.",
      },
    ],
  },
  "corvette:c5": {
    heading: "C5 Corvette Parts (1997–2004)",
    intro:
      "The C5 (1997–2004) introduced the all-aluminum LS1 V8 and a rear-mounted transaxle for near-50/50 balance on a stiff hydroformed frame. The Z06 returned in 2001 with the LS6. C5 parts span LS drivetrain, transaxle, suspension, brakes and interior.",
    knownFor: [
      "First-generation LS V8 (LS1), later the LS6 in the Z06",
      "Rear transaxle layout for balanced weight distribution",
      "Hydroformed box-frame rails — a big rigidity jump over the C4",
      "The 2001+ Z06 reviving the hardcore Corvette",
    ],
    faqs: [
      {
        q: "What engine is in a C5 Corvette?",
        a: "The base C5 uses the 5.7L LS1; the 2001–2004 Z06 uses the higher-output LS6. Both are all-aluminum small-block V8s.",
      },
    ],
  },
  "corvette:c6": {
    heading: "C6 Corvette Parts (2005–2013)",
    intro:
      "The C6 (2005–2013) brought back exposed headlamps and sharpened the C5 platform. It ran the LS2 and LS3, with the 7.0L LS7 in the Z06 and the supercharged LS9 in the ZR1. C6 parts cover LS drivetrain, cooling, brakes, suspension and body.",
    knownFor: [
      "First fixed, exposed headlights since the C1 era",
      "LS2 and LS3 small-blocks in the base car",
      "The 505-hp 7.0L LS7 Z06 and supercharged LS9 ZR1",
      "Strong platform for track builds and forced induction",
    ],
    faqs: [
      {
        q: "Is the C6 Z06 naturally aspirated?",
        a: "Yes — the C6 Z06 uses the naturally aspirated 7.0L LS7. The supercharged LS9 was reserved for the top ZR1.",
      },
    ],
  },
  "corvette:c7": {
    heading: "C7 Corvette Stingray Parts (2014–2019)",
    intro:
      "The C7 (2014–2019) revived the Stingray name with aggressive styling, the direct-injected LT1, and an available 8-speed automatic. The Z06 added the supercharged LT4, and the track-focused ZR1 topped the range. C7 parts cover LT drivetrain, cooling, aero, brakes and interior.",
    knownFor: [
      "Return of the Stingray name and a sharp, modern body",
      "Gen-5 small-block LT1 with direct injection",
      "Supercharged LT4 Z06 and the final front-engine ZR1",
      "The most parts-supported generation in our current lineup",
    ],
    faqs: [
      {
        q: "What engine does the C7 Stingray use?",
        a: "The C7 Stingray uses the 6.2L LT1 (direct injection); the Z06 steps up to the supercharged LT4, and the ZR1 to the LT5.",
      },
      {
        q: "Is the C7 the last front-engine Corvette?",
        a: "Yes — the C7 was the final front-engine Corvette generation before the mid-engine C8 arrived for 2020.",
      },
    ],
  },
  "corvette:c8": {
    heading: "C8 Corvette Parts & Upgrades (2020–present)",
    intro:
      "The C8 (2020–present) is the first mid-engine Corvette, with the LT2 behind the seats and a quick dual-clutch 8-speed. The Z06 adds the flat-plane-crank LT6. C8 parts and upgrades focus on aero, cooling, wheels, interior and protection for the mid-engine layout.",
    knownFor: [
      "First-ever mid-engine Corvette layout",
      "6.2L LT2 V8 with a dual-clutch transmission",
      "Flat-plane-crank 5.5L LT6 in the Z06",
      "Fast-growing aftermarket for aero, wheels and protection",
    ],
    faqs: [
      {
        q: "Is the C8 Corvette mid-engine?",
        a: "Yes — the C8 is the first production Corvette with the engine mounted behind the cabin, a major change from every front-engine generation before it.",
      },
      {
        q: "What's special about the C8 Z06 engine?",
        a: "The C8 Z06 uses the 5.5L LT6, a naturally aspirated flat-plane-crank V8 that revs higher than the cross-plane LT2 in the Stingray.",
      },
    ],
  },

  // ── Mustang ───────────────────────────────────────────────────────────────
  "mustang:gen-1": {
    heading: "Classic Mustang Parts (1964½–1973)",
    intro:
      "The first-generation Mustang (1964½–1973) launched the pony car, offered as coupe, fastback and convertible. Engines ran from inline-sixes to 289/302/351 and big-block 390/428/429, with Shelby GT350/GT500, Boss 302/429 and Mach 1 variants. Classic Mustang parts are a deep restoration market.",
    knownFor: [
      "The original pony car — coupe, fastback and convertible",
      "289/302/351 small-blocks and 390/428/429 big-blocks",
      "Shelby GT350 and GT500, Boss 302/429 and Mach 1",
      "One of the largest classic-car restoration aftermarkets",
    ],
    faqs: [
      {
        q: "What counts as a first-generation Mustang?",
        a: "1964½ through 1973 — from the original launch through the larger 1971–1973 cars, before the downsized Mustang II arrived for 1974.",
      },
    ],
  },
  "mustang:mustang-ii": {
    heading: "Mustang II Parts (1974–1978)",
    intro:
      "The Mustang II (1974–1978) downsized the pony car onto a Pinto-based platform during the fuel-crisis years, starting with a four-cylinder and 2.8L V6 before the 302 V8 returned. Its front suspension is also a popular hot-rod swap, so Mustang II parts serve both restoration and street-rod builders.",
    knownFor: [
      "Compact, economy-era redesign on the Pinto platform",
      "Four-cylinder and 2.8L V6, with the 302 V8 added later",
      "King Cobra and Mach 1 trims",
      "Front suspension widely used in hot-rod conversions",
    ],
    faqs: [
      {
        q: "Why is the Mustang II front suspension popular?",
        a: "Its compact independent front suspension is a common donor/aftermarket setup for street rods and custom builds, keeping demand for those parts strong.",
      },
    ],
  },
  "mustang:fox-body": {
    heading: "Fox-Body Mustang Parts (1979–1993)",
    intro:
      "The Fox-body Mustang (1979–1993) rode the lightweight Fox platform and is defined by the pushrod 5.0L V8 in the GT and LX 5.0. Light, cheap and endlessly modifiable, it's a cornerstone of the street/strip scene — so Fox-body parts cover 5.0 drivetrain, suspension, brakes and chassis stiffening.",
    knownFor: [
      "Lightweight Fox platform — a drag-and-street favorite",
      "Pushrod 5.0L (302) V8 in GT and LX 5.0 trims",
      "SVO turbo four as the enthusiast outlier",
      "Deep, affordable performance aftermarket",
    ],
    faqs: [
      {
        q: "What is a 'notchback' Fox-body?",
        a: "The notchback is the coupe body style (as opposed to the hatchback); LX 5.0 notchbacks are prized as light, stiff platforms for performance builds.",
      },
    ],
  },
  "mustang:sn95": {
    heading: "SN95 Mustang Parts (1994–2004)",
    intro:
      "The SN95 Mustang (1994–2004) rounded off the Fox styling and moved from the pushrod 5.0 to the modular 4.6L V8. It includes the New Edge restyle from 1999 and the supercharged 2003–2004 'Terminator' Cobra. SN95 parts span both 5.0 and modular 4.6 drivetrains, suspension and brakes.",
    knownFor: [
      "Evolved Fox-derived chassis with modern styling",
      "Early 5.0, then modular 4.6L SOHC and DOHC V8s",
      "1999+ 'New Edge' restyle",
      "The supercharged 2003–2004 'Terminator' SVT Cobra",
    ],
    faqs: [
      {
        q: "What is the 'Terminator' Cobra?",
        a: "The 2003–2004 SVT Cobra, nicknamed Terminator, used a supercharged DOHC 4.6L V8 and an independent rear suspension — the high point of the SN95 run.",
      },
    ],
  },
  "mustang:s197": {
    heading: "S197 Mustang Parts (2005–2014)",
    intro:
      "The S197 Mustang (2005–2014) brought a retro-modern redesign on a dedicated platform. It ran the 4.6L modular, then the 5.0L Coyote from 2011, with the supercharged Shelby GT500 and the returning Boss 302. S197 parts cover Coyote and modular drivetrains, suspension, brakes and styling.",
    knownFor: [
      "Retro-inspired redesign with a solid rear axle",
      "4.6L modular early, 5.0L Coyote from 2011",
      "Supercharged Shelby GT500 (5.4L/5.8L)",
      "The 2012–2013 Boss 302 revival",
    ],
    faqs: [
      {
        q: "When did the Coyote 5.0 arrive in the S197?",
        a: "The 5.0L Coyote V8 arrived for the 2011 model year, replacing the 4.6L in the Mustang GT.",
      },
    ],
  },
  "mustang:s550": {
    heading: "S550 Mustang Parts (2015–2023)",
    intro:
      "The S550 Mustang (2015–2023) was the first Mustang with independent rear suspension. It offered the turbocharged 2.3L EcoBoost and the 5.0L Coyote, plus the flat-plane Shelby GT350 (5.2L 'Voodoo') and supercharged GT500 (5.2L 'Predator'). S550 parts cover IRS, Coyote and EcoBoost drivetrains, aero and brakes.",
    knownFor: [
      "First Mustang with independent rear suspension",
      "2.3L EcoBoost turbo four and 5.0L Coyote V8",
      "Flat-plane-crank GT350 'Voodoo' 5.2L",
      "Supercharged GT500 'Predator' 5.2L",
    ],
    faqs: [
      {
        q: "What's different about the S550 chassis?",
        a: "The S550 replaced the long-running solid rear axle with an independent rear suspension, a major handling upgrade over the S197 and earlier cars.",
      },
      {
        q: "What makes the GT350's engine special?",
        a: "The Shelby GT350 uses the 5.2L 'Voodoo' — a naturally aspirated flat-plane-crank V8 that revs past 8,000 rpm, unusual for a pushrod-heritage pony car.",
      },
    ],
  },
  "mustang:s650": {
    heading: "S650 Mustang Parts & Upgrades (2024–present)",
    intro:
      "The S650 Mustang (2024–present) is the latest generation, continuing the 5.0L Coyote V8 and 2.3L EcoBoost on an evolved platform with a fully digital cockpit. The track-focused Dark Horse tops the range. S650 parts and upgrades focus on aero, cooling, wheels and interior for the newest Mustang.",
    knownFor: [
      "Newest Mustang generation with a digital cockpit",
      "Latest 5.0L Coyote V8 and 2.3L EcoBoost",
      "The track-oriented Dark Horse trim",
      "A fast-growing early aftermarket",
    ],
    faqs: [
      {
        q: "What is the Mustang Dark Horse?",
        a: "The Dark Horse is the S650's top performance trim, with a higher-output 5.0L Coyote and track-focused hardware.",
      },
    ],
  },
};

export function generationContent(
  marque: "corvette" | "mustang",
  code: string,
): GenerationContent | null {
  return GENERATION_CONTENT[`${marque}:${code}` as Key] ?? null;
}

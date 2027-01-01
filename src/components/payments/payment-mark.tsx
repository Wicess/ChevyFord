import type { ReactNode } from "react";
import type { RailKey } from "@/lib/payment-rails";

/**
 * Bare payment brand marks — the logo itself, cut out of its app-icon tile, on
 * a transparent background so it sits directly on any surface (light or dark).
 *
 * `sheen` adds a slow light sweep across the mark. It's drawn INSIDE the SVG
 * (SMIL animateTransform on a gradient), so it runs in the browser's SVG
 * engine, off the main thread, and never touches layout. `sheenDelay` staggers
 * marks in a row so the glint travels across them one after another. The sweep
 * layer carries `.pay-sheen`, hidden under prefers-reduced-motion (globals.css).
 *
 * No hooks, so it renders in server components too; `uid` must be unique per
 * page (SVG ids are document-global).
 */

type Mark = {
  /** viewBox tightly cropped to the glyph. */
  vb: [number, number, number, number];
  /** Brand colour; "currentColor" for marks that follow the text colour. */
  color: string;
  /** Optical height (share of the container) so tall glyphs and wide
   *  wordmarks read as the same visual weight side by side. */
  fit: number;
  shape: ReactNode;
};

const MARKS: Partial<Record<RailKey, Mark>> = {
  "cash-app": {
    vb: [116, 91, 152, 212],
    color: "#00D632",
    fit: 1,
    shape: (
      <path d="M230.8 161.2c-5.6-6.1-15-9.7-26.5-9.7-10.7 0-18.1 4.1-18.1 11.2 0 8.2 9.7 10.7 21.9 13.3 25.5 5.4 54 11.7 54 46.4 0 30.1-22.9 48.9-54.3 52.5l-3.8 22.7h-36.7l3.8-22.4c-19.9-3.1-38-12-48.4-25.5l29.3-25c8.2 10.2 21.1 16.8 33.4 16.8 11.7 0 20.1-4.8 20.1-13 0-9.2-9.9-12.2-22.7-15-25-5.4-53.3-11.7-53.3-44.9 0-29.1 22.4-47.4 51.8-50.5l3.6-21.3h36.7l-3.6 21c16.8 2.6 30.8 9.7 40.8 21.2l-28 22.2z" />
    ),
  },
  zelle: {
    vb: [112, 107, 176, 216],
    color: "#6D1ED4",
    fit: 0.9,
    shape: <path d="M120 115h160v38H168.5L280 278.5V315H120v-38h111.5L120 151.5V115z" />,
  },
  bitcoin: {
    vb: [92, 77, 204, 264],
    color: "#F7931A",
    fit: 1,
    shape: (
      <path d="M289 183.5c4-26.5-16.2-40.7-43.8-50.2l9-35.8-21.9-5.3-8.7 35.1c-5.8-1.4-11.7-2.7-17.6-4l8.7-35.1-21.9-5.3-9 35.8c-4.8-1.1-9.5-2.2-14-3.3l0-.1-30.2-7.6-5.8 23.4s16.2 3.7 15.9 3.9c8.9 2.2 10.5 7.9 10.2 12.5L149.8 189c.6.2 1.4.4 2.3.8-.7-.2-1.5-.4-2.3-.6l-14.3 57.6c-1.1 2.7-3.8 6.6-9.9 5.1.2.3-15.9-4-15.9-4l-10.9 25.1 28.5 6.9c5.3 1.3 10.5 2.7 15.6 4l-9.1 36.3 21.9 5.3 9-35.8c6 1.6 11.8 3.1 17.4 4.5l-8.9 35.5 21.9 5.3 9.1-36.1c37.1 7 65 4.2 76.7-29.4 9.5-27-.4-42.6-20-52.7 14.2-3.3 24.9-12.6 27.8-31.8zM239 267c-6.7 26.8-51.3 12.3-65.9 8.7l11.8-47.3c14.6 3.6 61 11 54.1 38.6zm6.7-70.5c-6 24.2-43.4 11.9-55.5 8.9l10.7-43c12.1 3 51 8.6 44.8 34.1z" />
    ),
  },
  "apple-pay": {
    vb: [0, 0, 84, 30],
    color: "currentColor",
    fit: 0.82,
    shape: (
      <>
        <path
          transform="translate(1 1.5) scale(1.22)"
          d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"
        />
        <text
          x="33"
          y="23.5"
          fontFamily="-apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif"
          fontSize="23"
          fontWeight="500"
          letterSpacing="-0.5"
        >
          Pay
        </text>
      </>
    ),
  },
  chime: {
    vb: [0, 0, 92, 30],
    color: "#1EC677",
    fit: 0.86,
    shape: (
      <text
        x="46"
        y="23"
        textAnchor="middle"
        fontFamily="ui-rounded,'SF Pro Rounded','Arial Rounded MT Bold','Nunito',system-ui,sans-serif"
        fontSize="28"
        fontWeight="800"
        letterSpacing="-1.2"
      >
        chime
      </text>
    ),
  },
};

export function hasPaymentMark(key: RailKey): boolean {
  return key in MARKS;
}

export function PaymentMark({
  rail,
  label,
  uid,
  className,
  sheen = false,
  sheenDelay = 0,
}: {
  rail: RailKey;
  label: string;
  uid: string;
  className?: string;
  sheen?: boolean;
  /** Seconds before this mark's first sweep (stagger across a row). */
  sheenDelay?: number;
}) {
  const m = MARKS[rail];
  if (!m) return null;
  const [x, y, w, h] = m.vb;
  const gid = `pm-${uid}-g`;
  const sid = `pm-${uid}-s`;
  // The glint band is a diagonal gradient one mark-width wide, swept from off
  // the left edge to off the right. It moves for ~18% of the cycle, then rests —
  // a glint every few seconds, not a constant shimmer.
  const travel = w * 1.6;
  return (
    <svg
      viewBox={`${x} ${y} ${w} ${h}`}
      role="img"
      aria-label={label}
      className={className}
      style={{ color: m.color === "currentColor" ? undefined : m.color, height: `${m.fit * 100}%` }}
    >
      <title>{label}</title>
      <defs>
        <g id={gid}>{m.shape}</g>
        {sheen && (
          <linearGradient id={sid} gradientUnits="userSpaceOnUse" x1={x - w * 0.8} y1={y} x2={x} y2={y + h}>
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.42" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="0.58" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
            <animateTransform
              attributeName="gradientTransform"
              type="translate"
              values={`0 0; ${travel} 0; ${travel} 0`}
              keyTimes="0; 0.18; 1"
              calcMode="spline"
              keySplines="0.77 0 0.175 1; 0 0 1 1"
              dur="6.5s"
              begin={`${sheenDelay}s`}
              repeatCount="indefinite"
            />
          </linearGradient>
        )}
      </defs>
      <use href={`#${gid}`} fill="currentColor" />
      {sheen && <use href={`#${gid}`} fill={`url(#${sid})`} className="pay-sheen" />}
    </svg>
  );
}

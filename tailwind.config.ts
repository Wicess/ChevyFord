import type { Config } from "tailwindcss";

/**
 * Premium automotive design system.
 *
 * Base is carbon/graphite with cool steel + chrome neutrals; the signature
 * accent is a restrained "torch red" (Corvette heritage, used as an ACCENT —
 * never a full background, never a GM logo). A muted gold is the secondary
 * accent for premium/limited cues. Brand colours are referenced via CSS vars
 * (see globals.css) so dark mode and theming stay centralised.
 */
const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.25rem", md: "2rem", lg: "2.5rem", xl: "3rem" },
      screens: { "2xl": "1600px" },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Two brand "lanes" — carry colour without any GM/Ford logo.
        chevy: {
          DEFAULT: "hsl(var(--chevy))",
          foreground: "hsl(var(--chevy-foreground))",
        },
        ford: {
          DEFAULT: "hsl(var(--ford))",
          foreground: "hsl(var(--ford-foreground))",
        },
        // Brand palette — carbon base, steel/chrome neutrals, torch-red accent.
        brand: {
          ink: "#0b0c0e",
          carbon: "#121418",
          graphite: "#1a1d23",
          steel: "#3a3f47",
          "steel-light": "#6b7280",
          chrome: "#c7ccd4",
          silver: "#e6e8ec",
          paper: "#f6f7f9",
          torch: "#c8102e",
          "torch-bright": "#e11d33",
          "torch-dark": "#9b0c22",
          gold: "#c9a227",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontSize: {
        "display-xl": ["clamp(2.5rem, 6vw, 5rem)", { lineHeight: "1.03", letterSpacing: "-0.02em" }],
        "display-lg": ["clamp(2rem, 4.5vw, 3.5rem)", { lineHeight: "1.08", letterSpacing: "-0.02em" }],
        "display-md": ["clamp(1.5rem, 3vw, 2.25rem)", { lineHeight: "1.12", letterSpacing: "-0.01em" }],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
        "4xl": "2.25rem",
      },
      // Soft, highly-diffused ambient shadows — the "floating card" look. No
      // harsh dark drop shadows anywhere.
      boxShadow: {
        soft: "0 18px 50px -24px hsl(220 30% 18% / 0.18)",
        "soft-lg": "0 34px 90px -34px hsl(220 30% 18% / 0.22)",
        "soft-xl": "0 50px 120px -44px hsl(220 30% 18% / 0.28)",
      },
      // Strong custom easing curves — the built-in CSS easings are too weak to
      // feel intentional. `smooth` = responsive ease-out for enter/hover/press;
      // `move` = ease-in-out for on-screen motion; `drawer` = iOS sheet curve.
      transitionTimingFunction: {
        smooth: "cubic-bezier(0.23, 1, 0.32, 1)",
        move: "cubic-bezier(0.77, 0, 0.175, 1)",
        drawer: "cubic-bezier(0.32, 0.72, 0, 1)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        marquee: {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-1000px 0" },
          "100%": { backgroundPosition: "1000px 0" },
        },
        // Slow metallic sheen used by the "Developed by W!CE" footer credit and
        // premium chrome text. Disabled under prefers-reduced-motion.
        sheen: {
          "0%": { backgroundPosition: "200% center" },
          "100%": { backgroundPosition: "-200% center" },
        },
        "bubble-in": {
          from: { opacity: "0", transform: "translateY(6px) scale(0.98)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(1)", opacity: "0.55" },
          "70%,100%": { transform: "scale(2.4)", opacity: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        marquee: "marquee 32s linear infinite",
        "fade-in": "fade-in 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        shimmer: "shimmer 2s infinite linear",
        sheen: "sheen 6s linear infinite",
        "bubble-in": "bubble-in 180ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "pulse-ring": "pulse-ring 2.4s cubic-bezier(0.16, 1, 0.3, 1) infinite",
      },
      backgroundImage: {
        "carbon-gradient":
          "linear-gradient(135deg, #1a1d23 0%, #0b0c0e 60%, #000000 100%)",
        "torch-gradient":
          "linear-gradient(90deg, #9b0c22 0%, #e11d33 50%, #9b0c22 100%)",
        "chrome-sheen":
          "linear-gradient(110deg, #6b7280 0%, #e6e8ec 45%, #ffffff 50%, #e6e8ec 55%, #6b7280 100%)",
        // Brand-lane gradients for hero / door tiles (accent, not full bg).
        "chevy-gradient":
          "linear-gradient(135deg, hsl(var(--chevy) / 0.16) 0%, hsl(351 80% 50% / 0.14) 100%)",
        "ford-gradient":
          "linear-gradient(135deg, hsl(var(--ford) / 0.18) 0%, hsl(214 60% 40% / 0.1) 100%)",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
};

export default config;

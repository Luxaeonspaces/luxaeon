import type { Config } from "tailwindcss";

// Every colour resolves to a token in app/tokens.css, so opacity modifiers (bg-burgundy/10) still work.
const c = (name: string) => `oklch(var(--c-${name}) / <alpha-value>)`;

const gray = {
  50: c("gray-50"),
  100: c("gray-100"),
  200: c("gray-200"),
  300: c("gray-300"),
  400: c("gray-400"),
  500: c("gray-500"),
  600: c("gray-600"),
  700: c("gray-700"),
  800: c("gray-800"),
  900: c("gray-900"),
  950: c("ink"),
};

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        white: c("surface"),
        black: c("ink"),
        gray,
        slate: gray,
        zinc: gray,
        neutral: gray,
        stone: gray,
        paper: { DEFAULT: c("paper"), 2: c("paper-2"), 3: c("paper-3") },
        surface: c("surface"),
        ink: { DEFAULT: c("ink"), 2: c("ink-2") },
        muted: c("muted"),
        rule: { DEFAULT: c("rule"), 2: c("rule-2"), strong: c("rule-strong"), mid: c("rule-mid") },
        burgundy: { DEFAULT: c("accent"), soft: c("accent-hover"), deep: c("accent-deep"), wash: c("accent-wash") },
        brown: c("accent"),
        gold: { DEFAULT: c("gold"), soft: c("gold-soft"), ink: c("gold-ink") },
        cream: c("paper-2"),
        whitesmoke: c("paper-2"),
      },
      fontFamily: {
        sans: ["var(--font-body)"],
        display: ["var(--font-display)"],
      },
      // Square, editorial corners everywhere, as on the website; pills stay round
      borderRadius: {
        sm: "2px",
        DEFAULT: "2px",
        md: "2px",
        lg: "3px",
        xl: "3px",
        "2xl": "4px",
        "3xl": "4px",
        control: "var(--radius-control)",
        card: "var(--radius-card)",
      },
      boxShadow: {
        glass: "var(--shadow-card)",
        card: "var(--shadow-card)",
        pop: "var(--shadow-pop)",
      },
      transitionTimingFunction: {
        out: "var(--ease-out)",
      },
    },
  },
  future: { hoverOnlyWhenSupported: true },
  plugins: [],
};
export default config;

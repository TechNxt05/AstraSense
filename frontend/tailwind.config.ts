import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        space: {
          950: "#050811",
          900: "#090E1A",
          850: "#0E1526",
          800: "#131C31",
          700: "#1D2842",
          600: "#2B395B",
        },
        cyan: {
          accent: "#22D3EE",
          muted: "#0E7490",
        },
        violet: {
          accent: "#8B5CF6",
        },
        telemetry: {
          nominal: "#10B981",
          warning: "#F59E0B",
          critical: "#EF4444",
          coolgrey: "#94A3B8",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;

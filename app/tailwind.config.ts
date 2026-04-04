import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        // YaarTrip Design System
        yt: {
          purple: "#534AB7",
          "purple-light": "#EEEDFE",
          "purple-dark": "#3C3489",
          accent: "#993C1D",
          "accent-light": "#FAECE7",
          success: "#0F6E56",
          "success-light": "#E1F5EE",
          gold: "#854F0B",
          "gold-light": "#FAEEDA",
          "gold-dark": "#633806",
          bg: "#FFFBF5",
          border: "rgba(83,74,183,0.11)",
          text: "#0D0920",
          "text-muted": "#888780",
          "text-subtle": "#C5C3D6",
          "text-purple": "#3C3489",
          "text-green": "#085041",
          "text-gold": "#633806",
          "text-accent": "#712B13",
        },
      },
      borderRadius: {
        card: "14px",
        pill: "20px",
        btn: "14px",
      },
      fontFamily: {
        sans: [
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      minHeight: {
        touch: "44px",
      },
      minWidth: {
        touch: "44px",
      },
    },
  },
  plugins: [],
};
export default config;

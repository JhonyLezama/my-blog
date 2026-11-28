import type { Config } from "tailwindcss";

/**
 * Tokens de diseño "editorial cálido".
 * En Tailwind v4 el tema real vive en src/app/globals.css con @theme.
 * Este archivo queda como documentación de la paleta.
 */
export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        background: "#FAF7F2",
        surface: "#FFFFFF",
        foreground: "#1E2420",
        muted: "#6B6560",
        primary: "#5C6B4F",
        accent: "#C06B43",
        gold: "#C9A227",
        border: "#E6E0D6",
      },
    },
  },
  plugins: [],
} satisfies Config;

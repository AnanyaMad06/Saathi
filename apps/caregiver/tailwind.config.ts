/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        saathi: {
          bg: "#F7FAFC",
          card: "#FFFFFF",
          primary: "#0F766E",
          primaryHover: "#115E59",
          accent: "#0284C7",
          text: "#0F172A",
          muted: "#475569",
          border: "#E2E8F0",
          warning: "#D97706",
          danger: "#DC2626",
          success: "#059669",
        },
      },
    },
  },
  plugins: [],
};
export default config;

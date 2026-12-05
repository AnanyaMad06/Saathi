export const theme = {
  bg: "#F5F8F8",
  surface: "#FFFFFF",
  border: "#DCE5E6",
  text: "#17333A",
  muted: "#5C7278",
  primary: "#0F766E",
  primaryDark: "#0B5C56",
  primarySoft: "#E7F2F0",
  accent: "#B45309",
  danger: "#B91C1C",
  dangerSoft: "#FEE2E2",
  ok: "#166534",
  okSoft: "#DCFCE7",
  warn: "#B45309",
  warnSoft: "#FEF3C7",
  info: "#1D4ED8",
  infoSoft: "#DBEAFE",
};

export const LANGUAGES = [
  { code: "en", label: "English", native: "English" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "mr", label: "Marathi", native: "मराठी" },
] as const;

export type LanguageCode = "en" | "hi" | "mr";

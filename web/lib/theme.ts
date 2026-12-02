export const themes = {
  dark: { label: "Gelap", background: "#151715", colorScheme: "dark" },
  light: { label: "Terang", background: "#faf8f3", colorScheme: "light" },
  blue: { label: "Biru", background: "#0f1926", colorScheme: "dark" },
} as const;

export type Theme = keyof typeof themes;
export const themeCookie = "beasiswa-theme";
export const isTheme = (value: unknown): value is Theme =>
  typeof value === "string" && Object.hasOwn(themes, value);

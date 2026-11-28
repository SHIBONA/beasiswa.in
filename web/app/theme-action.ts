"use server";

import { cookies } from "next/headers";
import { isTheme, themeCookie, type Theme } from "@/lib/theme";

export async function saveTheme(theme: Theme) {
  if (!isTheme(theme)) throw new Error("Tema tidak tersedia.");
  (await cookies()).set(themeCookie, theme, {
    path: "/", maxAge: 365 * 24 * 60 * 60, sameSite: "lax", httpOnly: true,
  });
}

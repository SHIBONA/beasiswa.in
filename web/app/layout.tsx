import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Toaster } from "@/components/ui/sonner";
import { isTheme, themeCookie, themes } from "@/lib/theme";
import "@fontsource/spectral/latin-400.css";
import "@fontsource/spectral/latin-400-italic.css";
import "@fontsource-variable/source-sans-3/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "beasiswa.in · Cari Beasiswa",
  icons: { icon: "data:," },
};

async function readTheme() {
  const value = (await cookies()).get(themeCookie)?.value;
  return isTheme(value) ? value : "dark";
}

export async function generateViewport(): Promise<Viewport> {
  const { background, colorScheme } = themes[await readTheme()];
  return { themeColor: background, colorScheme };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Every page gets a fresh CSP nonce from proxy.ts, so pages render per request.
  await connection();
  const theme = await readTheme();
  return (
    <html lang="id" className={themes[theme].colorScheme} data-theme={theme}>
      <body className="flex min-h-dvh flex-col bg-background antialiased">
        <a
          href="#konten"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
        >
          Langsung ke konten
        </a>
        <Suspense>
          <SiteHeader theme={theme} />
        </Suspense>
        <main id="konten" className="mx-auto w-full min-w-0 max-w-5xl flex-1 px-5 pt-9 sm:px-8 sm:pt-14">{children}</main>
        <SiteFooter />
        <Toaster theme={themes[theme].colorScheme} position="bottom-center" />
      </body>
    </html>
  );
}

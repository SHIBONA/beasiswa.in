"use client";

import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { startTransition, useOptimistic, useState, ViewTransition } from "react";
import { toast } from "sonner";
import { saveTheme } from "@/app/theme-action";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { NAV, SECTIONS } from "@/lib/nav";
import { isTheme, themes, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const focusRing = "outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function SiteHeader({ theme }: { theme: Theme }) {
  const pathname = usePathname();
  const fromBookmarks = useSearchParams().get("dari") === "tersimpan";
  // Result and coach pages belong to the tab the member came from.
  const section = pathname.startsWith("/hasil") || pathname.startsWith("/sesuaikan") ? (fromBookmarks ? "/tersimpan" : "/cari") : pathname;
  // The clicked tab reads as current at once; the marker moves when the route actually commits.
  const [optimistic, setOptimistic] = useOptimistic(section);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedTheme, setSelectedTheme] = useOptimistic(theme);

  function changeTheme(value: string) {
    if (!isTheme(value)) return;
    startTransition(async () => {
      setSelectedTheme(value);
      try {
        await saveTheme(value);
      } catch {
        toast.error("Tema gagal disimpan. Coba lagi.");
      }
    });
  }

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 sm:gap-4 sm:px-8">
        <Link
          href="/cari"
          transitionTypes={NAV.lateral}
          className={cn("mr-auto inline-flex min-h-16 items-center rounded-sm font-heading text-2xl tracking-[-0.055em] sm:text-[1.7rem]", focusRing)}
          translate="no"
        >
          beasiswa<span className="italic text-primary">.in</span>
        </Link>

        <nav aria-label="Menu utama" className="hidden md:flex md:gap-1">
          {SECTIONS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              transitionTypes={NAV.lateral}
              onNavigate={() => startTransition(() => setOptimistic(href))}
              data-slot="nav-link"
              aria-current={optimistic === href ? "page" : undefined}
              className={cn(
                "relative flex min-h-16 items-center px-3 py-4 text-sm text-muted-foreground hover:text-foreground",
                focusRing,
                optimistic === href && "font-medium text-foreground",
              )}
            >
              {label}
              {section === href && (
                <ViewTransition name="tab-marker" share="tab-marker">
                  <span aria-hidden="true" className="absolute inset-x-3 -bottom-px h-0.5 bg-primary" />
                </ViewTransition>
              )}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <label htmlFor="site-theme" className="sr-only text-sm text-muted-foreground lg:not-sr-only">Tema</label>
          <NativeSelect id="site-theme" size="sm" className="[&_select]:min-h-11 md:pointer-fine:[&_select]:min-h-8" value={selectedTheme} onChange={(e) => changeTheme(e.target.value)}>
            {Object.entries(themes).map(([value, { label }]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
          </NativeSelect>
        </div>

        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger render={<Button variant="ghost" className="min-h-11 px-2 md:hidden" />}>
            <MenuIcon aria-hidden="true" />
            Menu
          </SheetTrigger>
          <SheetContent side="right" className="w-72 p-0">
            <SheetHeader className="border-b px-4 py-4">
              <SheetTitle className="font-heading text-base font-medium" translate="no">beasiswa.in</SheetTitle>
            </SheetHeader>
            <nav aria-label="Menu utama" className="flex flex-col px-2 pb-4">
              {SECTIONS.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  transitionTypes={NAV.lateral}
                  onNavigate={() => setMenuOpen(false)}
                  aria-current={section === href ? "page" : undefined}
                  className={cn(
                    "flex min-h-12 items-center rounded-md px-3 text-base text-muted-foreground hover:bg-muted hover:text-foreground",
                    focusRing,
                    section === href && "bg-primary font-medium text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                  )}
                >
                  {label}
                </Link>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}

import { ApiStatus } from "@/components/api-status";
import { SourceLink } from "@/components/source-link";
import { SOURCE_REPO } from "@/lib/nav";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t sm:mt-24">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-6 text-sm text-muted-foreground sm:px-8">
        <div className="space-y-2">
          <ApiStatus />
          <p>Profil dan riwayat tersimpan di perangkat ini.</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5">
          <SourceLink href={SOURCE_REPO} className="pointer-coarse:min-h-11">Kode sumber</SourceLink>
          <SourceLink href={`${SOURCE_REPO}/issues`} className="pointer-coarse:min-h-11">Laporkan masalah</SourceLink>
        </div>
      </div>
    </footer>
  );
}

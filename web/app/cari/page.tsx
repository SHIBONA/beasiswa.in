"use client";

import { BookOpenIcon, FileTextIcon, GraduationCapIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { HistoryResponse, MetaResponse, ProfileResponse, SearchStartResponse } from "@beasiswa/shared";
import { HistoryTable } from "@/components/history-table";
import { LoadError, Loading } from "@/components/states";
import { animate, PageTransition } from "@/components/transitions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { ApiError, api, errorText, sendJson } from "@/lib/api";
import { NAV } from "@/lib/nav";

type Data = ProfileResponse & HistoryResponse & { meta: MetaResponse };

export default function SearchPage() {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api<ProfileResponse>("/profile"), api<HistoryResponse>("/searches"), api<MetaResponse>("/meta")]).then(
      ([{ profile }, { searches }, meta]) => animate(() => setData({ profile, searches, meta })),
      (err) => setLoadError(errorText(err)),
    );
  }, []);

  async function start(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { search_id } = await api<SearchStartResponse>("/searches", sendJson("POST", { notes }));
      router.push(`/hasil/${encodeURIComponent(search_id)}`, { transitionTypes: NAV.forward });
    } catch (err) {
      const s = err instanceof ApiError ? err.body.retry_after : undefined;
      const retry = s ? ` Coba lagi dalam ${s > 3600 ? Math.ceil(s / 3600) + " jam" : s + " detik"}.` : "";
      setError(errorText(err) + retry);
      setBusy(false);
    }
  }

  const profile = data?.profile;

  return (
    <PageTransition>
      <div>
        <div className="grid gap-8 pb-9 md:grid-cols-[1.18fr_1fr] md:items-start md:gap-12 md:pb-14">
          <section aria-labelledby="search-title">
            <h1 id="search-title" className="font-heading text-[clamp(2.85rem,6vw,4.75rem)] leading-none tracking-[-0.055em]">
              Cari <em className="font-normal">Beasiswa</em>
            </h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground">
              Temukan program yang sesuai dengan studi, tujuan, dan kebutuhan pendanaanmu.
            </p>
            {data ? (
              <div className="mt-7">
                {profile ? (
                  <form onSubmit={start} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="notes">Preferensi pencarian <span className="font-normal text-muted-foreground">(opsional)</span></Label>
                      <Input id="notes" name="notes" autoComplete="off" maxLength={300} placeholder="Misalnya, S2 di Jepang dengan pendanaan penuh" value={notes} onChange={(e) => setNotes(e.target.value)} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <Button type="submit" size="lg" disabled={busy || data.meta.quota_left === 0}>
                        {busy ? <Spinner aria-hidden="true" /> : <SearchIcon aria-hidden="true" />}
                        {busy ? "Memulai pencarian…" : "Cari beasiswa"}
                      </Button>
                      <p className="text-sm text-muted-foreground">{data.meta.quota_left === 0 ? "Kuota hari ini habis. Coba lagi besok." : `Tersisa ${data.meta.quota_left} dari ${data.meta.daily_quota} pencarian hari ini.`}</p>
                    </div>
                    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
                  </form>
                ) : (
                  <div className="space-y-4">
                    <p className="max-w-sm leading-relaxed">Isi profil untuk memulai pencarian pertama. Kamu bisa mengetik datanya atau memakai CV.</p>
                    <Link className={buttonVariants({ size: "lg" })} href="/profil" transitionTypes={NAV.lateral}>Isi profil beasiswa</Link>
                  </div>
                )}
                {data.meta.mode === "demo" && <p className="mt-6 max-w-sm border-t pt-3 text-sm leading-relaxed text-muted-foreground"><strong className="font-semibold text-foreground">Mode demo.</strong> Hasil memakai contoh beasiswa, termasuk syarat dan tanggal pendaftaran.</p>}
              </div>
            ) : <div className="mt-6">{loadError ? <LoadError title="Halaman pencarian tidak bisa dimuat" message={loadError} /> : <Loading>Memuat profil dan riwayat…</Loading>}</div>}
          </section>
          {data && (
            <aside className="overflow-hidden rounded-xl border bg-card" aria-labelledby="profile-summary">
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b px-5 py-5 sm:px-7">
                <h2 id="profile-summary" className="font-heading text-2xl">{profile ? "Profil pencarianmu" : "Yang perlu disiapkan"}</h2>
                {profile && <Link href="/profil" transitionTypes={NAV.lateral} className="text-sm underline underline-offset-4 pointer-coarse:py-2">Ubah profil</Link>}
              </div>
              <dl className="divide-y px-5 sm:px-7">
                <ProfileRow icon={GraduationCapIcon} title="Studi saat ini">{profile ? `${profile.jenjang_saat_ini} ${profile.prodi} · IPK ${profile.ipk}` : "Program studi, semester, dan IPK terakhir."}</ProfileRow>
                <ProfileRow icon={BookOpenIcon} title="Tujuan studi">{profile ? `${profile.jenjang_tujuan} · ${profile.negara_tujuan || "Semua negara"}` : "Jenjang yang kamu incar. Negara tujuan boleh dikosongkan."}</ProfileRow>
                <ProfileRow icon={FileTextIcon} title={profile ? "Pendanaan" : "CV (opsional)"}>{profile ? (profile.butuh_pendanaan ? "Membutuhkan pendanaan penuh." : "Terbuka untuk berbagai jenis pendanaan.") : "PDF berisi teks bisa membantu mengisi profil."}</ProfileRow>
              </dl>
            </aside>
          )}
        </div>
        {data && data.searches.length > 0 && (
          <section className="space-y-4 border-t pt-6">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-heading text-2xl">Pencarian terakhir</h2>
              <Link href="/riwayat" transitionTypes={NAV.lateral} className="inline-flex items-center text-sm underline underline-offset-4 pointer-coarse:min-h-11">Semua riwayat</Link>
            </div>
            <HistoryTable searches={data.searches.slice(0, 3)} />
          </section>
        )}
        {data && !profile && (
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-t pt-5">
            <p className="text-sm text-muted-foreground">Sedang menyiapkan bahasa atau pengalaman untuk CV?</p>
            <Link href="/development" transitionTypes={NAV.lateral} className="inline-flex items-center text-sm underline underline-offset-4 pointer-coarse:min-h-11">Lihat pilihan persiapan</Link>
          </div>
        )}
      </div>
    </PageTransition>
  );
}

function ProfileRow({ icon: Icon, title, children }: { icon: typeof BookOpenIcon; title: string; children: string }) {
  return (
    <div className="grid grid-cols-[1.5rem_1fr] items-start gap-x-4 gap-y-1 py-4">
      <dt className="col-span-2 grid grid-cols-subgrid items-center font-medium">
        <Icon aria-hidden="true" className="size-5 text-muted-foreground" />{title}
      </dt>
      <dd className="col-start-2 text-sm leading-relaxed text-muted-foreground">{children}</dd>
    </div>
  );
}

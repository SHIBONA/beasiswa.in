"use client";

import { ArrowLeftIcon, InfoIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { dateOnly, type ApiResult, type SearchHit, type SearchResponse } from "@beasiswa/shared";
import { AgentTrace } from "@/components/agent-trace";
import { SearchStatus } from "@/components/history-table";
import { ResultCard } from "@/components/result-card";
import { SourceLink } from "@/components/source-link";
import { LoadError, Loading } from "@/components/states";
import { animate, PageTransition, Reveal } from "@/components/transitions";
import { useBookmarks } from "@/components/use-bookmarks";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { api, errorText } from "@/lib/api";
import { DISCLAIMER, fmtTime, hostOf } from "@/lib/format";
import { NAV } from "@/lib/nav";

const POLL_MS = 1200;
type Search = SearchResponse["search"];

export function ResultView({ id }: { id: string }) {
  const [data, setData] = useState<SearchResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    async function load() {
      try {
        const next = await api<SearchResponse>(`/searches/${encodeURIComponent(id)}`);
        if (stopped) return;
        // A transition, so new agent steps and the arriving results animate in (see Reveal).
        animate(() => setData(next));
        if (next.search.status === "queued" || next.search.status === "running") timer = setTimeout(load, POLL_MS);
      } catch (err) {
        if (!stopped) setError(errorText(err));
      }
    }
    load();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id]);

  if (!data) {
    return <PageTransition>{error ? <LoadError title="Hasil pencarian tidak bisa dibuka" message={error} /> : <Loading>Memuat hasil pencarian…</Loading>}</PageTransition>;
  }
  const { search, saved_ids, application_day } = data;
  const live = search.status === "queued" || search.status === "running";
  const countries = search.target_countries?.map((name) => name.replace(/\b\w/g, (c) => c.toUpperCase())).join(", ");
  const target = [search.target_level && `Tujuan ${search.target_level}`, countries, fmtTime(search.created_at)].filter(Boolean).join(" · ");
  const trace = (
    <section id="langkah-agen" tabIndex={-1} aria-live={live ? "polite" : undefined} aria-labelledby="langkah" className="scroll-mt-4 space-y-3">
      <h2 id="langkah" className="text-base font-semibold">Langkah agen</h2>
      <AgentTrace steps={search.steps} live={live} error={search.status === "failed" ? search.error : null} />
    </section>
  );

  return (
    <PageTransition>
      <Reveal>
        <div className="space-y-8 sm:space-y-10">
          <header className="space-y-2 border-b pb-5 sm:pb-6">
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <Link href="/cari" transitionTypes={NAV.back} className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-primary">
                <ArrowLeftIcon aria-hidden="true" className="size-4" /> Kembali ke pencarian
              </Link>
              {search.status === "succeeded" && (
                <a href="#langkah-agen" className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-primary">Lihat langkah agen</a>
              )}
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
              <h1 className="text-4xl sm:text-5xl">Hasil Pencarian</h1>
              <SearchStatus status={search.status} />
            </div>
            <p className="text-muted-foreground">{target}</p>
            {search.mode === "demo" && <p className="text-sm text-muted-foreground">Data demo. Syarat dan jadwal di hasil ini memakai data contoh.</p>}
            {search.notes && <p className="max-w-prose text-sm wrap-anywhere">Catatan: {search.notes}</p>}
          </header>

          {search.status !== "succeeded" && trace}
          {search.status === "failed" && (
            <Alert variant="destructive">
              <AlertTitle>Pencarian gagal.</AlertTitle>
              <AlertDescription>
                Kuota hari ini tidak terpakai. <Link className="underline underline-offset-4" href="/cari" transitionTypes={NAV.back}>Coba lagi</Link>
              </AlertDescription>
            </Alert>
          )}
          {error && <LoadError title="Status pencarian gagal diperbarui" message={error} />}

          {search.status === "succeeded" && (
            <Reveal>
              <div className="space-y-10">
                <ResultsList key={search.id} search={search} savedIds={saved_ids} applicationDay={application_day} />
                {trace}
                {search.mode !== "firecrawl" && <OthersBlock others={search.others} />}
                <Alert>
                  <InfoIcon />
                  <AlertTitle>Cek ulang di situs resmi</AlertTitle>
                  <AlertDescription>{DISCLAIMER}</AlertDescription>
                </Alert>
                <MethodNote />
              </div>
            </Reveal>
          )}
        </div>
      </Reveal>
    </PageTransition>
  );
}

function ResultsList({ search, savedIds, applicationDay }: { search: Search; savedIds: string[]; applicationDay: string }) {
  const [openOnly, setOpenOnly] = useState(false);
  const [byDeadline, setByDeadline] = useState(false);
  const savedKeys = search.results.filter((r) => savedIds.includes(r.id)).map((r) => r.program_id ?? r.id);
  const bookmarks = useBookmarks(savedKeys);
  if (search.mode === "firecrawl" && !Array.isArray(search.target_countries)) {
    return (
      <p>
        Pencarian ini dibuat oleh versi lama yang belum memeriksa jadwal pendaftaran.{" "}
        <Link className="underline underline-offset-4" href="/cari" transitionTypes={NAV.lateral}>Mulai pencarian baru</Link> untuk melihat jadwal tiap beasiswa.
      </p>
    );
  }
  if (!search.results.length) {
    return (
      <p className="text-muted-foreground">
        Belum ditemukan beasiswa yang relevan. Langkah agen memuat sumber yang diperiksa.
      </p>
    );
  }
  const filtered = openOnly ? search.results.filter((r) => r.application_open) : search.results;
  const deadlineKey = (r: ApiResult) => {
    const deadline = dateOnly(r.deadline);
    return deadline && deadline >= applicationDay && r.program?.application_status !== "closed" ? deadline : "9999-99-99";
  };
  const limited = (r: ApiResult) => (r.limits ?? []).length > 0;
  const first = byDeadline ? [...filtered].sort((a, b) => deadlineKey(a).localeCompare(deadlineKey(b))) : filtered.filter((r) => !limited(r));
  const rest = byDeadline ? [] : filtered.filter(limited);
  const card = (r: ApiResult) => (
    <ResultCard key={r.id} result={r} saved={bookmarks.isSaved(r)} busy={bookmarks.isBusy(r)} onToggleSave={bookmarks.toggle} />
  );
  const okLabel = search.mode === "firecrawl" ? "pendaftarannya sedang buka" : "sesuai jenjang dan jadwal";
  const firstHeading = byDeadline ? "Daftar beasiswa"
    : first.length ? `${first.length} beasiswa ${okLabel}` : `Belum ada beasiswa yang ${okLabel}`;
  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="space-y-2 border-b pb-4">
        <div className="flex flex-col gap-x-6 sm:flex-row sm:flex-wrap sm:items-center">
          <Label className="min-h-11 w-fit cursor-pointer font-normal">
            <Checkbox checked={openOnly} onCheckedChange={setOpenOnly} /> Pendaftaran masih buka
          </Label>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Label htmlFor="urut-beasiswa">Urutkan</Label>
            <NativeSelect id="urut-beasiswa" value={byDeadline ? "deadline" : "score"} onChange={(e) => setByDeadline(e.target.value === "deadline")}>
              <NativeSelectOption value="score">Kecocokan terbaik</NativeSelectOption>
              <NativeSelectOption value="deadline">Batas daftar terdekat</NativeSelectOption>
            </NativeSelect>
          </div>
        </div>
        <p role="status" className="text-sm text-muted-foreground">{filtered.length} dari {search.results.length} beasiswa</p>
      </div>
      {!filtered.length ? (
        <p className="text-muted-foreground">Belum ada hasil yang terkonfirmasi masih buka. Matikan filter untuk melihat semua hasil.</p>
      ) : (
        <section className="space-y-4">
          <h2 className="font-heading text-2xl leading-tight text-balance">{firstHeading}</h2>
          {first.map(card)}
        </section>
      )}
      {rest.length > 0 && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-heading text-2xl leading-tight">{rest.length} beasiswa dengan catatan</h2>
            <p className="text-sm text-muted-foreground">Baca catatan di tiap kartu untuk mengetahui syarat atau jadwal yang perlu kamu cek.</p>
          </div>
          {rest.map(card)}
        </section>
      )}
    </div>
  );
}

function MethodNote() {
  return (
    <Collapsible className="border-t pt-4">
      <CollapsibleTrigger className="rounded-md text-sm font-medium underline pointer-coarse:min-h-11 underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        Cara skor dihitung dan batasnya
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Syarat angka (IPK, IELTS, deadline, dana) dirangkum dari sumber yang ditemukan. Di mode Firecrawl, kutipan hanya tampil jika kalimatnya ada di teks sumber. Tetap cek apakah kutipan berlaku untuk program dan periode yang kamu incar.</li>
          <li>Bobot: IPK 25, bahasa 15, negara 20, prestasi 20, bidang 10, pendanaan 10, dikurangi penalti syarat mutlak. Urutannya mengikuti tahap seleksi umum: syarat administrasi dulu (gugur jika tidak terpenuhi), lalu substansi (esai, prestasi, wawancara).</li>
          <li>Bobot ini rancangan tim beasiswa.in untuk prototipe dan belum divalidasi alumni penerima atau ahli. Skor mengukur kecocokan dengan syarat tertulis, bukan peluang lolos.</li>
          <li>Cerita awardee adalah artikel publik hasil pencarian dan belum diperiksa tim.</li>
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

// Searches saved by older versions may list unscored candidates.
function OthersBlock({ others }: { others?: SearchHit[] }) {
  if (!others?.length) return null;
  return (
    <Collapsible className="border-t pt-4">
      <CollapsibleTrigger className="rounded-md text-sm font-medium underline pointer-coarse:min-h-11 underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        {others.length} kandidat lain yang belum dibaca agen
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-3 space-y-3 text-sm">
          {others.map((x) => (
            <li key={x.url} className="space-y-1">
              <SourceLink href={x.url}>{x.title || hostOf(x.url) || "Sumber"}</SourceLink>
              <p className="text-muted-foreground">{hostOf(x.url)}{x.description && ` · ${x.description.slice(0, 200)}`}</p>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

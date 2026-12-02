import { dateOnly, type BreakdownRow, type Criterion, type Evidence, type Insight, type Profile, type RankedResult, type Scholarship, type ScoredAchievement } from "@beasiswa/shared";
export type { BreakdownRow, Criterion, Evidence, Insight, Profile, RankedResult, Scholarship };

import { CATALOG } from "./data/catalog.ts";
export { CATALOG };

export const WEIGHTS: Record<string, number> = { ipk: 25, bahasa: 15, negara: 20, prestasi: 20, bidang: 10, pendanaan: 10 };

const ALIASES = new Map(Object.entries({ hongkong: "hong kong", hk: "hong kong", usa: "amerika serikat", us: "amerika serikat", amerika: "amerika serikat", uk: "inggris", "united kingdom": "inggris", korea: "korea selatan", china: "tiongkok", cina: "tiongkok", singapore: "singapura", japan: "jepang", "new zealand": "selandia baru", nz: "selandia baru", netherlands: "belanda", germany: "jerman", taiwan: "taiwan", switzerland: "swiss", swiss: "swiss" }));
const norm = (s: unknown) => String(s ?? "").toLowerCase().trim();
const country = (c: string) => ALIASES.get(norm(c)) ?? norm(c);
const list = (s: unknown) => (Array.isArray(s) ? s : String(s ?? "").split(",")).map(norm).filter(Boolean);
const fmt = (n: number, d = 2) => Number(n).toFixed(d).replace(".", ",");
const KNOWN_COUNTRIES = [...new Set(CATALOG.flatMap((s) => s.countries))];

function countriesInNotes(notes: string) {
  const text = norm(notes);
  // "us" is skipped because notes often use the English word, not the country.
  return [...KNOWN_COUNTRIES, ...ALIASES.keys()].filter((c) => c !== "us" && new RegExp(`\\b${c}\\b`).test(text)).map(country);
}

// Return only catalog labels before using free-form profile fields in a provider query.
export function discoveryCountries(destination: string, notes: string) {
  const requested = new Set([...list(destination).map(country), ...countriesInNotes(notes)]);
  return [...requested].filter((c) => KNOWN_COUNTRIES.includes(c)).slice(0, 3);
}

export function isExpired(deadline: string, today: string) {
  return Boolean(deadline) && deadline < today;
}

// ---------- Achievements: level + category, so each program can weigh them ----------
const LEVELS = [
  { name: "Internasional", pts: 8, re: /internasional|international|world|global|asia|asean|ieeextreme/i },
  { name: "Nasional", pts: 6, re: /nasional|national/i },
  { name: "Regional", pts: 4, re: /provinsi|regional|jawa|wilayah|kota|kabupaten/i },
  { name: "Kampus", pts: 3, re: /fakultas|universitas|kampus|prodi|jurusan|student branch|himpunan|bem/i },
];
const CATEGORIES = {
  riset: /karya tulis|ilmiah|penelitian|riset|research|paper|jurnal|publikasi|lkti|pkm|konferensi|conference/i,
  kompetisi: /lomba|kompetisi|competition|olimpiade|hackathon|programming|robot|contest|ieeextreme|stack/i,
  kepemimpinan: /ketua|kepala|koordinator|memimpin|pimpin|presiden|president|head|lead|divisi|organisasi|kapten/i,
  akademik: /beasiswa|scholarship|mahasiswa berprestasi|cum laude|dean|ipk|akademik|asisten/i,
  sosial: /relawan|volunteer|pengabdian|komunitas|community|sosial|mengajar|kkn/i,
};
const RANK = /\b(juara 1|juara i\b|winner|gold|first place|champion|medali emas)/i;
const PODIUM = /\b(juara [23]|juara (ii|iii)\b|runner[- ]up|silver|bronze|medali perak|medali perunggu|harapan)/i;

export function classifyAchievement(text: string) {
  const level = LEVELS.find((l) => l.re.test(text)) ?? { name: "Lainnya", pts: 2 };
  const tags = Object.entries(CATEGORIES).filter(([, re]) => re.test(text)).map(([k]) => k);
  const rank = RANK.test(text) ? 2 : PODIUM.test(text) ? 1 : 0;
  return { text, level: level.name, levelPts: level.pts, tags, rank };
}

export const splitAchievements = (s: unknown) => String(s ?? "").split(/;|\n/).map((x) => x.trim()).filter((x) => x.length > 3);

type Achievement = ReturnType<typeof classifyAchievement>;

function scoreAchievements(items: Achievement[], values: string[]) {
  const scored = items.map((a): ScoredAchievement => {
    const relevant = a.tags.filter((t) => values.includes(t));
    const points = relevant.length ? a.levelPts + 3 + a.rank : Math.round(a.levelPts / 2);
    return { text: a.text, level: a.level, relevant, points };
  }).sort((a, b) => b.points - a.points);
  return { scored, total: Math.min(WEIGHTS.prestasi, scored.reduce((s, a) => s + a.points, 0)) };
}

// ---------- Score: 6 weighted components + penalties, all shown to the member ----------
export function opensLevel(levels: string[], targetLevel: string) {
  const target = norm(targetLevel);
  return levels.some((level) => target === "exchange" ? norm(level).startsWith("exchange") : norm(level) === target);
}

export function scoreScholarship(profile: Profile, notes: string, s: Scholarship) {
  const levelOk = opensLevel(s.levels, profile.jenjang_tujuan);

  const notesText = norm(notes);
  const gpa = Number(profile.ipk) || 0;
  const ielts = Number(profile.skor_bahasa) || 0;
  const semester = Number(profile.semester) || 0;
  const wanted = new Set([...list(profile.negara_tujuan).map(country), ...countriesInNotes(notes)]);
  const needFunding = Boolean(profile.butuh_pendanaan) || /fully funded|penuh/.test(notesText);
  const fields = list(profile.bidang_minat).concat(list(profile.prodi));
  const values = s.values ?? [];
  const ev: Partial<Evidence> = s.evidence ?? {};
  const breakdown: BreakdownRow[] = [];
  const reasons: string[] = levelOk ? [`Membuka jenjang ${s.levels.join("/")}, sesuai tujuanmu ${profile.jenjang_tujuan}`] : [];
  const gaps: string[] = [];
  // rule = how the points are computed; quote = sentence verified on the official page (Firecrawl mode).
  const add = (key: string, label: string, points: number, detail: string, good: boolean, rule: string, quote = "") => {
    breakdown.push({ key, label, points, max: WEIGHTS[key] ?? 0, detail, rule, quote });
    (good ? reasons : gaps).push(detail);
  };

  const gpaRule = (min: number) => `Syarat administrasi IPK minimal ${fmt(min)}. Memenuhi = 15 poin + 0–10 sesuai selisih (penuh pada +0,50). Di bawah syarat = 0, karena berkas gugur di seleksi administrasi.`;
  if (s.min_gpa) {
    if (gpa >= s.min_gpa) {
      const margin = gpa - s.min_gpa;
      add("ipk", "IPK", 15 + Math.round(10 * Math.min(1, margin / 0.5)), `IPK ${fmt(gpa)} di atas minimal ${fmt(s.min_gpa)} (selisih +${fmt(margin)})`, true, gpaRule(s.min_gpa), ev.ipk);
    } else add("ipk", "IPK", 0, `IPK kurang ${fmt(s.min_gpa - gpa)} (punya ${fmt(gpa)}, minimal ${fmt(s.min_gpa)})`, false, gpaRule(s.min_gpa), ev.ipk);
  } else add("ipk", "IPK", 18, "Tidak ada syarat IPK minimal tertulis", true, "Penyelenggara tidak menulis IPK minimal, jadi diberi nilai netral 18 dari 25.");

  const langRule = (req: number) => `Syarat bahasa IELTS ${req} (atau setara). Memenuhi = 10 poin + 0–5 jika melebihi (penuh pada +1,0). Di bawah syarat = 0, karena sertifikat bahasa adalah dokumen wajib.`;
  if (s.ielts) {
    if (ielts >= s.ielts) {
      const extra = ielts - s.ielts;
      add("bahasa", "Bahasa", 10 + Math.round(5 * Math.min(1, extra)), extra > 0 ? `IELTS ${ielts} melebihi syarat ${s.ielts} (+${extra})` : `IELTS ${ielts} tepat memenuhi syarat ${s.ielts}`, true, langRule(s.ielts), ev.bahasa);
    } else add("bahasa", "Bahasa", 0, ielts ? `IELTS kurang ${fmt(s.ielts - ielts, 1)} (punya ${ielts}, syarat ${s.ielts})` : `Butuh IELTS ${s.ielts}, kamu belum punya skor`, false, langRule(s.ielts), ev.bahasa);
  } else add("bahasa", "Bahasa", 12, "Tidak mensyaratkan skor IELTS", true, "Halaman tidak menulis skor bahasa minimal, jadi diberi nilai netral 12 dari 15.");

  const countryRule = "20 = program khusus negara tujuanmu; 15 = program multi-negara yang mencakup negaramu; 10 = kamu belum memilih negara; 0 = negaramu tidak tercakup.";
  const hits = s.countries.filter((c) => wanted.has(country(c)));
  if (wanted.size === 0) add("negara", "Negara", 10, `Kamu belum memilih negara; program ini di ${s.country}`, true, countryRule);
  else if (hits.length) {
    const single = s.countries.length <= 2;
    add("negara", "Negara", single ? 20 : 15, single ? `Negara tujuanmu (${s.country}) adalah lokasi program ini` : `Mendanai studi di ${hits.map((h) => country(h).replace(/\b\w/g, (c) => c.toUpperCase())).join(", ")} (1 dari ${s.countries.length} negara tujuan program)`, true, countryRule);
  } else if (s.source === "firecrawl" && !s.countries.length) add("negara", "Negara", 0, "Negara tempat studi belum terkonfirmasi", false, countryRule);
  else add("negara", "Negara", 0, `Program di ${s.country}, bukan negara tujuanmu (${[...wanted].join(", ")})`, false, countryRule);

  const items = splitAchievements(profile.prestasi).map(classifyAchievement);
  const { scored, total } = scoreAchievements(items, values);
  const relevant = scored.filter((a) => a.relevant.length);
  const achRule = `Jumlah poin prestasi, maks 20. Tiap prestasi: tingkat (internasional 8, nasional 6, regional 4, kampus 3, lainnya 2) + 3 jika kategorinya dinilai program (${values.map((v) => VALUE_LABELS[v]).join(", ") || "-"}) + 1–2 untuk juara. Di luar kriteria program = setengah poin tingkat.`;
  const criteriaQuote = ev.kriteria?.[0]?.quote ?? "";
  if (!items.length) add("prestasi", "Prestasi", 0, `Belum ada prestasi tercatat; program ini menilai ${values.join(", ")}`, false, achRule, criteriaQuote);
  else add("prestasi", "Prestasi", total, `${relevant.length} dari ${items.length} prestasimu relevan dengan kriteria program (${values.join(", ")})`, relevant.length > 0, achRule, criteriaQuote);

  const fieldRule = "10 jika bidangmu prioritas, 7 jika terbuka untuk semua bidang, 5 jika data bidang belum tersedia, dan 2 jika bidangmu bukan prioritas.";
  if (s.fields.includes("semua")) add("bidang", "Bidang", 7, "Terbuka untuk semua bidang studi", true, fieldRule);
  else if (!s.fields.length) add("bidang", "Bidang", 5, "Data bidang studi belum tersedia", false, fieldRule);
  else {
    const match = s.fields.filter((sf) => fields.some((f) => f.includes(sf) || sf.includes(f)));
    if (match.length) add("bidang", "Bidang", 10, `Bidangmu (${match.join(", ")}) termasuk prioritas program`, true, fieldRule);
    else add("bidang", "Bidang", 2, `Bidang prioritas: ${s.fields.join(", ")}`, false, fieldRule);
  }

  const fundRule = "10 = dana penuh dan kamu butuh dana penuh; 8 = kamu tidak mensyaratkan dana penuh; 5 = cakupan dana tidak tertulis; 4 = hanya sebagian padahal kamu butuh penuh.";
  if (!needFunding) add("pendanaan", "Pendanaan", 8, `Pendanaan ${s.funding.toLowerCase()}`, true, fundRule, ev.pendanaan);
  else if (s.funding === "Penuh") add("pendanaan", "Pendanaan", 10, "Pendanaan penuh, sesuai kebutuhan finansialmu", true, fundRule, ev.pendanaan);
  else if (s.funding === "Sebagian") add("pendanaan", "Pendanaan", 4, "Hanya pendanaan sebagian, kamu butuh penuh", false, fundRule, ev.pendanaan);
  else add("pendanaan", "Pendanaan", 5, "Cakupan dana tidak tertulis di halaman, cek langsung", false, fundRule);

  // [points, detail, rule, quote]
  const penalties: [number, string, string, string][] = [];
  if (!levelOk && (s.levels.length || s.source !== "firecrawl")) penalties.push([30, s.levels.length ? `Tidak membuka jenjang ${profile.jenjang_tujuan} (hanya ${s.levels.join("/")})` : "Jenjang program tidak tertulis di halaman", "Jenjang adalah syarat mutlak; program untuk jenjang lain tetap ditampilkan sebagai referensi.", ""]);
  if (s.min_sem && (semester < s.min_sem || semester > (s.max_sem ?? Infinity))) penalties.push([15, `Khusus semester ${s.min_sem === s.max_sem ? s.min_sem : `${s.min_sem}–${s.max_sem}`} (kamu semester ${semester || "?"})`, "Batas semester adalah syarat mutlak; di luar rentang berkas tidak diproses.", ""]);
  if (s.work_years) penalties.push([10, `Butuh pengalaman kerja min ${s.work_years} tahun`, "Pengalaman kerja tidak tercatat di profil mahasiswa, jadi dianggap belum terpenuhi.", ev.kerja ?? ""]);
  if (s.need_based && !profile.butuh_pendanaan) penalties.push([10, "Khusus mahasiswa dari keluarga kurang mampu", "Program berbasis kebutuhan ekonomi; profilmu tidak menandai butuh pendanaan.", ""]);
  for (const [p, text, rule, quote] of penalties) {
    breakdown.push({ key: "penalti", label: "Penalti", points: -p, max: 0, detail: text, rule, quote });
    gaps.push(text);
  }

  const score = Math.max(0, Math.min(100, breakdown.reduce((sum, b) => sum + b.points, 0)));
  return { score, reasons, gaps, breakdown, achievements: scored, insight: buildInsight(s, breakdown, relevant, values, ev) };
}

export const VALUE_LABELS: Record<string, string> = { riset: "riset & karya ilmiah", kompetisi: "prestasi kompetisi", kepemimpinan: "kepemimpinan", akademik: "prestasi akademik", sosial: "kontribusi sosial" };

// Program-specific explanation by selection stage: administration (hard gates) -> substance -> fit.
function buildInsight(s: Scholarship, breakdown: BreakdownRow[], relevant: ScoredAchievement[], values: string[], ev: Partial<Evidence>): Insight[] {
  const row = (key: string) => breakdown.find((b) => b.key === key);
  const gates = [row("ipk"), row("bahasa")].filter((b) => b !== undefined).filter((b) => b.max && !/Tidak ada|Tidak mensyaratkan/.test(b.detail));
  const failed = [...gates.filter((b) => b.points === 0), ...breakdown.filter((b) => b.key === "penalti")];
  const admin = failed.length
    ? { ok: false, text: `Belum lolos syarat administrasi: ${failed.map((b) => b.detail).join("; ")}. Ini syarat gugur, jadi penuhi dulu sebelum mendaftar.` }
    : { ok: true, text: gates.length ? `Profil memenuhi batas angka yang tersedia: ${gates.map((b) => b.detail).join("; ")}. Cek syarat lengkap sebelum mendaftar.` : "Data syarat angka belum tersedia. Cek dokumen wajib di situs resmi." };

  const valuesText = values.map((v) => VALUE_LABELS[v]).join(", ") || "kriteria umum";
  const strongest = relevant.slice(0, 2).map((a) => `“${a.text}” (${a.level.toLowerCase()}, ${a.relevant.map((t) => VALUE_LABELS[t]).join("/")}, +${a.points} poin)`);
  const substance = strongest.length
    ? { ok: true, text: `${s.name} menilai ${valuesText}. Bukti terkuatmu: ${strongest.join(" dan ")}. Jadikan ini cerita utama di esai dan wawancara.` }
    : { ok: false, text: `${s.name} menilai ${valuesText}. Belum ada prestasimu yang masuk kategori itu; siapkan contoh nyata untuk esai.` };

  const fit = [row("negara"), row("pendanaan"), row("bidang")].filter((b) => b !== undefined);
  return [
    { label: "Seleksi administrasi", ...admin },
    { label: "Seleksi substansi", ...substance, quotes: (ev.kriteria ?? []).slice(0, 2) },
    { label: "Kesesuaian tujuan", ok: fit.every((b) => b.points / b.max >= 0.5), text: fit.map((b) => b.detail).join(". ") + "." },
  ];
}

export const MAX_RESULTS = 30;
const LOCAL_ONLY = /local students only|for local students|permanent (citizens?|residents?)|hksar permanent|khusus warga (negara )?(lokal|setempat)/i;

const longDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function applicationLimit(s: Scholarship, today: string) {
  const deadline = dateOnly(s.deadline);
  const opens = dateOnly(s.opens_at);
  if (isExpired(deadline, today)) return "Deadline periode ini lewat, pantau periode berikutnya";
  if (s.application_status === "closed") return "Pendaftaran periode ini sudah ditutup, pantau periode berikutnya";
  if (opens && opens > today) return `Pendaftaran baru dibuka ${longDate(opens)}`;
  if (s.application_status === "upcoming") return "Pendaftaran periode ini belum dibuka";
  if (s.source === "firecrawl" && (!deadline || (!opens && s.application_status !== "open"))) return "Jadwal pendaftaran belum terkonfirmasi";
}

export function isApplicationOpen(s: Scholarship, today: string, mode: string) {
  return Boolean(dateOnly(s.deadline)) && !applicationLimit(s, today) &&
    (mode === "demo" || s.application_status === "open" || Boolean(dateOnly(s.opens_at)));
}

// Hard limits do not hide a program; they label it and push it below the eligible ones.
// They depend on the day, so the server recomputes them whenever a saved search is read.
export function limitsOf(s: Scholarship, targetLevel: string, today: string) {
  const limits: string[] = [];
  if (!s.levels.length) limits.push("Jenjang tidak tertulis");
  else if (!opensLevel(s.levels, targetLevel)) limits.push(`Bukan untuk ${targetLevel}`);
  if (s.source === "firecrawl" && !s.countries.length) limits.push("Negara tempat studi belum terkonfirmasi");
  const schedule = applicationLimit(s, today);
  if (schedule) limits.push(schedule);
  if (s.official === false) limits.push("Sumber belum terverifikasi sebagai penyelenggara, cek ke situs resmi");
  if (LOCAL_ONLY.test(`${s.name} ${s.requirements ?? ""}`)) limits.push("Tampaknya khusus warga lokal, cek kelayakan WNI");
  return limits;
}

// Shared by all modes: every program is scored; eligible ones first, then limited ones, best first.
export function programIdentity({ name, provider, country }: { name?: unknown; provider?: unknown; country?: unknown }) {
  return [name, provider, country].map((value) => String(value ?? "").normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " "));
}

// Eligible programs first, then limited ones; best score first within each group.
// Also orders stored results, so it accepts documents saved by older versions.
type Rankable = { limits?: unknown; score?: unknown };
const isLimited = (r: Rankable) => Array.isArray(r.limits) && r.limits.length > 0;
export const byEligibility = (a: Rankable, b: Rankable) =>
  Number(isLimited(a)) - Number(isLimited(b)) || (Number(b.score) || 0) - (Number(a.score) || 0);

export function rankScholarships(profile: Profile, notes: string, scholarships: Scholarship[], today: string) {
  const results = scholarships.map((s): RankedResult => ({
    name: s.name, provider: s.provider, country: s.country, level: s.levels.join("/") || "Tidak tertulis", funding: s.funding,
    deadline: s.deadline, requirements: s.requirements, url: s.url, source: s.source ?? "demo",
    limits: limitsOf(s, profile.jenjang_tujuan, today), ...scoreScholarship(profile, notes, s),
    program: s, // raw facts, so the CV coach can re-score "what if" profiles later
  }));
  const expired = scholarships.filter((s) => isExpired(s.deadline, today)).length;
  results.sort(byEligibility);
  return { results: results.slice(0, MAX_RESULTS), expired, eligible: results.filter((r) => !r.limits.length).length };
}

export const matchCatalog = (profile: Profile, notes: string, today: string) => rankScholarships(profile, notes, CATALOG, today);

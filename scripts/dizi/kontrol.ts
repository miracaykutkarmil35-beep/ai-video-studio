/**
 * Automatic checks of a finished episode.
 *
 * Measures what a machine can measure on the delivered file and on the plan
 * it was drawn from: format, length, dark or frozen pictures, sound, subtitle
 * timing, shot count, the hook, the ending, continuity with the series
 * record. Taste is not measured here; an episode that passes is ready for a
 * person to look at, nothing more.
 *
 * Usage: tsx scripts/dizi/kontrol.ts <dizi> <bölüm>
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import type { ConformedPlan } from "../../src/dizi/plan";
import { ffmpeg, ffmpegReport, loudness, probe } from "../studio/lib/media";
import {
  type Check,
  episodePaths,
  loadRecord,
  note,
  parseEpisodeArgs,
  readJson,
  relative,
  ROOT,
  writeJson,
} from "./lib";

type Series = {
  ad: string;
  karakterler: { id: string; ad: string; kutuphane: string | null }[];
  mekanlar: { id: string; set: string | null }[];
  bolumler: { no: number; baslik: string; bitis: { tur: string; metin: string } }[];
  sureklilikKurallari: string[];
};

const LIMITS = { min: 45, max: 60, width: 1080, height: 1920, fps: 30 };

export const checkEpisode = (dizi: string, bolum: number) => {
  const paths = episodePaths(dizi, bolum);
  const plan = readJson<ConformedPlan>(paths.plan);
  const series = readJson<Series>(paths.series);
  const checks: Check[] = [];
  const add = (id: string, baslik: string, sonuc: Check["sonuc"], ayrinti: string) =>
    checks.push({ id, baslik, sonuc, ayrinti });

  // --- The plan ---------------------------------------------------------------
  const shots = plan.shots.length;
  add(
    "cekim-sayisi",
    "Çekim sayısı",
    shots >= 8 && shots <= 15 ? "gecti" : "uyari",
    `${shots} çekim (hedef 8-15).`,
  );
  const lengths = plan.shots.map((shot, i) => (plan.shots[i + 1]?.start ?? plan.sure) - shot.start);
  const long = lengths.filter((l) => l > 9).length;
  const short = lengths.filter((l) => l < 1).length;
  add(
    "cekim-suresi",
    "Çekim süreleri",
    long === 0 && short === 0 ? "gecti" : "uyari",
    `En kısa ${Math.min(...lengths).toFixed(1)} sn, en uzun ${Math.max(...lengths).toFixed(1)} sn.`,
  );
  const first = plan.anlatim[0];
  add(
    "kanca",
    "İlk üç saniye",
    first && first.start <= 1 && lengths[0] <= 3.5 ? "gecti" : "uyari",
    first
      ? `Anlatım ${first.start.toFixed(2)}. saniyede başlıyor; ilk çekim ${lengths[0].toFixed(1)} sn. Açılış yazısı ya da logo yok.`
      : "Anlatım satırı yok.",
  );
  const outline = series.bolumler.find((b) => b.no === bolum);
  const last = plan.anlatim[plan.anlatim.length - 1];
  add(
    "bitis",
    "Bölüm sonu",
    outline?.bitis && plan.kapanis && last && plan.sure - last.end >= 1.5 ? "gecti" : "kaldi",
    outline?.bitis
      ? `Hikâye kitabındaki bitiş: ${outline.bitis.tur}. Son söz filmin bitiminden ${(plan.sure - (last?.end ?? 0)).toFixed(1)} sn önce.`
      : "Hikâye kitabında bu bölümün bitişi tanımlı değil.",
  );
  const cast = plan.cast.map((c) => c.karakter);
  const unknown = cast.filter(
    (id) =>
      !series.karakterler.some((k) => k.kutuphane === id) ||
      !existsSync(path.join(ROOT, "public", "dizi", "characters", `${id}.glb`)),
  );
  const sets = [...new Set(plan.shots.map((s) => s.set))];
  const missingSets = sets.filter((set) => !series.mekanlar.some((m) => m.set === set));
  add(
    "sureklilik",
    "Karakter ve mekân sürekliliği",
    unknown.length === 0 && missingSets.length === 0 ? "gecti" : "kaldi",
    unknown.length === 0 && missingSets.length === 0
      ? `Oyuncular (${cast.join(", ")}) ve mekânlar (${sets.join(", ")}) kütüphaneden; model dosyaları her bölümde aynı.`
      : `Kütüphanede bulunmayan: ${[...unknown, ...missingSets].join(", ")}.`,
  );
  if (plan.telefon) {
    const rule = series.sureklilikKurallari.find((r) => r.includes("Telefon numarası"));
    add(
      "telefon",
      "Telefon numarası",
      !rule || rule.includes(plan.telefon.sender) ? "gecti" : "kaldi",
      `Ekrandaki numara: ${plan.telefon.sender}.`,
    );
  }
  const words = plan.anlatim.flatMap((l) => l.words);
  const ordered = words.every((w, i) => i === 0 || w.start >= words[i - 1].start - 0.001);
  const inside = words.every((w) => w.start >= 0 && w.end <= plan.sure);
  add(
    "altyazi",
    "Altyazı zamanlaması",
    !ordered || !inside ? "kaldi" : plan.zamanlama === "olculen" ? "gecti" : "uyari",
    plan.zamanlama === "olculen"
      ? `${words.length} kelime, kayıttan ölçülen zamanlarla.`
      : `${words.length} kelime, TAHMİNİ zamanlarla. Seslendirme yüklenince kayıttan ölçülecek.`,
  );
  add(
    "seslendirme",
    "Seslendirme",
    plan.zamanlama === "olculen" ? "gecti" : "uyari",
    plan.zamanlama === "olculen"
      ? "Kanal sahibinin kaydı filmde."
      : "Seslendirme kaydı yok. Bu dosya bir animasyon taslağıdır; tamamlanmış sayılmaz.",
  );

  // --- The file ----------------------------------------------------------------
  if (!existsSync(paths.video)) {
    add("dosya", "Video dosyası", "kaldi", "Video dosyası yok.");
  } else {
    const info = probe(paths.video);
    const video = info.streams.find((s) => s.codec_type === "video");
    const audio = info.streams.find((s) => s.codec_type === "audio");
    const duration = Number(info.format.duration);
    const megabytes = statSync(paths.video).size / 1e6;
    add(
      "bicim",
      "Biçim",
      video?.codec_name === "h264" &&
        Number(video.width) === LIMITS.width &&
        Number(video.height) === LIMITS.height &&
        video.r_frame_rate === `${LIMITS.fps}/1` &&
        video.pix_fmt === "yuv420p"
        ? "gecti"
        : "kaldi",
      `${video?.codec_name} ${video?.width}x${video?.height}, ${video?.r_frame_rate} kare/sn, ${video?.pix_fmt}; ${megabytes.toFixed(1)} MB.`,
    );
    add(
      "sure",
      "Süre",
      duration >= LIMITS.min && duration <= LIMITS.max && Math.abs(duration - plan.sure) < 0.25
        ? "gecti"
        : "kaldi",
      `${duration.toFixed(2)} sn (hedef ${LIMITS.min}-${LIMITS.max}; plan ${plan.sure.toFixed(2)}).`,
    );
    const frames = Number(video?.nb_read_frames ?? 0);
    add(
      "kare",
      "Kare sayısı",
      Math.abs(frames - Math.round(plan.sure * LIMITS.fps)) <= 2 ? "gecti" : "kaldi",
      `${frames} kare (beklenen ${Math.round(plan.sure * LIMITS.fps)}).`,
    );
    let decode = "";
    try {
      execFileSync("ffmpeg", ["-v", "error", "-i", paths.video, "-f", "null", "-"], {
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      decode = String((error as { stderr?: Buffer }).stderr ?? error);
    }
    add(
      "oynatma",
      "Oynatılabilirlik",
      decode === "" ? "gecti" : "kaldi",
      decode === "" ? "Dosya baştan sona hatasız çözülüyor." : decode.slice(0, 200),
    );
    const black = ffmpegReport(["-i", paths.video, "-vf", "blackdetect=d=0.3:pix_th=0.08", "-an", "-f", "null", "-"]);
    const blacks = [...black.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)]
      .map((m) => [Number(m[1]), Number(m[2])])
      // The fade at the very start and end is meant to be dark.
      .filter(([from, to]) => from > 0.5 && to < duration - 0.6);
    add(
      "siyah",
      "Siyah kare",
      blacks.length === 0 ? "gecti" : "kaldi",
      blacks.length === 0
        ? "Filmin içinde siyah bölüm yok."
        : `Siyah bölümler: ${blacks.map(([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)}`).join(", ")} sn.`,
    );
    const frozen = ffmpegReport(["-i", paths.video, "-vf", "freezedetect=n=0.0008:d=1.5", "-an", "-f", "null", "-"]);
    const freezes = [...frozen.matchAll(/freeze_duration: ([\d.]+)/g)].map((m) => Number(m[1]));
    add(
      "donma",
      "Donmuş görüntü",
      freezes.length === 0 ? "gecti" : "uyari",
      freezes.length === 0
        ? "1,5 saniyeden uzun hareketsiz görüntü yok."
        : `${freezes.length} hareketsiz bölüm (en uzunu ${Math.max(...freezes).toFixed(1)} sn).`,
    );
    if (!audio) {
      add("ses", "Ses", "kaldi", "Dosyada ses yok.");
    } else {
      const level = loudness(paths.video);
      add(
        "ses",
        "Ses düzeyi",
        audio.codec_name === "aac" && level.integrated > -17.5 && level.integrated < -12.5 && level.truePeak <= -0.8
          ? "gecti"
          : "uyari",
        `${audio.codec_name}, ${level.integrated.toFixed(1)} LUFS, tepe ${level.truePeak.toFixed(1)} dB.`,
      );
    }
    // A contact sheet: the middle of every shot, for the person who reviews.
    mkdirSync(path.dirname(paths.sheet), { recursive: true });
    const times = plan.shots.map((shot, i) => shot.start + lengths[i] / 2);
    const inputs = times.flatMap((t) => ["-ss", t.toFixed(2), "-i", paths.video]);
    const columns = Math.ceil(times.length / 2);
    const scaled = times.map((_, i) => `[${i}:v]trim=end_frame=1,scale=270:480[s${i}]`).join(";");
    const padding = columns * 2 - times.length;
    const blanks = Array.from({ length: padding }, (_, i) => `color=black:s=270x480:d=1[b${i}]`).join(";");
    const all = [...times.map((_, i) => `[s${i}]`), ...Array.from({ length: padding }, (_, i) => `[b${i}]`)].join("");
    ffmpeg([
      ...inputs,
      "-filter_complex",
      `${scaled}${blanks ? `;${blanks}` : ""};${all}xstack=inputs=${columns * 2}:layout=${Array.from(
        { length: columns * 2 },
        (_, i) => `${(i % columns) * 270}_${Math.floor(i / columns) * 480}`,
      ).join("|")}[out]`,
      "-map",
      "[out]",
      "-frames:v",
      "1",
      "-q:v",
      "3",
      paths.sheet,
    ]);
  }

  const count = (s: Check["sonuc"]) => checks.filter((c) => c.sonuc === s).length;
  const result = {
    sonuc: (count("kaldi") > 0 ? "kaldi" : count("uyari") > 0 ? "uyari" : "gecti") as Check["sonuc"],
    gecti: count("gecti"),
    uyari: count("uyari"),
    kaldi: count("kaldi"),
    maddeler: checks,
    foy: existsSync(paths.sheet) ? relative(paths.sheet) : undefined,
  };
  return { plan, result };
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const { dizi, bolum } = parseEpisodeArgs(process.argv.slice(2));
  const { plan, result } = checkEpisode(dizi, bolum);
  const paths = episodePaths(dizi, bolum);
  const record = loadRecord(dizi, bolum, plan.baslik);
  record.kontrol = result;
  note(record, "kalite-kontrol", `${result.gecti} geçti, ${result.uyari} uyarı, ${result.kaldi} kaldı`);
  writeJson(paths.record, record);
  for (const check of result.maddeler) {
    console.log(`${check.sonuc.padEnd(6)} ${check.baslik}: ${check.ayrinti}`);
  }
  console.log(`Sonuç: ${result.sonuc}`);
  process.exitCode = result.kaldi > 0 ? 1 : 0;
}

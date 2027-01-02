/**
 * Produces one episode from its plan: timing, music and effects, picture,
 * mix, cover and automatic checks.
 *
 *   tsx scripts/dizi/uret.ts <dizi> <bölüm>            needs the narration
 *   tsx scripts/dizi/uret.ts <dizi> <bölüm> --taslak   animation draft
 *
 * Without a measured narration (bolum-NN.ses.json, written by sesle.py from
 * the owner's recording) the script refuses to run, unless a draft is asked
 * for. A draft is drawn to an estimate of the voice, carries music and
 * effects only, and is recorded as "ses-bekliyor": it exists so the
 * animation can be judged, and it is never reported as a finished episode.
 * No synthetic voice is ever put in the narrator's place.
 *
 * --goruntu=<file> reuses a picture that was already rendered from the same
 * plan (the render is the slow step: about one frame a second on four CPU
 * cores without a GPU).
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { ffmpeg, probe } from "../studio/lib/media";
import { conformEpisode } from "./conform";
import { checkEpisode } from "./kontrol";
import {
  episodePaths,
  loadRecord,
  note,
  parseEpisodeArgs,
  readJson,
  relative,
  ROOT,
  writeJson,
} from "./lib";
import { writeSound } from "./ses";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const { dizi, bolum } = parseEpisodeArgs(args.filter((a) => !a.startsWith("--")));
const draft = flags.includes("--taslak");
const reuse = flags.find((f) => f.startsWith("--goruntu="))?.slice("--goruntu=".length);

const paths = episodePaths(dizi, bolum);
const series = readJson<{ ad: string }>(paths.series);
const remotion = (command: string[]) =>
  execFileSync("npx", ["remotion", ...command], { cwd: ROOT, stdio: ["ignore", "inherit", "inherit"] });

const plan = conformEpisode(dizi, bolum);
const record = loadRecord(dizi, bolum, plan.baslik);
const measured = plan.zamanlama === "olculen";

const fail = (message: string): never => {
  record.durum = "hata";
  record.hata = message;
  note(record, "hata", message);
  writeJson(paths.record, record);
  throw new Error(message);
};

if (!measured && !draft) {
  record.durum = "ses-bekliyor";
  note(record, "ses-bekliyor", "Seslendirme kaydı yok; üretim başlatılmadı.");
  writeJson(paths.record, record);
  console.log(
    `${plan.id}: seslendirme kaydı yok. Kayıt yüklenince üretilir; yalnızca animasyon taslağı için --taslak.`,
  );
  process.exit(2);
}
if (measured && !existsSync(paths.recording)) {
  fail(`Ölçülmüş zamanlama var ama kayıt dosyası yok: ${relative(paths.recording)}`);
}

record.durum = "uretiliyor";
record.zamanlama = plan.zamanlama;
delete record.hata;
note(record, "uretim-basladi", measured ? "seslendirme kaydıyla" : "animasyon taslağı (seslendirmesiz)");
writeJson(paths.record, record);

try {
  mkdirSync(paths.work, { recursive: true });
  mkdirSync(path.dirname(paths.video), { recursive: true });

  // 1. Music and effects.
  const bed = path.join(paths.work, "altses.wav");
  writeSound(plan, bed);

  // 2. Picture.
  const props = path.join(paths.work, "props.json");
  writeJson(props, { plan, altyazi: true, guvenliAlan: false });
  const picture = path.join(paths.work, "goruntu.mp4");
  if (reuse) {
    copyFileSync(path.resolve(ROOT, reuse), picture);
  } else {
    remotion(["render", "DiziBolum", picture, `--props=${props}`, "--concurrency=4", "--timeout=240000", "--log=error"]);
  }
  const frames = Number(probe(picture).streams.find((s) => s.codec_type === "video")?.nb_read_frames);
  if (Math.abs(frames - Math.round(plan.sure * plan.fps)) > 2) {
    fail(`Görüntü ${frames} kare; plan ${Math.round(plan.sure * plan.fps)} kare istiyor.`);
  }

  // 3. Mix. The narration is used as recorded: one gain for the whole file,
  // no speed change, no filtering. The music steps back while it speaks.
  const common = ["-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-movflags", "+faststart", "-t", plan.sure.toFixed(3)];
  if (measured) {
    const timing = readJson<{ offset: number }>(paths.timing);
    const lead = Math.round(Math.max(0, timing.offset) * 1000);
    const skip = Math.max(0, -timing.offset).toFixed(3);
    ffmpeg([
      "-i", picture,
      "-i", bed,
      "-ss", skip, "-i", paths.recording,
      "-filter_complex",
      `[2:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${lead}:all=1,asplit=2[voice][key];` +
        `[1:a][key]sidechaincompress=threshold=0.02:ratio=6:attack=40:release=600[ducked];` +
        `[ducked]volume=0.55[bedmix];[voice][bedmix]amix=inputs=2:duration=longest:normalize=0,` +
        `loudnorm=I=-14:TP=-1.5:LRA=11,apad[out]`,
      "-map", "0:v", "-map", "[out]",
      ...common,
      paths.video,
    ]);
  } else {
    ffmpeg([
      "-i", picture,
      "-i", bed,
      "-filter_complex", "[1:a]loudnorm=I=-15:TP=-1.5:LRA=11,apad[out]",
      "-map", "0:v", "-map", "[out]",
      ...common,
      paths.video,
    ]);
  }

  // 4. Cover.
  const coverProps = path.join(paths.work, "kapak.json");
  writeJson(coverProps, { plan, diziAdi: series.ad });
  remotion(["still", "DiziKapak", paths.cover, `--props=${coverProps}`, "--image-format=jpeg", "--jpeg-quality=92", "--log=error"]);

  // 5. Checks.
  const { result } = checkEpisode(dizi, bolum);
  const info = probe(paths.video);
  record.video = {
    dosya: relative(paths.video),
    megabayt: Number((statSync(paths.video).size / 1e6).toFixed(1)),
    sure: Number(Number(info.format.duration).toFixed(2)),
    taslak: !measured,
    uretildi: new Date().toISOString(),
  };
  record.kapak = { dosya: relative(paths.cover) };
  record.kontrol = result;
  record.seslendirme.durum = measured ? "hizalandi" : "bekleniyor";
  if (result.kaldi > 0) {
    record.durum = "hata";
    record.hata = result.maddeler
      .filter((c) => c.sonuc === "kaldi")
      .map((c) => `${c.baslik}: ${c.ayrinti}`)
      .join(" | ");
    note(record, "kalite-kontrol-kaldi", record.hata);
  } else {
    // Only a person approves. A draft waits for the voice instead.
    record.durum = measured ? "inceleme" : "ses-bekliyor";
    note(
      record,
      measured ? "inceleme-bekliyor" : "taslak-hazir",
      `${result.gecti} geçti, ${result.uyari} uyarı`,
    );
  }
  writeJson(paths.record, record);
  for (const check of result.maddeler) {
    console.log(`${check.sonuc.padEnd(6)} ${check.baslik}: ${check.ayrinti}`);
  }
  console.log(`${plan.id}: ${record.durum} -> ${relative(paths.video)}`);
  process.exitCode = result.kaldi > 0 ? 1 : 0;
} catch (error) {
  if (record.durum !== "hata") {
    record.durum = "hata";
    record.hata = String((error as Error).message ?? error).slice(0, 500);
    note(record, "hata", record.hata);
    writeJson(paths.record, record);
  }
  throw error;
}

/**
 * Produces one film from its Master Film Plan.
 *
 *   npx tsx scripts/studio/produce.ts <production-id> [options]
 *
 *   --keep-narration   reuse the narration takes from the previous run
 *   --rerender 3,4     render only these segments again; keep the others
 *   --segments N       override the number of render segments
 *   --scale 0.5        draft: render at reduced size (never for delivery)
 *   --crf 21           x264 quality (lower is better and larger)
 *
 * The picture is rendered as frame ranges of the single master composition,
 * joined without re-encoding, and the whole-film mix is laid under the
 * joined picture. A film leaves here as "review": a person approves it.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { cpus } from "node:os";
import path from "node:path";
import { checkContinuity } from "../../src/studio/plan/continuity";
import { ffmpeg, probe } from "./lib/media";
import {
  filmProps,
  loadNarration,
  loadPlan,
  productionPaths,
  readJson,
  writeJson,
} from "./lib/production";
import { openSession, ROOT } from "./lib/render";
import { checkQuotas } from "./lib/quota";
import { loadAutomation } from "./lib/state";
import { conform, sourcePath } from "./conform";
import { handoff } from "./handoff";
import { standardProblems } from "./lib/standards";
import { mixFilm } from "./mix";
import { runQc } from "./qc";
import { writeScore } from "./score";
import { writeSubtitles } from "./subtitles";

const args = process.argv.slice(2);
const id = args[0];
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};
if (!id || id.startsWith("--")) {
  throw new Error(
    "Usage: produce.ts <production-id> [--keep-narration] [--scale 0.5]",
  );
}

type RecordEvent = { at: string; event: string; detail?: string };
export type ProductionRecord = {
  id: string;
  topicId: string;
  title: string;
  category: string;
  episode: number;
  status: "producing" | "failed" | "review" | "approved" | "shared";
  createdAt: string;
  updatedAt: string;
  video?: { file: string; megabytes: number; url?: string };
  cover?: { file: string; url?: string };
  subtitles?: { file: string };
  metrics?: Record<string, number>;
  qc?: { automated: string; pass: number; warn: number; fail: number };
  history: RecordEvent[];
};

const python = () => {
  const candidates = [
    process.env.STUDIO_PYTHON,
    path.join(ROOT, ".venv/bin/python"),
    "python3",
  ].filter((c): c is string => Boolean(c));
  return candidates.find((c) => c === "python3" || existsSync(c)) ?? "python3";
};

const narrate = () =>
  spawnSync(
    python(),
    [
      path.join(ROOT, "scripts/studio/narrate.py"),
      id,
      ...(flag("keep-narration") ? ["--keep", "--keep-all"] : []),
    ],
    { encoding: "utf8", maxBuffer: 1 << 28 },
  );

const narrationProblems = (run: ReturnType<typeof narrate>) => {
  const output = `${run.stdout}\n${run.stderr}`;
  const problems = output.split("PROBLEMS:")[1]?.trim();
  // The narration step explains itself on its last line when it refuses.
  const last = output.trim().split("\n").pop();
  return problems ?? last ?? `çıkış kodu ${run.status}`;
};

/**
 * A film with an authoring plan (plan.src.json) is narrated first; its
 * picture is then conformed to the measured narration. Returns the seconds
 * the narration took, or null when the film has no authoring plan.
 */
const conformToVoice = (): number | null => {
  const source = sourcePath(id);
  if (!existsSync(source)) {
    return null;
  }
  const paths = productionPaths(id);
  const stop = (reason: string): never => {
    const meta = readJson<{
      topic: { id: string; question: string; category: string };
      series: { episode: number };
    }>(source);
    const at = new Date().toISOString();
    const record: ProductionRecord = existsSync(paths.record)
      ? readJson<ProductionRecord>(paths.record)
      : {
          id,
          topicId: meta.topic.id,
          title: meta.topic.question,
          category: meta.topic.category,
          episode: meta.series.episode,
          status: "failed",
          createdAt: at,
          updatedAt: at,
          history: [],
        };
    record.status = "failed";
    record.updatedAt = at;
    record.history.push({ at, event: "Üretim durdu", detail: reason });
    if (!option("scale")) {
      writeJson(paths.record, record);
    }
    throw new Error(reason);
  };
  const began = Date.now();
  const run = narrate();
  if (run.status !== 0) {
    stop(`Seslendirme üretilemedi: ${narrationProblems(run)}`);
  }
  try {
    const { cues } = conform(id);
    console.log(`• Görüntü seslendirmeye göre yerleştirildi: ${cues} zaman`);
  } catch (error) {
    stop(`Plan seslendirmeye yerleştirilemedi: ${(error as Error).message}`);
  }
  return Number(((Date.now() - began) / 1000).toFixed(1));
};

const main = async () => {
  const paths = productionPaths(id);
  const narratedFirst = conformToVoice();
  const plan = loadPlan(id);
  const { fps, durationSeconds: duration } = plan.format;
  const frames = Math.round(duration * fps);
  // The panel's quality setting supplies the defaults; flags override it.
  const visual = readJson<{
    quality: string;
    qualities: Record<string, { scale: number; crf: number }>;
  }>(path.join(ROOT, "studio/config/visual.json"));
  const quality = visual.qualities[visual.quality] ?? { scale: 1, crf: 23 };
  const scale = Number(option("scale") ?? quality.scale);
  const crf = Number(option("crf") ?? quality.crf);
  const segments = Number(option("segments") ?? plan.format.renderSegments);
  const draft = scale !== 1;
  mkdirSync(paths.work, { recursive: true });
  mkdirSync(path.dirname(paths.output), { recursive: true });

  const now = () => new Date().toISOString();
  const record: ProductionRecord = existsSync(paths.record)
    ? readJson<ProductionRecord>(paths.record)
    : {
        id,
        topicId: plan.topic.id,
        title: plan.topic.question,
        category: plan.topic.category,
        episode: plan.series.episode,
        status: "producing",
        createdAt: now(),
        updatedAt: now(),
        history: [],
      };
  const log = (event: string, detail?: string) => {
    record.history.push({ at: now(), event, detail });
    record.updatedAt = now();
    console.log(`• ${event}${detail ? `: ${detail}` : ""}`);
  };
  const save = () => {
    if (!draft) {
      writeJson(paths.record, record);
    }
  };
  const fail = (reason: string): never => {
    record.status = "failed";
    log("Üretim durdu", reason);
    save();
    throw new Error(reason);
  };
  const metrics: Record<string, number> = {};
  const timed = async <T>(
    name: string,
    work: () => T | Promise<T>,
  ): Promise<T> => {
    const began = Date.now();
    const result = await work();
    metrics[name] = Number(((Date.now() - began) / 1000).toFixed(1));
    return result;
  };
  const total = Date.now();
  record.status = "producing";
  log(
    "Üretim başladı",
    draft ? `taslak, ölçek ${scale}` : `${segments} parça, CRF ${crf}`,
  );

  // 1. The plan has to hold together before anything is rendered. A plan
  // written to the current standard also has to meet all of it.
  if (plan.standard >= 2) {
    const problems = standardProblems(plan);
    if (problems.length) {
      fail(`Plan kalite standardını karşılamıyor: ${problems.join(" ")}`);
    }
  }
  const first = checkContinuity(plan, null);
  if (!first.ok) {
    fail(`Plan süreklilik denetiminden geçmedi: ${first.errors.join(" | ")}`);
  }

  // 2. Narration: one voice, one pass over the script.
  if (narratedFirst === null) {
    await timed("narrationSeconds", () => {
      const run = narrate();
      if (run.status !== 0) {
        fail(`Seslendirme üretilemedi: ${narrationProblems(run)}`);
      }
    });
  } else {
    metrics.narrationSeconds = narratedFirst;
  }
  const narration = loadNarration(id);
  const second = checkContinuity(plan, narration);
  writeJson(paths.continuity, second);
  if (!second.ok) {
    fail(
      `Seslendirmeyle birlikte süreklilik denetimi başarısız: ${second.errors.join(" | ")}`,
    );
  }
  log("Seslendirme hazır", `${narration?.lines.length} satır doğrulandı`);

  // 3. Score and sound design, then the whole-film mix.
  await timed("scoreSeconds", () => writeScore(plan, paths.score));
  const mix = await timed("mixSeconds", () =>
    mixFilm(paths.score, paths.voice, paths.mix, duration),
  );
  log(
    "Ses miksi hazır",
    `${mix.integrated.toFixed(1)} LUFS, tepe ${mix.truePeak.toFixed(1)} dBFS`,
  );

  // 4. Picture: frame ranges of the one composition, same settings for all.
  const session = await timed("bundleSeconds", () =>
    openSession(filmProps(id)),
  );
  // One browser per segment, all at once: each browser draws with its own
  // GPU process, so four segments use four cores. The segments are still
  // frame ranges of the same composition, rendered with identical settings.
  const workers = Math.max(1, Math.min(segments, cpus().length));
  const browsers = [session];
  while (browsers.length < workers) {
    browsers.push(await openSession(filmProps(id), session.serveUrl));
  }
  const closeAll = () => Promise.all(browsers.map((b) => b.close()));
  const renderBegan = Date.now();
  const ranges = Array.from({ length: segments }, (_, i) => ({
    index: i,
    from: Math.round((i * frames) / segments),
    to: Math.round(((i + 1) * frames) / segments) - 1,
    part: path.join(paths.work, `part-${i + 1}.mp4`),
  }));
  const renderOne = async (
    range: (typeof ranges)[number],
    browser: typeof session,
  ) => {
    // A failed segment is rendered again, on its own; the others are kept.
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const seconds = await browser.segment(
          [range.from, range.to],
          range.part,
          {
            crf,
            scale,
            tabs: workers > 1 ? 2 : undefined,
          },
        );
        const got = Number(probe(range.part).streams[0].nb_read_frames);
        if (got !== range.to - range.from + 1) {
          throw new Error(
            `${got} kare üretildi, ${range.to - range.from + 1} bekleniyordu`,
          );
        }
        metrics[`segment${range.index + 1}Seconds`] = Number(
          seconds.toFixed(1),
        );
        log(
          `Parça ${range.index + 1}/${segments} render edildi`,
          `kare ${range.from}-${range.to}, ${seconds.toFixed(0)} sn`,
        );
        return;
      } catch (error) {
        if (attempt === 2) {
          throw new Error(
            `Parça ${range.index + 1} iki denemede de render edilemedi: ${(error as Error).message}`,
          );
        }
        log(
          `Parça ${range.index + 1} yeniden render ediliyor`,
          (error as Error).message,
        );
      }
    }
  };
  // After a defect in one stretch of the film, only the segments it touches
  // are rendered again; the others are reused as they are.
  const rerender = option("rerender")?.split(",").map(Number);
  const reusable = (range: (typeof ranges)[number]) =>
    Boolean(rerender) &&
    !rerender?.includes(range.index + 1) &&
    existsSync(range.part) &&
    Number(probe(range.part).streams[0].nb_read_frames) ===
      range.to - range.from + 1;
  const pending = ranges.filter((range) => !reusable(range));
  ranges
    .filter((range) => !pending.includes(range))
    .forEach((range) =>
      log(`Parça ${range.index + 1}/${segments} yeniden kullanıldı`),
    );
  try {
    await Promise.all(
      browsers.map(async (browser) => {
        for (let next = pending.shift(); next; next = pending.shift()) {
          await renderOne(next, browser);
        }
      }),
    );
  } catch (error) {
    await closeAll();
    fail((error as Error).message);
  }
  await Promise.all(browsers.slice(1).map((b) => b.close()));
  const parts = ranges.map((r) => r.part);
  const renderSeconds = (Date.now() - renderBegan) / 1000;
  metrics.renderSeconds = Number(renderSeconds.toFixed(1));
  metrics.secondsPerFrame = Number((renderSeconds / frames).toFixed(3));

  // 5. Join without re-encoding, then lay the mix under the joined picture.
  await timed("joinSeconds", () => {
    const list = path.join(paths.work, "parts.txt");
    writeFileSync(list, parts.map((p) => `file '${p}'`).join("\n"));
    ffmpeg([
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      list,
      "-c",
      "copy",
      paths.silent,
    ]);
    const output = draft
      ? paths.output.replace(/\.mp4$/, "-taslak.mp4")
      : paths.output;
    ffmpeg([
      "-i",
      paths.silent,
      "-i",
      paths.mix,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "256k",
      "-ar",
      "48000",
      "-t",
      String(duration),
      "-movflags",
      "+faststart",
      output,
    ]);
  });
  const joined = Number(probe(paths.silent).streams[0].nb_read_frames);
  if (joined !== frames) {
    await session.close();
    fail(`Birleştirilen görüntü ${joined} kare, ${frames} olmalı`);
  }
  log("Parçalar birleştirildi", `${frames} kare, yeniden kodlama yok`);

  if (draft) {
    await session.close();
    console.log(
      `Draft: ${path.relative(ROOT, paths.output.replace(/\.mp4$/, "-taslak.mp4"))}`,
    );
    console.log(JSON.stringify(metrics));
    return;
  }

  // 6. Cover.
  await timed("coverSeconds", () =>
    session.still(
      Math.round(plan.publish.coverAt * fps),
      paths.cover,
      1,
      filmProps(id, { cover: true }),
    ),
  );

  // 7. Automated quality control. A failing film is not offered for review.
  const qc = await timed("qcSeconds", () => runQc(id, session));
  await session.close();
  metrics.totalSeconds = Number(((Date.now() - total) / 1000).toFixed(1));
  metrics.megabytes = Number((statSync(paths.output).size / 1e6).toFixed(1));
  // A partial re-render says nothing about how long a film takes.
  record.metrics = rerender
    ? {
        ...record.metrics,
        rerenderSeconds: metrics.renderSeconds,
        megabytes: metrics.megabytes,
      }
    : metrics;
  record.qc = { automated: qc.automated, ...qc.summary };
  record.video = {
    file: path.relative(ROOT, paths.output),
    megabytes: metrics.megabytes,
  };
  record.cover = { file: path.relative(ROOT, paths.cover) };
  // The same captions as a separate file, for platforms that take one.
  record.subtitles = {
    file: path.relative(ROOT, writeSubtitles(id).file),
  };
  if (qc.automated !== "pass") {
    const failed = qc.checks
      .filter((c) => c.status === "fail")
      .map((c) => c.title);
    fail(`Otomatik kalite kontrol başarısız: ${failed.join(", ")}`);
  }
  // Measure the free limits after every film, for the panel.
  checkQuotas(loadAutomation());
  record.status = "review";
  log(
    "Otomatik kalite kontrol geçti",
    `${qc.summary.pass} geçti, ${qc.summary.warn} uyarı`,
  );
  log("İnceleme bekliyor", "Yayın için kullanıcı onayı gerekli");
  save();
  handoff(id);
  rmSync(path.join(paths.work, "frames"), { recursive: true, force: true });
  console.log(
    `Film: ${path.relative(ROOT, paths.output)} (${metrics.megabytes} MB, ${metrics.totalSeconds} sn)`,
  );
};

main().catch((error) => {
  console.error(error.message ?? error);
  // Whatever stopped the run, the record must not stay "producing".
  const file = productionPaths(id).record;
  if (existsSync(file)) {
    const record = readJson<ProductionRecord>(file);
    if (record.status === "producing") {
      record.status = "failed";
      record.updatedAt = new Date().toISOString();
      record.history.push({
        at: record.updatedAt,
        event: "Üretim durdu",
        detail: String(error.message ?? error).slice(0, 400),
      });
      writeJson(file, record);
    }
  }
  process.exit(1);
});

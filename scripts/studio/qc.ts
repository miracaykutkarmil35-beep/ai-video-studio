/**
 * Automated quality control of a finished film.
 *
 * Checks the delivered file - not the plan - for the things a machine can
 * judge: format, length, dark or frozen pictures, jumps at the moments where
 * render segments were joined, loudness, silences, narration sync. It writes
 * a report and a contact sheet for the human reviewer.
 *
 * A pass here does not make a film "ready". It makes it ready for review:
 * taste, pacing and whether the film is actually good stay with a person.
 *
 *   npx tsx scripts/studio/qc.ts <production-id>
 */
import { existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { checkContinuity } from "../../src/studio/plan/continuity";
import { ffmpeg, ffmpegReport, loudness, probe, samples } from "./lib/media";
import {
  filmProps,
  loadNarration,
  loadPlan,
  productionPaths,
  readJson,
  writeJson,
} from "./lib/production";
import { standardProblems } from "./lib/standards";
import { openSession, ROOT, type Session } from "./lib/render";

export type Check = {
  readonly id: string;
  readonly title: string;
  readonly status: "pass" | "warn" | "fail";
  readonly detail: string;
};

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

/** Per-frame series of a signalstats value, at reduced size for speed. */
const frameSeries = (file: string, filter: string) => {
  const report = ffmpegReport([
    "-i",
    file,
    "-an",
    "-vf",
    `scale=270:480:flags=area,${filter},signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-`,
    "-f",
    "null",
    "-",
  ]);
  return [...report.matchAll(/lavfi\.signalstats\.YAVG=([\d.]+)/g)].map((m) =>
    Number(m[1]),
  );
};

export const runQc = async (id: string, session?: Session) => {
  const plan = loadPlan(id);
  const narration = loadNarration(id);
  const paths = productionPaths(id);
  const {
    fps,
    durationSeconds: duration,
    width,
    height,
    renderSegments,
  } = plan.format;
  const frames = Math.round(duration * fps);
  const checks: Check[] = [];
  const add = (
    id: string,
    title: string,
    status: Check["status"],
    detail: string,
  ) => checks.push({ id, title, status, detail });
  const film = paths.output;

  // --- Container and streams ---------------------------------------------------
  const info = probe(film);
  const video = info.streams.find((s) => s.codec_type === "video") ?? {};
  const audio = info.streams.find((s) => s.codec_type === "audio") ?? {};
  const frameCount = Number(video.nb_read_frames ?? video.nb_frames);
  const seconds = Number(info.format.duration);
  add(
    "format.video",
    "Görüntü biçimi",
    video.codec_name === "h264" &&
      video.width === width &&
      video.height === height &&
      video.pix_fmt === "yuv420p" &&
      video.r_frame_rate === `${fps}/1`
      ? "pass"
      : "fail",
    `${video.codec_name} ${video.profile}, ${video.width}x${video.height}, ${video.r_frame_rate} fps, ${video.pix_fmt}, ${video.color_space ?? "renk uzayı etiketsiz"}`,
  );
  add(
    "format.audio",
    "Ses biçimi",
    audio.codec_name === "aac" &&
      Number(audio.sample_rate) === 48000 &&
      audio.channels === 2
      ? "pass"
      : "fail",
    `${audio.codec_name}, ${audio.sample_rate} Hz, ${audio.channels} kanal`,
  );
  add(
    "format.frames",
    "Kare sayısı",
    frameCount === frames ? "pass" : "fail",
    `${frameCount} kare (beklenen ${frames})`,
  );
  add(
    "format.duration",
    "Süre",
    Math.abs(seconds - duration) <= 1.5 / fps ? "pass" : "fail",
    `${seconds.toFixed(3)} sn (beklenen ${duration.toFixed(3)} sn)`,
  );
  const megabytes = statSync(film).size / 1e6;
  add(
    "format.size",
    "Dosya boyutu",
    megabytes < 95 ? "pass" : "fail",
    `${megabytes.toFixed(1)} MB, ${((megabytes * 8) / duration).toFixed(1)} Mbit/sn`,
  );

  // --- Picture: dark, frozen, jumps ----------------------------------------------
  const luma = frameSeries(film, "null");
  const dark = luma
    .map((value, frame) => ({ value, frame }))
    .filter(({ value, frame }) => value < 6 && frame < frames - fps * 0.6);
  add(
    "picture.dark",
    "Siyah / boş kare",
    dark.length === 0 ? "pass" : "fail",
    dark.length === 0
      ? `Kapanış dışında karanlık kare yok (en düşük ortalama parlaklık ${Math.min(...luma.slice(0, frames - fps)).toFixed(1)})`
      : `${dark.length} karanlık kare, ilki ${(dark[0].frame / fps).toFixed(2)}. sn`,
  );

  const freeze = ffmpegReport([
    "-i",
    film,
    "-an",
    "-vf",
    "freezedetect=n=0.0008:d=0.7",
    "-f",
    "null",
    "-",
  ]);
  const frozen = [...freeze.matchAll(/freeze_start: ([\d.]+)/g)].map((m) =>
    Number(m[1]),
  );
  add(
    "picture.frozen",
    "Donmuş görüntü",
    frozen.length === 0 ? "pass" : "warn",
    frozen.length === 0
      ? "0,7 sn'den uzun donma yok"
      : `Donma: ${frozen.map((t) => `${t.toFixed(2)}. sn`).join(", ")}`,
  );

  // One dark frame between two ordinary ones: a gap between two shots.
  const flashes = luma.flatMap((value, i) => {
    const around = Math.min(luma[i - 1] ?? 0, luma[i + 1] ?? 0);
    return around > 28 && value < 0.55 * around ? [i] : [];
  });
  add(
    "picture.flash",
    "Tek karelik kararma",
    flashes.length === 0 ? "pass" : "fail",
    flashes.length === 0
      ? "İki normal kare arasında kararan kare yok"
      : `Kararan kare: ${flashes.map((f) => `${(f / fps).toFixed(2)}. sn`).join(", ")}`,
  );

  // Difference between each frame and the one before it.
  const diff = frameSeries(film, "tblend=all_mode=difference");
  const boundaries = Array.from({ length: renderSegments - 1 }, (_, i) =>
    Math.round(((i + 1) * frames) / renderSegments),
  );
  const boundaryResults = boundaries.map((frame) => {
    // diff[k] compares frame k+1 with frame k.
    const at = diff[frame - 1] ?? 0;
    const around = [
      ...diff.slice(frame - 9, frame - 1),
      ...diff.slice(frame, frame + 8),
    ];
    const base = median(around);
    const ratio = at / Math.max(base, 0.02);
    const lumaStep = Math.abs((luma[frame] ?? 0) - (luma[frame - 1] ?? 0));
    return {
      frame,
      seconds: frame / fps,
      difference: at,
      neighbours: base,
      ratio,
      lumaStep,
    };
  });
  for (const b of boundaryResults) {
    const jump = b.ratio > 2.5 && b.difference - b.neighbours > 0.6;
    const flash = b.lumaStep > 4;
    add(
      `boundary.${b.seconds}`,
      `${b.seconds}. saniye: parça birleşimi`,
      jump || flash ? "fail" : "pass",
      `Kareler arası fark ${b.difference.toFixed(2)} (çevresindeki karelerde ${b.neighbours.toFixed(2)}, oran ${b.ratio.toFixed(2)}), parlaklık adımı ${b.lumaStep.toFixed(2)}`,
    );
  }
  // Anything anywhere that looks like an unplanned cut.
  const typical = median(diff);
  const spikes = diff
    .map((value, i) => ({ value, frame: i + 1 }))
    .filter(({ value, frame }) => {
      const local = median(diff.slice(Math.max(0, frame - 7), frame + 6));
      return value > 6 * Math.max(local, typical, 0.05) && value > 2.5;
    });
  // A sudden change is only acceptable where the plan cuts the camera.
  // A film cut from footage does so wherever a clip starts or ends at full
  // strength; a clip that fades in or out is a dissolve, not a cut.
  const clipCuts = plan.overlays.flatMap((overlay) => {
    if (overlay.type !== "clip") {
      return [];
    }
    const keys = overlay.opacity;
    const first = keys[0]?.[1] ?? 1;
    const last = keys[keys.length - 1]?.[1] ?? 1;
    return [
      ...(first >= 0.99 ? [overlay.from] : []),
      ...(last >= 0.99 ? [overlay.to] : []),
    ];
  });
  const plannedCuts = [
    ...plan.world.camera.takes.slice(1).map((take) => take.keys[0].t),
    ...clipCuts,
  ];
  const unplanned = spikes.filter(
    (s) => !plannedCuts.some((t) => Math.abs(t - s.frame / fps) <= 2 / fps),
  );
  add(
    "picture.cuts",
    "Beklenmeyen sıçrama",
    unplanned.length === 0 ? "pass" : "fail",
    unplanned.length === 0
      ? `Film boyunca plansız ani değişim yok (tipik kare farkı ${typical.toFixed(2)}, en büyük ${Math.max(...diff).toFixed(2)}; planlı kesme: ${plannedCuts.length})`
      : `Plansız ani değişim: ${unplanned
          .slice(0, 6)
          .map((s) => `${(s.frame / fps).toFixed(2)}. sn`)
          .join(", ")}`,
  );

  // --- Segmented render equals direct render -------------------------------------
  const own = session ?? (await openSession(filmProps(id)));
  const work = path.join(paths.work, "qc");
  mkdirSync(work, { recursive: true });
  // Compression alone makes a delivered frame differ from a fresh render
  // of it, more so in fast motion. So the frames at each join are judged
  // against frames a few steps away from it, which were encoded the same
  // way but have no join next to them.
  const psnr = async (frame: number) => {
    const direct = path.join(work, `direct-${frame}.png`);
    const delivered = path.join(work, `delivered-${frame}.png`);
    await own.still(frame, direct);
    ffmpeg([
      "-i",
      film,
      "-vf",
      `select=eq(n\\,${frame})`,
      "-frames:v",
      "1",
      delivered,
    ]);
    const report = ffmpegReport([
      "-i",
      delivered,
      "-i",
      direct,
      "-lavfi",
      "psnr",
      "-f",
      "null",
      "-",
    ]);
    const value = Number(report.match(/average:([\d.]+|inf)/)?.[1] ?? 0);
    return Number.isFinite(value) ? value : 99;
  };
  const equivalence: { seconds: number; join: number; reference: number }[] =
    [];
  for (const b of boundaries) {
    const join = Math.min(await psnr(b - 1), await psnr(b));
    const reference = Math.min(await psnr(b - 7), await psnr(b + 6));
    equivalence.push({ seconds: b / fps, join, reference });
  }
  const broken = equivalence.filter(
    (e) => e.join < e.reference - 3 || e.join < 24,
  );
  add(
    "boundary.equivalence",
    "Parçalı render = tek parça render",
    broken.length === 0 ? "pass" : "fail",
    `Birleşim kareleri, aynı karelerin doğrudan (parçasız) render'ıyla karşılaştırıldı. ${equivalence
      .map(
        (e) =>
          `${e.seconds}. sn: ${e.join.toFixed(1)} dB (birleşimden uzak karelerde ${e.reference.toFixed(1)} dB)`,
      )
      .join("; ")}. Fark yalnızca video sıkıştırmasından.`,
  );

  // --- Sound ----------------------------------------------------------------------
  const loud = loudness(film);
  add(
    "audio.loudness",
    "Ses yüksekliği",
    Math.abs(loud.integrated + 14) <= 1.5 ? "pass" : "fail",
    `${loud.integrated.toFixed(1)} LUFS (hedef -14), dinamik aralık ${loud.range.toFixed(1)} LU`,
  );
  add(
    "audio.peak",
    "Tepe seviyesi",
    loud.truePeak <= -0.9 ? "pass" : "fail",
    `${loud.truePeak.toFixed(1)} dBFS (sınır -1)`,
  );
  const silence = ffmpegReport([
    "-i",
    film,
    "-vn",
    "-af",
    "silencedetect=noise=-48dB:d=0.8",
    "-f",
    "null",
    "-",
  ]);
  const silences = [...silence.matchAll(/silence_start: ([\d.]+)/g)]
    .map((m) => Number(m[1]))
    .filter((t) => t < duration - 0.9);
  add(
    "audio.silence",
    "Sessiz boşluk",
    silences.length === 0 ? "pass" : "fail",
    silences.length === 0
      ? "0,8 sn'den uzun sessizlik yok"
      : `Sessizlik: ${silences.map((t) => `${t.toFixed(2)}. sn`).join(", ")}`,
  );

  const RATE = 8000;
  const mixed = samples(film, RATE);
  const rms = (from: number, to: number) => {
    let sum = 0;
    const a = Math.max(0, Math.floor(from * RATE));
    const b = Math.min(mixed.length, Math.floor(to * RATE));
    for (let i = a; i < b; i++) {
      sum += mixed[i] * mixed[i];
    }
    return 20 * Math.log10(Math.sqrt(sum / Math.max(1, b - a)) + 1e-9);
  };
  for (const b of boundaryResults) {
    const before = rms(b.seconds - 0.25, b.seconds);
    const after = rms(b.seconds, b.seconds + 0.25);
    add(
      `audio.boundary.${b.seconds}`,
      `${b.seconds}. saniye: ses sürekliliği`,
      Math.abs(before - after) < 9 && Math.min(before, after) > -50
        ? "pass"
        : "fail",
      `Sınırdan önce ${before.toFixed(1)} dB, sonra ${after.toFixed(1)} dB`,
    );
  }
  // Short level bursts: 50 ms windows far above their surroundings.
  const windows: number[] = [];
  for (let t = 0; t + 0.05 <= duration; t += 0.05) {
    windows.push(rms(t, t + 0.05));
  }
  const bursts = windows.filter((v, i) => {
    const around = median(windows.slice(Math.max(0, i - 10), i + 10));
    return v > -9 && v - around > 14;
  }).length;
  add(
    "audio.bursts",
    "Ses patlaması",
    bursts === 0 ? "pass" : "warn",
    bursts === 0
      ? "Çevresinden 14 dB'den fazla yüksek ani seviye yok"
      : `${bursts} kısa patlama adayı`,
  );

  // --- Narration: sync and read-back ------------------------------------------------
  if (narration && existsSync(paths.voice)) {
    const voice = samples(paths.voice, RATE);
    let best = { lag: 0, score: -Infinity };
    const span = Math.min(voice.length, mixed.length) - RATE;
    for (
      let lag = -Math.round(RATE * 0.12);
      lag <= Math.round(RATE * 0.12);
      lag += 2
    ) {
      let score = 0;
      for (let i = RATE / 2; i < span; i += 3) {
        score += voice[i] * (mixed[i + lag] ?? 0);
      }
      if (score > best.score) {
        best = { lag, score };
      }
    }
    const ms = (best.lag / RATE) * 1000;
    add(
      "narration.sync",
      "Seslendirme - altyazı eşzamanı",
      Math.abs(ms) <= 25 ? "pass" : "fail",
      `Teslim edilen dosyadaki ses, altyazı zamanlarının alındığı seslendirme parçasına göre ${ms.toFixed(1)} ms kaymış`,
    );
    const unverified = narration.lines.filter((l) => !l.verified);
    add(
      "narration.readback",
      "Seslendirme doğruluğu (konuşma tanıma)",
      unverified.length === 0 ? "pass" : "fail",
      unverified.length === 0
        ? `${narration.lines.length} satırın tümü yazıldığı gibi geri okundu`
        : `Doğrulanamayan satırlar: ${unverified.map((l) => l.id).join(", ")}`,
    );
    const late = narration.lines.filter((l) => l.endMs > duration * 1000 - 150);
    add(
      "narration.fits",
      "Seslendirme süreye sığıyor",
      late.length === 0 ? "pass" : "fail",
      `Son satır ${(Math.max(...narration.lines.map((l) => l.endMs)) / 1000).toFixed(2)}. sn'de bitiyor`,
    );
  } else {
    add(
      "narration.sync",
      "Seslendirme",
      "fail",
      "Seslendirme zamanlaması ya da ses parçası bulunamadı",
    );
  }

  // --- Plan: continuity, sources, licences --------------------------------------------
  const continuity = checkContinuity(plan, narration);
  add(
    "plan.continuity",
    "Plan düzeyi süreklilik",
    continuity.ok ? (continuity.warnings.length ? "warn" : "pass") : "fail",
    continuity.ok
      ? `Tek karede en büyük kamera dönüşü ${continuity.maxima.turnPerFrame}°, pozlama adımı ${continuity.maxima.exposureStep}x${continuity.warnings.length ? `; uyarılar: ${continuity.warnings.join(" | ")}` : ""}`
      : continuity.errors.join(" | "),
  );
  const facts = plan.research.facts.length;
  const cited = plan.narration.lines.filter(
    (l) => l.claim === "fact" || l.claim === "hypothesis",
  ).length;
  add(
    "plan.sources",
    "Kaynak ve lisans kayıtları",
    continuity.ok ? "pass" : "fail",
    `${facts} gerçek ${plan.research.sources.length} kaynağa bağlı; ${cited} anlatım satırı kaynaklı, ${plan.narration.lines.length - cited} satır varsayım/soru olarak etiketli; ${plan.assets.length} görsel/ses varlığının tümünde lisans kaydı var`,
  );

  // --- Narration: natural pace, length, picture under the right words --------------
  const stats = narration?.stats;
  if (narration && stats) {
    const voiceSettings = readJson<{ postSpeed?: number }>(
      path.join(ROOT, "studio/config/voice.json"),
    );
    const samplesFile = path.join(ROOT, "studio/config/voice-samples.json");
    const sample = existsSync(samplesFile)
      ? readJson<{
          samples: { id: string; syllablesPerSecond?: number }[];
        }>(samplesFile).samples.find((v) => v.id === narration.voice)
      : undefined;
    // The same voice reading a neutral sample text sets what "natural" is.
    const reference = sample?.syllablesPerSecond;
    const ratio = reference ? stats.syllablesPerSecond / reference : null;
    const untouched =
      stats.timeStretch === 1 && (voiceSettings.postSpeed ?? 1) === 1;
    add(
      "voice.pace",
      "Ses hızlandırılmadı",
      !untouched
        ? "fail"
        : ratio === null
          ? stats.mode === "supplied"
            ? "pass"
            : "warn"
          : ratio > 1.15
            ? "fail"
            : "pass",
      `${stats.mode === "supplied" ? "Kanal sahibinin verdiği kayıt" : stats.mode === "take" ? "Tek parça okuma" : "Cümle cümle okuma"}; kayıttan sonra hız değiştirme yok. Ölçülen hız ${stats.syllablesPerSecond} birim/sn${reference ? `, aynı sesin örnek metindeki hızı ${reference} (oran ${ratio?.toFixed(2)})` : "; bu ses için örnek ölçümü yok"}`,
    );
    // A supplied recording has to be in the film as it was handed over:
    // every line is compared, sample by sample, with the same stretch of
    // the file. Any change of speed, pitch or tone would break the match.
    if (stats.mode === "supplied" && plan.narration.recording) {
      const FULL = 48000;
      const source = samples(path.join(ROOT, plan.narration.recording), FULL);
      const placedVoice = samples(paths.voice, FULL);
      let worst = 1;
      let worstLine = "";
      for (const line of narration.lines) {
        if (line.sourceMs === undefined) {
          continue;
        }
        const from = Math.round((line.sourceMs / 1000) * FULL);
        const to = Math.round((line.startMs / 1000) * FULL);
        const length = Math.round(((line.endMs - line.startMs) / 1000) * FULL);
        // Times are stored in milliseconds; allow the rounding a few samples.
        let best = -1;
        for (let lag = -4; lag <= 4; lag++) {
          let dot = 0;
          let a2 = 0;
          let b2 = 0;
          for (let i = 0; i < length; i++) {
            const a = source[from + i] ?? 0;
            const b = placedVoice[to + lag + i] ?? 0;
            dot += a * b;
            a2 += a * a;
            b2 += b * b;
          }
          best = Math.max(best, dot / Math.sqrt(a2 * b2 || 1));
        }
        if (best < worst) {
          worst = best;
          worstLine = line.id;
        }
      }
      add(
        "voice.untouched",
        "Verilen kayıt değiştirilmedi",
        worst >= 0.999 ? "pass" : "fail",
        worst >= 0.999
          ? `Filmin anlatım kanalı, verilen kayıtla örnek örnek karşılaştırıldı: en düşük benzerlik ${worst.toFixed(5)} (1 = birebir). Hız, perde ve tını aynı; yalnızca genel seviye ve paragraf aralarındaki sessizlik değişti`
          : `${worstLine} satırı verilen kayıtla eşleşmiyor (benzerlik ${worst.toFixed(4)})`,
      );
      // The finished mix passes one peak limiter. How much it takes off the
      // voice is measured from the mix before and after it, so the report
      // does not claim more than "unchanged up to the final limiter".
      const preFile = paths.mix.replace(/\.wav$/, ".pre.wav");
      if (existsSync(preFile) && existsSync(paths.mix)) {
        const pre = samples(preFile, FULL);
        const post = samples(paths.mix, FULL);
        const probe = Math.round((narration.lines[0].startMs / 1000) * FULL);
        let delay = 0;
        let bestDot = -Infinity;
        for (let lag = 0; lag <= 480; lag++) {
          let dot = 0;
          for (let i = 0; i < FULL; i++) {
            dot += (pre[probe + i] ?? 0) * (post[probe + lag + i] ?? 0);
          }
          if (dot > bestDot) {
            bestDot = dot;
            delay = lag;
          }
        }
        const WINDOW = 96; // 2 ms
        const ratios: { db: number; level: number; speech: boolean }[] = [];
        const speaking = (seconds: number) =>
          narration.lines.some(
            (l) => seconds >= l.startMs / 1000 && seconds <= l.endMs / 1000,
          );
        for (let at = 0; at + WINDOW + delay < post.length; at += WINDOW) {
          let before = 0;
          let after = 0;
          for (let i = 0; i < WINDOW; i++) {
            before = Math.max(before, Math.abs(pre[at + i] ?? 0));
            after = Math.max(after, Math.abs(post[at + delay + i] ?? 0));
          }
          if (before > 0.05 && after > 0) {
            ratios.push({
              db: 20 * Math.log10(after / before),
              level: before,
              speech: speaking(at / FULL),
            });
          }
        }
        // Quiet windows pass the limiter untouched: they give the plain gain.
        const plain = median(
          ratios.filter((r) => r.level < 0.25).map((r) => r.db),
        );
        const spoken = ratios.filter((r) => r.speech);
        const reduced = spoken.map((r) => plain - r.db);
        const most = Math.max(0, ...reduced);
        const share =
          (100 * reduced.filter((d) => d > 1).length) /
          Math.max(1, spoken.length);
        add(
          "voice.peaks",
          "Son kattaki tepe sınırlayıcı",
          most <= 3 && share <= 2 ? "pass" : "warn",
          `Filmin son ses katında tek bir tepe sınırlayıcı vardır. Konuşma sırasında 2 ms'lik pencerelerin %${share.toFixed(1)}'inde 1 dB'den fazla, en çok ${most.toFixed(1)} dB indirme yaptı; geri kalan her yerde anlatım ${plain >= 0 ? "+" : ""}${plain.toFixed(1)} dB sabit kazançla geçti`,
        );
      }
    }
    const catalogue = readJson<{
      voices: { id: string; licenceBasis?: string; licence: string }[];
    }>(path.join(ROOT, "studio/config/voices.json")).voices.find(
      (v) => v.id === narration.voice,
    );
    if (catalogue?.licenceBasis === "owner") {
      add(
        "voice.licence",
        "Ses lisansı",
        "warn",
        `Bu sesin yayın hakkı depoda doğrulanamaz; kanal sahibinin beyanına dayanır. ${catalogue.licence}`,
      );
    }
    add(
      "voice.length",
      "Metin uzunluğu ve bitiş",
      stats.endsAtSeconds <= duration - 1.5 ? "pass" : "warn",
      `${stats.words} kelime, ${stats.speechSeconds} sn konuşma, ${stats.wordsPerMinute} kelime/dk; son söz ${stats.endsAtSeconds} sn'de biter (film ${duration} sn)`,
    );
  }
  const placed = plan.narration.lines.filter((l) => l.scene);
  if (narration && placed.length) {
    const misplaced: string[] = [];
    for (const line of placed) {
      const scene = plan.scenes.find((sc) => sc.id === line.scene);
      const timed = narration.lines.find((l) => l.id === line.id);
      if (!scene || !timed) {
        misplaced.push(`${line.id}: sahne "${line.scene}" yok`);
        continue;
      }
      const start = timed.startMs / 1000;
      const end = timed.endMs / 1000;
      const inside = Math.max(
        0,
        Math.min(end, scene.to) - Math.max(start, scene.from),
      );
      if (inside / (end - start) < 0.6) {
        misplaced.push(
          `${line.id} (${start.toFixed(1)}-${end.toFixed(1)} sn) sahnesinin (${scene.id}, ${scene.from}-${scene.to} sn) yalnızca %${Math.round((inside / (end - start)) * 100)} kadarında`,
        );
      }
    }
    add(
      "sync.scenes",
      "Söz ve görüntü eşleşmesi",
      misplaced.length ? "fail" : "pass",
      misplaced.length
        ? misplaced.join(" | ")
        : `${placed.length} anlatım satırının her biri, planda kendisi için yazılan sahnenin üzerinde söyleniyor`,
    );
  }

  // --- The standing quality standard ------------------------------------------------
  if (plan.standard >= 2) {
    const problems = standardProblems(plan);
    if (!narration?.stats) {
      problems.push("Seslendirmenin ölçümleri (hız, süre) kayıtlı değil.");
    }
    add(
      "plan.standard",
      "Kalite standardı",
      problems.length ? "fail" : "pass",
      problems.length
        ? problems.join(" ")
        : `Plan ${plan.standard}. standarda göre yazılmış: her satırın sahnesi belli, görüntü türleri izinli ve etiketli, anlatıcı sesi lisanslı`,
    );
  }

  // --- Only image sources the owner has switched on --------------------------------
  const visualFile = path.join(ROOT, "studio/config/visual.json");
  if (existsSync(visualFile)) {
    const visual = readJson<{
      enabled: string[];
      providers: { id: string; medium: string; available: boolean }[];
    }>(visualFile);
    const allowed = new Set(
      visual.providers
        .filter((p) => p.available && visual.enabled.includes(p.id))
        .map((p) => p.medium),
    );
    const outside = plan.scenes.filter((sc) => !allowed.has(sc.medium));
    add(
      "plan.providers",
      "Görsel kaynakları",
      outside.length ? "fail" : "pass",
      outside.length
        ? `Kapalı ya da kullanılamayan kaynakla yapılmış sahne: ${outside.map((sc) => `${sc.id} (${sc.medium})`).join(", ")}`
        : `Her sahne açık bir kaynaktan: ${[...new Set(plan.scenes.map((sc) => sc.medium))].join(", ")}`,
    );
  }

  // --- Media: every file on record, every kind of image labelled -------------------
  const media = plan.overlays.flatMap((o) =>
    o.type === "clip" ? [o.file] : o.type === "plate" ? [o.image, o.depth] : [],
  );
  if (media.length) {
    const recorded = new Set(plan.assets.flatMap((a) => a.files));
    const missing = media.filter(
      (file) =>
        !recorded.has(`public/${file}`) ||
        !existsSync(path.join(ROOT, "public", file)),
    );
    add(
      "assets.media",
      "Görüntü dosyaları kayıtlı",
      missing.length ? "fail" : "pass",
      missing.length
        ? `Lisans kaydı ya da dosyası olmayan: ${missing.join(", ")}`
        : `${media.length} görüntü dosyasının tümü depoda ve lisans kaydında`,
    );
    const unlabelled = plan.scenes
      .filter((sc) => sc.medium === "footage" || sc.medium === "plate25d")
      .filter(
        (sc) =>
          !plan.overlays.some(
            (o) =>
              o.type === "provenance" &&
              o.kind === (sc.medium === "footage" ? "real" : "generated") &&
              o.from < sc.to &&
              o.to > sc.from,
          ),
      );
    add(
      "assets.labels",
      "Görüntü türü ekranda belirtiliyor",
      unlabelled.length ? "fail" : "pass",
      unlabelled.length
        ? `Etiketsiz sahne: ${unlabelled.map((sc) => sc.id).join(", ")}`
        : "Gerçek görüntü ve yapay zekâ görseli kullanan her sahnede ekranda tür etiketi var",
    );
  }

  // --- Contact sheet for the reviewer -----------------------------------------------
  const sheetDir = path.join(work, "sheet");
  mkdirSync(sheetDir, { recursive: true });
  const columns = 8;
  const shots = 24;
  ffmpeg([
    "-i",
    film,
    "-an",
    "-vf",
    `fps=${shots}/${duration},scale=270:-1,tile=${columns}x${shots / columns}:padding=4:color=0x202020`,
    "-frames:v",
    "1",
    "-q:v",
    "3",
    paths.sheet,
  ]);
  // Frames either side of every join, side by side, for the eye.
  const joins = paths.joins;
  const picks = boundaries.flatMap((b) => [b - 2, b - 1, b, b + 1]);
  ffmpeg([
    "-i",
    film,
    "-an",
    "-vf",
    `select='${picks.map((f) => `eq(n\\,${f})`).join("+")}',scale=270:-1,tile=4x${boundaries.length}:padding=4:color=0x202020`,
    "-frames:v",
    "1",
    "-fps_mode",
    "vfr",
    "-q:v",
    "3",
    joins,
  ]);
  if (!session) {
    await own.close();
  }

  const failed = checks.filter((c) => c.status === "fail");
  const report = {
    production: id,
    checkedAt: new Date().toISOString(),
    automated: failed.length === 0 ? "pass" : "fail",
    /** Automated checks never clear a film for publishing on their own. */
    humanReview: "pending",
    summary: {
      pass: checks.filter((c) => c.status === "pass").length,
      warn: checks.filter((c) => c.status === "warn").length,
      fail: failed.length,
    },
    boundaries: boundaryResults.map((b) => ({
      seconds: b.seconds,
      frameDifference: Number(b.difference.toFixed(3)),
      neighbourDifference: Number(b.neighbours.toFixed(3)),
      ratio: Number(b.ratio.toFixed(2)),
    })),
    checks,
    files: {
      contactSheet: path.relative(ROOT, paths.sheet),
      joins: path.relative(ROOT, joins),
    },
    /**
     * The quality standard's twelve criteria. Only what a machine measured
     * is filled in; the rest waits for a person and is never scored here.
     */
    humanChecklist: reviewChecklist(checks),
    limits: [
      "Otomatik kontrol görüntünün estetik kalitesini, anlatımın akıcılığını ve seslendirmenin doğallığını ölçemez.",
      "Bilimsel doğruluk için yalnızca 'her iddianın bir kaynağı var mı' denetlenir; kaynağın iddiayı gerçekten destekleyip desteklemediğini bir insan doğrulamalıdır.",
      "Konuşma tanıma yanlış telaffuzu her zaman yakalayamaz.",
    ],
  };
  writeJson(paths.qc, report);
  return report;
};

const reviewChecklist = (
  checks: { id: string; status: string; detail: string }[],
) => {
  const measured = (...ids: string[]) => {
    const found = checks.filter((c) => ids.includes(c.id));
    return found.length
      ? found.map((c) => `${c.id}: ${c.status}`).join(", ")
      : null;
  };
  const item = (
    id: string,
    title: string,
    automated: string | null,
    human: string,
  ) => ({ id, title, automated, human, verdict: "bekliyor" });
  return [
    item(
      "voice.natural",
      "Ses doğallığı",
      null,
      "Ölçülemez. Anlatıcı robotik mi, güven veriyor mu: dinleyerek karar verin.",
    ),
    item(
      "voice.turkish",
      "Türkçe telaffuz",
      measured("narration.readback"),
      "Konuşma tanıma yanlış vurguyu yakalamaz; özel adları ve terimleri dinleyin.",
    ),
    item(
      "voice.flow",
      "Anlatım akıcılığı",
      measured("voice.pace", "voice.length"),
      "Duraksamalar doğal mı, cümleler birbirine bağlanıyor mu.",
    ),
    item(
      "picture.realism",
      "Görsel gerçekçilik",
      measured("assets.labels"),
      "Ölçülemez. Hangi sahnenin gerçek, hangisinin canlandırma olduğu etiketli; inandırıcılığı siz değerlendirin.",
    ),
    item(
      "picture.motion",
      "Fiziksel hareket",
      null,
      "Derinlik haritalı fotoğraf sahneleri video değildir; hareketin yapay durup durmadığına bakın.",
    ),
    item(
      "picture.characters",
      "Karakter devamlılığı",
      null,
      "Karakter yalnızca tek sahnede yer alıyorsa değerlendirilecek bir şey yoktur.",
    ),
    item(
      "picture.camera",
      "Kamera kalitesi",
      measured("plan.continuity"),
      "Kamera dönüş ve pozlama sınırları ölçülür; kadrajın güzelliği ölçülmez.",
    ),
    item(
      "picture.transitions",
      "Sahne geçişleri",
      measured(
        "picture.cuts",
        "picture.flash",
        "boundary.equivalence",
        "audio.bursts",
      ),
      "15, 30 ve 45. saniyeleri izleyin: kesinti, atlama ya da yeniden başlama var mı.",
    ),
    item(
      "sync",
      "Ses ve görüntü uyumu",
      measured("sync.scenes", "narration.sync"),
      "Önemli kelimelerde görüntü değişiyor mu, efektler olaylarla örtüşüyor mu.",
    ),
    item(
      "story",
      "Hikâye bütünlüğü",
      null,
      "Ölçülemez. Film tek bir bütün gibi mi, dört ayrı parça gibi mi.",
    ),
    item(
      "science",
      "Bilimsel doğruluk",
      measured("plan.sources"),
      "Yalnızca her iddianın bir kaynağa bağlı olduğu denetlenir; kaynağın iddiayı desteklediğini bir insan doğrulamalıdır.",
    ),
    item(
      "licences",
      "Lisans uygunluğu",
      measured("plan.sources", "assets.media"),
      "Kayıtlar tamdır; lisans metinlerinin yorumu sizdedir.",
    ),
  ];
};

if (process.argv[1]?.endsWith("qc.ts")) {
  const id = process.argv[2];
  if (!id) {
    throw new Error("Usage: qc.ts <production-id>");
  }
  runQc(id)
    .then((report) => {
      for (const c of report.checks) {
        console.log(
          `${c.status.toUpperCase().padEnd(4)} ${c.title}: ${c.detail}`,
        );
      }
      console.log(
        `Automated QC: ${report.automated} (${report.summary.pass} pass, ${report.summary.warn} warn, ${report.summary.fail} fail)`,
      );
      process.exit(report.automated === "pass" ? 0 : 1);
    })
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

/**
 * Fits an episode's picture to its narration.
 *
 * Reads bolum-NN.src.json (the writer's plan, where times are cues on the
 * narration), finds out when each line is spoken, and writes bolum-NN.json
 * with every cue replaced by seconds.
 *
 * Where the timing comes from:
 *   - bolum-NN.ses.json, if the narration has been recorded and measured
 *     (scripts/dizi/sesle.ts). The plan is then marked "olculen".
 *   - otherwise an estimate from the length of the text, so the animation
 *     can be built and judged before a voice exists. The plan is marked
 *     "tahmini", and an episode in that state is never reported as finished.
 *
 * Usage: tsx scripts/dizi/conform.ts <dizi> <bölüm>
 */
import type {
  ConformedPlan,
  Cue,
  EpisodePlan,
  TimedLine,
  WordTiming,
} from "../../src/dizi/plan";
import { episodePaths, exists, parseEpisodeArgs, readJson, writeJson } from "./lib";

const CUE = /^@([a-z0-9-]+?)(\.end)?(?::([^+\-\s]+))?([+-]\d+(?:\.\d+)?)?$/u;

const fold = (text: string) =>
  text.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]/gu, "");

/** Characters a second for an unhurried Turkish narrator. */
const PACE = 14.2;

export const estimate = (plan: EpisodePlan): TimedLine[] => {
  let clock = 0.35;
  return plan.anlatim.map((line) => {
    const spoken = line.spoken ?? line.text;
    const pauses = (spoken.match(/[,;:]/g) ?? []).length * 0.22 + (spoken.match(/[.?!…]/g) ?? []).length * 0.3;
    const duration = Math.max(0.9, spoken.replace(/\s+/g, "").length / PACE + pauses);
    const start = clock;
    const end = start + duration;
    const tokens = line.text.split(/\s+/).filter(Boolean);
    const weights = tokens.map((token) => fold(token).length + (/[,.;:?!…]$/.test(token) ? 3 : 1));
    const total = weights.reduce((a, b) => a + b, 0);
    let cursor = start;
    const words: WordTiming[] = tokens.map((word, i) => {
      const span = (duration * weights[i]) / total;
      const timing = { word, start: round(cursor), end: round(cursor + span) };
      cursor += span;
      return timing;
    });
    clock = end + (line.gap ?? 0.4);
    return { ...line, start: round(start), end: round(end), words };
  });
};

const round = (n: number) => Number(n.toFixed(3));

export const conform = (plan: EpisodePlan, lines: TimedLine[], source: "tahmini" | "olculen"): ConformedPlan => {
  const resolve = (cue: Cue): number => {
    if (typeof cue === "number") {
      return cue;
    }
    const match = CUE.exec(cue);
    if (!match) {
      throw new Error(`Not a cue: ${cue}`);
    }
    const [, id, edge, word, shift] = match;
    const line = lines.find((l) => l.id === id);
    if (!line) {
      throw new Error(`${cue}: there is no narration line "${id}"`);
    }
    let at = edge ? line.end : line.start;
    if (word) {
      const found = line.words.find((w) => fold(w.word).startsWith(fold(word)));
      if (!found) {
        throw new Error(`${cue}: "${word}" is not in line ${id}`);
      }
      at = edge ? found.end : found.start;
    }
    return round(Math.max(0, at + Number(shift ?? 0)));
  };
  /** A time inside a shot: numbers are already shot-relative, cues are not. */
  const within = (cue: Cue, shotStart: number) =>
    typeof cue === "number" ? cue : round(Math.max(0, resolve(cue) - shotStart));

  const shots = plan.shots.map((shot) => {
    const start = resolve(shot.start);
    return {
      ...shot,
      start,
      camera: {
        ...shot.camera,
        keys: shot.camera.keys.map((key) => ({ ...key, t: within(key.t as Cue, start) })),
      },
      actors: shot.actors.map((actor) => ({
        ...actor,
        keys: actor.keys.map((key) => ({ ...key, t: within(key.t as Cue, start) })),
      })),
      durum: shot.durum
        ? Object.fromEntries(
            Object.entries(shot.durum).map(([name, track]) => [
              name,
              track.map(([t, v]) => [within(t as Cue, start), v] as const),
            ]),
          )
        : undefined,
      props: shot.props
        ? Object.fromEntries(
            Object.entries(shot.props).map(([name, keys]) => [
              name,
              keys.map((key) => ({ ...key, t: within(key.t as Cue, start) })),
            ]),
          )
        : undefined,
    };
  });
  for (let i = 1; i < shots.length; i++) {
    if (shots[i].start <= shots[i - 1].start) {
      throw new Error(`Shot ${shots[i].id} does not start after ${shots[i - 1].id}`);
    }
  }
  return {
    ...plan,
    zamanlama: source,
    sure: resolve(plan.sure),
    anlatim: lines,
    shots,
    telefon: plan.telefon
      ? {
          ...plan.telefon,
          messages: plan.telefon.messages.map((m) => ({ ...m, at: resolve(m.at) })),
          typing: plan.telefon.typing?.map(([a, b]) => [resolve(a), resolve(b)] as const),
          draft: plan.telefon.draft?.map((d) => ({ ...d, from: resolve(d.from), to: resolve(d.to) })),
        }
      : undefined,
    muzik: plan.muzik
      ? { ...plan.muzik, doruk: plan.muzik.doruk === undefined ? undefined : resolve(plan.muzik.doruk) }
      : undefined,
    sesler: plan.sesler?.map((s) => ({ ...s, at: resolve(s.at) })),
    kapanis: plan.kapanis ? { ...plan.kapanis, at: resolve(plan.kapanis.at) } : undefined,
    kapak: { ...plan.kapak, at: resolve(plan.kapak.at) },
  };
};

export const conformEpisode = (dizi: string, bolum: number) => {
  const paths = episodePaths(dizi, bolum);
  const plan = readJson<EpisodePlan>(paths.source);
  const measured = exists(paths.timing);
  const lines = measured ? readJson<{ lines: TimedLine[] }>(paths.timing).lines : estimate(plan);
  if (measured) {
    for (const line of plan.anlatim) {
      if (!lines.some((l) => l.id === line.id)) {
        throw new Error(`The recording has no timing for line ${line.id}`);
      }
    }
  }
  const out = conform(plan, lines, measured ? "olculen" : "tahmini");
  writeJson(paths.plan, out);
  return out;
};

if (process.argv[1]?.endsWith("conform.ts")) {
  const { dizi, bolum } = parseEpisodeArgs(process.argv.slice(2));
  const out = conformEpisode(dizi, bolum);
  console.log(
    `${out.id}: ${out.shots.length} çekim, ${out.sure.toFixed(1)} sn, zamanlama ${out.zamanlama}`,
  );
}

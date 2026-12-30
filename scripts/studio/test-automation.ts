/**
 * Tests for the scheduling rules: which slot is due, how late runs are
 * handled, that nothing is produced twice and that topics never repeat.
 * No rendering. The conform test rewrites plan.json of the test film with
 * the same content; nothing else is written.
 *
 *   npx tsx scripts/studio/test-automation.ts
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  dueSlot,
  loadAutomation,
  loadTopics,
  localParts,
  nextTopic,
  type Automation,
  type Runs,
  type Topic,
} from "./lib/state";
import { conform } from "./conform";
import { loadNarration, loadPlan } from "./lib/production";
import { standardProblems } from "./lib/standards";
import { writeScore } from "./score";
import { toSrt } from "./subtitles";
import { masterFilmPlanSchema } from "../../src/studio/plan/schema";

const automation: Automation = {
  ...loadAutomation(),
  enabled: true,
  dailyCount: 4,
  slots: ["09:00", "12:00", "16:00", "20:00"],
  catchUpHours: 3,
  maxAttemptsPerSlot: 2,
};
const at = (local: string) => new Date(`${local}:00+03:00`);
const empty = (): Runs => ({ paused: null, slots: {} });
let passed = 0;
const test = (name: string, body: () => void) => {
  body();
  passed++;
  console.log(`ok  ${name}`);
};

test("Istanbul time is derived from the instant, not the machine's zone", () => {
  assert.deepEqual(
    localParts(new Date("2027-01-04T21:30:00Z"), "Europe/Istanbul"),
    {
      date: "2027-01-05",
      minutes: 30,
    },
  );
});
test("nothing is due before the first slot", () => {
  assert.equal(dueSlot(automation, empty(), at("2027-01-05T08:59")).key, null);
});
test("a slot is due from its minute", () => {
  assert.equal(
    dueSlot(automation, empty(), at("2027-01-05T09:00")).key,
    "2027-01-05T09:00",
  );
});
test("a job that starts 70 minutes late still produces its slot", () => {
  assert.equal(
    dueSlot(automation, empty(), at("2027-01-05T10:10")).key,
    "2027-01-05T09:00",
  );
});
test("a slot that was produced is not produced again", () => {
  const runs = empty();
  runs.slots["2027-01-05T09:00"] = {
    status: "review",
    attempts: 1,
    startedAt: "",
  };
  assert.equal(dueSlot(automation, runs, at("2027-01-05T09:47")).key, null);
});
test("a failed slot is retried once, then left alone", () => {
  const runs = empty();
  runs.slots["2027-01-05T09:00"] = {
    status: "failed",
    attempts: 1,
    startedAt: "",
  };
  assert.equal(
    dueSlot(automation, runs, at("2027-01-05T09:47")).key,
    "2027-01-05T09:00",
  );
  runs.slots["2027-01-05T09:00"].attempts = 2;
  assert.equal(dueSlot(automation, runs, at("2027-01-05T09:47")).key, null);
});
test("a slot missed by more than the catch-up window is skipped, not piled up", () => {
  const result = dueSlot(automation, empty(), at("2027-01-05T12:30"));
  assert.equal(result.key, "2027-01-05T12:00");
  assert.deepEqual(result.expired, ["2027-01-05T09:00"]);
});
test("one run handles one slot even when two are due", () => {
  const result = dueSlot(automation, empty(), at("2027-01-05T12:00"));
  assert.equal(result.key, "2027-01-05T09:00");
});
test("the daily count limits the slots that are used", () => {
  const two = { ...automation, dailyCount: 2 };
  assert.equal(dueSlot(two, empty(), at("2027-01-05T16:05")).key, null);
});
test("midnight in Istanbul starts a new day of slots", () => {
  const runs = empty();
  runs.slots["2027-01-05T20:00"] = {
    status: "review",
    attempts: 1,
    startedAt: "",
  };
  assert.equal(dueSlot(automation, runs, at("2027-01-05T22:30")).key, null);
  assert.equal(
    dueSlot(automation, runs, at("2027-01-06T09:07")).key,
    "2027-01-06T09:00",
  );
});

const topic = (id: string, extra: Partial<Topic>): Topic => ({
  id,
  question: id,
  category: "Uzay",
  priority: 2,
  kit: "world",
  status: "available",
  productionId: null,
  producedAt: null,
  ...extra,
});
test("used, reserved and skipped topics are never picked", () => {
  const picked = nextTopic(
    [
      topic("a", { status: "used" }),
      topic("b", { status: "reserved" }),
      topic("c", { status: "skipped" }),
      topic("d", { status: "review" }),
      topic("e", {}),
    ],
    null,
  );
  assert.equal(picked?.id, "e");
});
test("a topic the current visual kits cannot film is not picked", () => {
  assert.equal(nextTopic([topic("a", { kit: null })], null), null);
});
test("priority comes first, then a change of category", () => {
  const pool = [
    topic("a", { priority: 2, category: "Doğa" }),
    topic("b", { priority: 1, category: "Uzay" }),
    topic("c", { priority: 1, category: "Bilim" }),
  ];
  assert.equal(nextTopic(pool, null)?.id, "b");
  assert.equal(nextTopic(pool, "Uzay")?.id, "c");
});
test("the real pool: 200 unique topics, 25 per category, each produced at most once", () => {
  const { topics } = loadTopics();
  assert.equal(topics.length, 200);
  assert.equal(new Set(topics.map((t) => t.id)).size, 200);
  assert.equal(
    new Set(topics.map((t) => t.question.toLocaleLowerCase("tr"))).size,
    200,
  );
  const perCategory = new Map<string, number>();
  topics.forEach((t) =>
    perCategory.set(t.category, (perCategory.get(t.category) ?? 0) + 1),
  );
  assert.equal(perCategory.size, 8);
  assert.ok([...perCategory.values()].every((n) => n === 25));
  const produced = topics.map((t) => t.productionId).filter(Boolean);
  assert.equal(new Set(produced).size, produced.length);
  // Picking topics one after another never returns the same one twice, and
  // ends exactly when the topics the current kit can shoot are used up.
  const open = topics.filter(
    (t) => t.status === "available" && t.kit === "world",
  ).length;
  const seen = new Set<string>();
  let last: string | null = null;
  for (;;) {
    const next = nextTopic(topics, last);
    if (!next) {
      break;
    }
    assert.ok(!seen.has(next.id));
    seen.add(next.id);
    next.status = "used";
    last = next.category;
  }
  assert.equal(seen.size, open);
});
// --- The standing quality standard ------------------------------------------------
test("a plan written before the standard is not produced automatically", () => {
  const problems = standardProblems(loadPlan("ep-002-dunyanin-halkalari"));
  assert.ok(problems.some((p) => p.includes("standarda göre yazılmış")));
  assert.ok(problems.some((p) => p.includes("anlatım satırları")));
});

test("the magnetic-field film meets the standard", () => {
  assert.deepEqual(standardProblems(loadPlan("ep-002-manyetik-kalkan")), []);
});

test("an unlabelled plate, a line without a scene and an unlicensed voice are refused", () => {
  const plan = structuredClone(loadPlan("ep-002-manyetik-kalkan"));
  plan.overlays = plan.overlays.filter((o) => o.type !== "provenance");
  plan.narration.lines[0].scene = undefined;
  plan.narration.voice = "piper-dfki";
  const problems = standardProblems(plan).join(" ");
  assert.match(problems, /etiketi olmayan sahne: s2-gunes/);
  assert.match(problems, /etiketi olmayan sahne: s3-astronot, s3-istanbul/);
  assert.match(problems, /n01/);
  assert.match(problems, /lisansı filmde kullanıma izin vermiyor/);
});

test("the picture is conformed to the measured narration", () => {
  const { plan } = conform("ep-002-manyetik-kalkan");
  const narration = loadNarration("ep-002-manyetik-kalkan");
  assert.ok(narration);
  const line = (id: string) => narration.lines.find((l) => l.id === id)!;
  // The field lines start to appear just before the line that names them.
  const lines = plan.overlays.find((o) => o.type === "fieldLines")!;
  assert.equal(
    lines.from,
    Number((line("n02").startMs / 1000 - 0.4).toFixed(2)),
  );
  // The closing title waits for the last word.
  const end = plan.overlays.find((o) => o.type === "endCard")!;
  assert.ok(end.from > line("n12").endMs / 1000);
  // The recorded speech was not stretched and ends before the film does.
  assert.equal(narration.stats?.timeStretch, 1);
  assert.ok(
    narration.stats!.endsAtSeconds <= plan.format.durationSeconds - 1.5,
  );
});

test("a supplied recording is placed as recorded", () => {
  const id = "ep-002-manyetik-kalkan-v2";
  assert.deepEqual(standardProblems(loadPlan(id)), []);
  const narration = loadNarration(id);
  assert.ok(narration?.stats);
  assert.equal(narration.stats.mode, "supplied");
  assert.equal(narration.stats.timeStretch, 1);
  assert.equal(narration.stats.wordTiming, "listened");
  // Inside a paragraph the lines keep the spacing they have in the file.
  const [first, second] = narration.lines;
  assert.ok(first.sourceMs !== undefined && second.sourceMs !== undefined);
  assert.ok(
    Math.abs(
      second.startMs - first.startMs - (second.sourceMs - first.sourceMs),
    ) < 0.5,
  );
  // Caption words are in order and inside their line.
  const ends = new Map(narration.lines.map((l) => [l.id, l]));
  for (const page of narration.pages) {
    const starts = page.words.map((w) => w.startMs);
    assert.deepEqual(
      starts,
      [...starts].sort((a, b) => a - b),
    );
    assert.ok(starts[0] >= (ends.get(page.lineId)?.startMs ?? Infinity) - 1);
    assert.ok(
      (page.words.at(-1)?.endMs ?? Infinity) <=
        (ends.get(page.lineId)?.endMs ?? 0) + 1,
    );
  }
});

test("the subtitle file follows the measured captions", () => {
  const narration = loadNarration("ep-002-manyetik-kalkan-v2");
  assert.ok(narration);
  const cues = toSrt(narration).trim().split("\n\n");
  assert.equal(cues.length, narration.pages.length);
  const toMs = (stamp: string) => {
    const [h, m, rest] = stamp.split(":");
    const [sec, ms] = rest.split(",");
    return (
      ((Number(h) * 60 + Number(m)) * 60 + Number(sec)) * 1000 + Number(ms)
    );
  };
  let previousEnd = 0;
  cues.forEach((cue, i) => {
    const [index, times, text] = cue.split("\n");
    assert.equal(Number(index), i + 1);
    const [from, to] = times.split(" --> ").map(toMs);
    assert.equal(from, Math.round(narration.pages[i].startMs));
    assert.ok(to > from && from >= previousEnd);
    assert.equal(text, narration.pages[i].text);
    previousEnd = to;
  });
});

test("a film made of plates alone needs no planet", () => {
  const base = loadPlan("ep-002-manyetik-kalkan-v2");
  assert.equal(base.world.stage, "earth");
  const plan = masterFilmPlanSchema.parse({
    ...base,
    world: { ...base.world, stage: "none" },
    overlays: [
      {
        type: "plate",
        from: 0,
        to: 60,
        image: "studio/plates/a.jpg",
        depth: "studio/plates/a-depth.png",
        opacity: [[0, 1]],
        zoom: [[0, 1]],
        panX: [[0, 0]],
        panY: [[0, 0]],
      },
    ],
  });
  const plate = plan.overlays[0];
  assert.ok(plate.type === "plate");
  // Older plans keep the drawing they were made with.
  assert.equal(plate.depthMode, "displace");
  assert.equal(plate.background, undefined);
});

test("the band and the city ambience are part of one continuous score", () => {
  const base = loadPlan("ep-002-manyetik-kalkan-v2");
  const plan = masterFilmPlanSchema.parse({
    ...base,
    format: { ...base.format, durationSeconds: 6 },
    music: {
      direction: "test",
      sections: [
        {
          from: 0,
          to: 6,
          name: "test",
          chords: [["D2", "A2", "D3", "F#3"]],
          barSeconds: 3,
          intensity: 0.8,
          layers: ["celli", "ney", "zurna", "davul", "kos", "zil"],
          melody: [
            [0, "A4", 0.5],
            [0.5, "G4", 0.5],
          ],
        },
      ],
    },
    sfx: [
      { at: 0.2, type: "ferry", gain: 1, duration: 1, note: "" },
      { at: 0.2, type: "water", gain: 1, duration: 3, note: "" },
      { at: 1, type: "hooves", gain: 1, duration: 2, note: "" },
      { at: 2, type: "crowd", gain: 1, duration: 2, note: "" },
      { at: 3, type: "trambell", gain: 1, note: "" },
      { at: 3, type: "train", gain: 1, duration: 2, note: "" },
      { at: 0.5, type: "notify", gain: 1, note: "" },
      { at: 0.5, type: "monitor", gain: 1, duration: 2, note: "" },
      { at: 2, type: "machine", gain: 1, duration: 2, note: "" },
      { at: 4, type: "steps", gain: 1, duration: 1.5, note: "" },
    ],
  });
  const file = join(mkdtempSync(join(tmpdir(), "score-")), "score.wav");
  writeScore(plan, file);
  const wav = readFileSync(file);
  // 6 s of 48 kHz stereo 16-bit PCM after a 44-byte header.
  assert.equal(wav.length, 44 + 6 * 48000 * 4);
  let peak = 0;
  for (let i = 44; i < wav.length; i += 2) {
    peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
  }
  assert.ok(peak > 3000, "the score is not silent");
  assert.ok(peak < 32767, "the score does not clip");
});

console.log(`${passed} tests passed`);

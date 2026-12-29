/**
 * Tests for the scheduling rules: which slot is due, how late runs are
 * handled, that nothing is produced twice and that topics never repeat.
 * Pure functions on in-memory data - no rendering, no files written.
 *
 *   npx tsx scripts/studio/test-automation.ts
 */
import assert from "node:assert/strict";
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
  // Picking topics one after another never returns the same one twice.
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
  assert.equal(seen.size, 49);
});
console.log(`${passed} tests passed`);

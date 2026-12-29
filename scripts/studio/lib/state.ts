/**
 * The studio's records: plain JSON files in the repository.
 *
 * The repository is the database. Every change is a commit, so the history
 * of every decision - which topic, when, why a run stopped - is kept, costs
 * nothing, and needs no service that can be paused or billed.
 */
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { readJson, writeJson } from "./production";
import { ROOT } from "./render";

export type Automation = {
  enabled: boolean;
  timezone: string;
  dailyCount: number;
  slots: string[];
  maxAttemptsPerSlot: number;
  catchUpHours: number;
  /** "none": films are produced from plans already in the repository. */
  director: { provider: "none" };
  storage: { videos: "release" | "repository"; maxVideoMegabytes: number };
  paidServices: boolean;
};

export type Topic = {
  id: string;
  question: string;
  category: string;
  priority: number;
  kit: string | null;
  status: "available" | "reserved" | "review" | "used" | "skipped";
  productionId: string | null;
  producedAt: string | null;
};

export type SlotRun = {
  status: "producing" | "review" | "failed" | "skipped";
  attempts: number;
  topicId?: string;
  productionId?: string;
  startedAt: string;
  finishedAt?: string;
  note?: string;
};

export type Runs = {
  /** Set when production has to stop until a person acts. Shown in the panel. */
  paused: { reason: string; at: string; code: string } | null;
  slots: Record<string, SlotRun>;
};

const file = (name: string) => path.join(ROOT, "studio", name);

export const loadAutomation = () =>
  readJson<Automation>(file("config/automation.json"));
export const loadTopics = () =>
  readJson<{ version: number; note: string; topics: Topic[] }>(
    file("topics/topics.json"),
  );
export const saveTopics = (data: ReturnType<typeof loadTopics>) =>
  writeJson(file("topics/topics.json"), data);
export const loadRuns = () => readJson<Runs>(file("state/runs.json"));
export const saveRuns = (runs: Runs) =>
  writeJson(file("state/runs.json"), runs);

export type RecordSummary = {
  id: string;
  status: string;
  topicId: string;
  category: string;
};
export const loadRecords = (): RecordSummary[] => {
  const dir = file("productions");
  if (!existsSync(dir)) {
    return [];
  }
  return readdirSync(dir)
    .map((id) => path.join(dir, id, "record.json"))
    .filter((p) => existsSync(p))
    .map((p) => readJson<RecordSummary>(p));
};

/** Calendar date and clock time of an instant in a time zone. */
export const localParts = (at: Date, timeZone: string) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
};

/**
 * The slot that should be produced now, if any.
 *
 * Scheduled jobs start late - sometimes by an hour. A slot therefore stays
 * due from its time until `catchUpHours` later; after that it is recorded as
 * skipped instead of piling up. One run handles one slot.
 */
export const dueSlot = (automation: Automation, runs: Runs, now: Date) => {
  const { date, minutes } = localParts(now, automation.timezone);
  const slots = automation.slots.slice(0, automation.dailyCount);
  const expired: string[] = [];
  for (const slot of slots) {
    const [h, m] = slot.split(":").map(Number);
    const at = h * 60 + m;
    const key = `${date}T${slot}`;
    const run = runs.slots[key];
    if (minutes < at) {
      continue;
    }
    if (run && (run.status === "review" || run.status === "skipped")) {
      continue;
    }
    if (run && run.attempts >= automation.maxAttemptsPerSlot) {
      continue;
    }
    if (minutes - at > automation.catchUpHours * 60) {
      if (!run) {
        expired.push(key);
      }
      continue;
    }
    return { key, expired };
  }
  return { key: null, expired };
};

/**
 * The next topic: never one that was used, only one the current visual kits
 * can film, highest priority first, and not the category of the last film
 * when there is a choice.
 */
export const nextTopic = (
  topics: readonly Topic[],
  lastCategory: string | null,
) => {
  const open = topics
    .filter((t) => t.status === "available" && t.kit && !t.productionId)
    .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  return open.find((t) => t.category !== lastCategory) ?? open[0] ?? null;
};

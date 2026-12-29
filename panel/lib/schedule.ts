import type { Automation, Runs, Topic } from "./data";

const parts = (at: Date, timeZone: string) => {
  const p = Object.fromEntries(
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
      .map((x) => [x.type, x.value]),
  );
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    minutes: Number(p.hour) * 60 + Number(p.minute),
  };
};

/** The slots of the coming days with what is known about each. */
export const upcomingSlots = (
  automation: Automation,
  runs: Runs,
  days: number,
  now = new Date(),
) => {
  const out: {
    key: string;
    date: string;
    time: string;
    state: "past" | "next" | "future";
    run?: Runs["slots"][string];
  }[] = [];
  let seenNext = false;
  for (let d = 0; d < days; d++) {
    const day = parts(
      new Date(now.getTime() + d * 86400_000),
      automation.timezone,
    );
    for (const time of automation.slots.slice(0, automation.dailyCount)) {
      const [h, m] = time.split(":").map(Number);
      const past =
        d === 0 && h * 60 + m <= parts(now, automation.timezone).minutes;
      const key = `${day.date}T${time}`;
      const state = past ? "past" : seenNext ? "future" : "next";
      seenNext = seenNext || !past;
      out.push({ key, date: day.date, time, state, run: runs.slots[key] });
    }
  }
  return out;
};

/** Same order the production runner uses. */
export const queue = (topics: readonly Topic[]) =>
  topics
    .filter((t) => t.status === "available" && t.kit && !t.productionId)
    .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));

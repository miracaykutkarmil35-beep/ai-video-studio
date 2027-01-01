/**
 * One scheduled production run: decide whether a film is due, and if so
 * which topic, then produce it. Called by the scheduled workflow.
 *
 *   npx tsx scripts/studio/run-slot.ts [--dry-run] [--now 2026-01-05T09:10:00+03:00]
 *   npx tsx scripts/studio/run-slot.ts --production <id>     (manual re-render)
 *
 * Rules it enforces, in this order:
 *  - automation off                       -> nothing happens
 *  - no film approved by a person yet     -> nothing happens, panel is told
 *  - production paused                    -> nothing happens until un-paused
 *  - slot already produced / in progress  -> nothing happens (no duplicates)
 *  - no film plan for the topic           -> production pauses, panel is told
 *  - a free limit is used up              -> production pauses; never a paid fallback
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import path from "node:path";
import { loadPlan, productionPaths, readJson } from "./lib/production";
import { standardProblems } from "./lib/standards";
import { checkQuotas } from "./lib/quota";
import { ROOT } from "./lib/render";
import {
  dueSlot,
  loadAutomation,
  loadRecords,
  loadRuns,
  loadTopics,
  localParts,
  nextTopic,
  saveRuns,
  saveTopics,
} from "./lib/state";

const args = process.argv.slice(2);
const has = (name: string) => args.includes(`--${name}`);
const value = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};
const dry = has("dry-run");
const now = value("now") ? new Date(value("now") as string) : new Date();
const say = (line: string) => console.log(line);
/** Lets the workflow know whether there is anything to commit or upload. */
const result = (outcome: string, productionId = "") => {
  say(`::outcome::${outcome}`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `outcome=${outcome}\nproduction=${productionId}\n`,
    );
  }
};

const produce = (id: string) => {
  // A manual run may ask for some sections only, or to keep the recorded
  // narration. Both need the earlier run's working files; without them the
  // production step renders and records everything again.
  const sections = (process.env.STUDIO_SEGMENTS ?? "").replace(/[^0-9,]/g, "");
  const extra = [
    ...(sections ? ["--rerender", sections] : []),
    ...(process.env.STUDIO_KEEP_NARRATION === "true"
      ? ["--keep-narration"]
      : []),
  ];
  const run = spawnSync(
    "npx",
    ["tsx", "scripts/studio/produce.ts", id, ...extra],
    {
      cwd: ROOT,
      stdio: "inherit",
    },
  );
  return run.status === 0;
};

const main = async () => {
  const manual = value("production");
  if (manual) {
    if (!existsSync(productionPaths(manual).plan)) {
      throw new Error(`No plan for production "${manual}".`);
    }
    say(`Manual render of ${manual}.`);
    if (dry) {
      return result("dry-run", manual);
    }
    return result(produce(manual) ? "produced" : "failed", manual);
  }

  const automation = loadAutomation();
  const runs = loadRuns();
  const topics = loadTopics();
  const records = loadRecords();

  if (!automation.enabled) {
    say("Otomasyon kapalı: üretim yapılmadı.");
    return result("disabled");
  }
  if (!records.some((r) => r.status === "approved" || r.status === "shared")) {
    say(
      "Henüz kullanıcı tarafından onaylanmış bir film yok: otomatik üretim başlamaz.",
    );
    return result("awaiting-first-approval");
  }
  if (runs.paused) {
    say(`Üretim duraklatıldı (${runs.paused.code}): ${runs.paused.reason}`);
    return result("paused");
  }

  const { key, expired } = dueSlot(automation, runs, now);
  for (const missed of expired) {
    runs.slots[missed] = {
      status: "skipped",
      attempts: 0,
      startedAt: now.toISOString(),
      note: "Zamanlanmış iş bu saat için çok geç başladı; saat atlandı.",
    };
  }
  if (!key) {
    say("Şu an üretilecek bir saat yok.");
    if (expired.length && !dry) {
      saveRuns(runs);
    }
    return result(expired.length ? "skipped" : "idle");
  }

  const pause = (code: string, reason: string) => {
    runs.paused = { code, reason, at: now.toISOString() };
    say(`Üretim duraklatıldı (${code}): ${reason}`);
    if (!dry) {
      saveRuns(runs);
    }
    return result("paused");
  };

  // Which topic. A slot that already has one (a retry) keeps it.
  const previous = runs.slots[key];
  const last = records
    .filter((r) => r.status !== "failed")
    .map((r) => r.category)
    .pop();
  const topic =
    topics.topics.find((t) => t.id === previous?.topicId) ??
    nextTopic(topics.topics, last ?? null);
  if (!topic) {
    return pause(
      "no-topic",
      "Mevcut görsel setle üretilebilecek kullanılmamış konu kalmadı. Yeni konu ekleyin ya da yeni bir görsel set gerekir.",
    );
  }
  const productionId =
    previous?.productionId ??
    `${localParts(now, automation.timezone).date}-${topic.id}`;
  const paths = productionPaths(productionId);
  say(`Saat ${key}: konu ${topic.id} - ${topic.question} -> ${productionId}`);

  // The plan. Turning a topic into a Master Film Plan is the director's job;
  // until a director provider is configured, only topics whose plan is
  // already in the repository can be produced.
  if (!existsSync(paths.plan)) {
    return pause(
      "no-plan",
      `"${topic.question}" için hazır bir film planı yok (${path.relative(ROOT, paths.plan)}). Konudan plan üreten yapay zekâ yönetmeni henüz bağlı değil; bağlanana kadar yalnızca planı yazılmış konular üretilebilir.`,
    );
  }

  // The standing quality standard. A plan that does not meet it is not
  // rendered: production pauses and the panel says why.
  const problems = standardProblems(loadPlan(productionId));
  if (problems.length) {
    return pause(
      "standard",
      `"${topic.question}" planı kalite standardını karşılamıyor: ${problems.join(" ")}`,
    );
  }

  // Free limits. Never a silent switch to anything paid.
  const quota = checkQuotas(automation);
  const blocked = quota.items.find((item) => item.status === "blocked");
  if (blocked) {
    return pause("quota", `${blocked.label}: ${blocked.note}`);
  }
  if (dry) {
    say("(dry-run) Film üretilecekti.");
    return result("dry-run", productionId);
  }

  // Reserve before rendering, so a second run cannot pick the same slot or topic.
  topic.status = "reserved";
  topic.productionId = productionId;
  runs.slots[key] = {
    status: "producing",
    attempts: (previous?.attempts ?? 0) + 1,
    topicId: topic.id,
    productionId,
    startedAt: previous?.startedAt ?? now.toISOString(),
  };
  saveTopics(topics);
  saveRuns(runs);

  const ok = produce(productionId);
  const run = runs.slots[key];
  run.finishedAt = new Date().toISOString();
  if (ok) {
    run.status = "review";
    topic.status = "review";
    topic.producedAt = run.finishedAt;
  } else {
    run.status = "failed";
    const record = existsSync(paths.record)
      ? readJson<{ history: { event: string; detail?: string }[] }>(
          paths.record,
        )
      : null;
    run.note = record?.history.at(-1)?.detail ?? "Üretim tamamlanamadı.";
    if (run.attempts >= automation.maxAttemptsPerSlot) {
      // Give the topic back; the failed production stays on record.
      topic.status = "available";
      topic.productionId = null;
    }
  }
  saveTopics(topics);
  saveRuns(runs);
  return result(ok ? "produced" : "failed", productionId);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

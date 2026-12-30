/**
 * The hand-over sheet of a film: everything the channel owner needs to
 * publish it, in one Turkish document next to the records.
 *
 *   npx tsx scripts/studio/handoff.ts <production-id>
 *
 * Nothing here is written by hand: the text comes from the Master Film Plan,
 * the measured narration and the quality report, so it cannot drift from
 * what was actually produced.
 */
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadNarration,
  loadPlan,
  productionPaths,
  readJson,
} from "./lib/production";
import { ROOT } from "./lib/render";

type Qc = {
  checkedAt: string;
  automated: string;
  summary: { pass: number; warn: number; fail: number };
  checks: { title: string; status: string; detail: string }[];
  humanChecklist?: { title: string; automated: string | null; human: string }[];
  limits: string[];
};
type Record = { status: string; video?: { file: string; megabytes: number } };

const MEDIUM: { [medium: string]: string } = {
  footage: "Gerçek görüntü",
  render3d: "3B render (ışın izleme)",
  plate25d: "Derinlik haritalı fotoğraf (video değil)",
  visualisation: "Bilimsel görselleştirme",
};
const CLAIM: { [claim: string]: string } = {
  fact: "gerçek",
  hypothetical: "varsayım",
  hypothesis: "hipotez",
  question: "soru",
};
const MARK: { [status: string]: string } = {
  pass: "geçti",
  warn: "uyarı",
  fail: "kaldı",
};
const clock = (seconds: number) => seconds.toFixed(1).replace(".", ",");

export const handoff = (id: string) => {
  const paths = productionPaths(id);
  const plan = loadPlan(id);
  const narration = loadNarration(id);
  const qc = existsSync(paths.qc) ? readJson<Qc>(paths.qc) : null;
  const record = existsSync(paths.record)
    ? readJson<Record>(paths.record)
    : null;
  const timing = new Map(narration?.lines.map((l) => [l.id, l]));
  const out: string[] = [];
  const add = (...lines: string[]) => out.push(...lines);

  add(
    `# ${plan.series.name} · Bölüm ${String(plan.series.episode).padStart(2, "0")}`,
    "",
    `**${plan.topic.question}**`,
    "",
    `Durum: ${record?.status === "review" ? "inceleme bekliyor" : (record?.status ?? "üretilmedi")}. Bu dosya üretim kayıtlarından otomatik yazılır.`,
    "",
    "## 1. Dosyalar",
    "",
  );
  if (record?.video) {
    add(
      `- Film: \`${record.video.file}\` (${record.video.megabytes} MB, ${plan.format.width}×${plan.format.height}, ${plan.format.fps} fps, ${plan.format.durationSeconds} sn, H.264)`,
    );
  }
  add(
    `- Reels kapağı: \`${path.relative(ROOT, paths.cover)}\``,
    ...(existsSync(path.join(paths.dir, "altyazi.srt"))
      ? [
          `- Altyazı dosyası (SRT): \`${path.relative(ROOT, path.join(paths.dir, "altyazi.srt"))}\``,
        ]
      : []),
    `- Kare tablosu: \`${path.relative(ROOT, paths.sheet)}\``,
    `- 15/30/45. saniye birleşimleri: \`${path.relative(ROOT, paths.joins)}\``,
    "",
    "## 2. Instagram açıklaması",
    "",
    "```",
    plan.publish.caption,
    "```",
    "",
    "## 3. Etiketler",
    "",
    "```",
    plan.publish.hashtags.join(" "),
    "```",
    "",
    "## 4. Seslendirme metni",
    "",
  );
  if (narration?.stats) {
    add(
      `${narration.stats.words} kelime, ${clock(narration.stats.speechSeconds)} sn konuşma, dakikada ${Math.round(narration.stats.wordsPerMinute)} kelime; son söz ${clock(narration.stats.endsAtSeconds)}. saniyede biter. Ses kayıttan sonra hızlandırılmadı.`,
      "",
    );
  }
  add("| Zaman | Metin | Türü |", "| --- | --- | --- |");
  for (const line of plan.narration.lines) {
    const t = timing.get(line.id);
    add(
      `| ${t ? `${clock(t.startMs / 1000)}–${clock(t.endMs / 1000)}` : "—"} | ${line.pages.join(" ")} | ${CLAIM[line.claim] ?? line.claim} |`,
    );
  }
  add("", "## 5. Sahneler ve görüntünün türü", "");
  add("| Zaman | Sahne | Görüntü |", "| --- | --- | --- |");
  for (const scene of plan.scenes) {
    add(
      `| ${clock(scene.from)}–${clock(scene.to)} | ${scene.title} | ${MEDIUM[scene.medium] ?? scene.medium} |`,
    );
  }
  add("", "## 6. Bilimsel kaynaklar", "");
  plan.research.sources.forEach((source, i) => {
    add(`${i + 1}. ${source.publisher} — ${source.title}. ${source.url}`);
  });
  add("", "**Dayanılan gerçekler**", "");
  for (const fact of plan.research.facts) {
    const short = fact.sourceIds
      .map((s) => plan.research.sources.find((x) => x.id === s)?.short ?? s)
      .join(", ");
    add(`- ${fact.text} _(${short})_`);
  }
  add(
    "",
    "**Çıkarımlar (kaynakta doğrudan yazmaz; filmde varsayım olarak sunulur)**",
    "",
  );
  for (const inference of plan.research.inferences) {
    add(`- ${inference.text}`);
  }
  add("", "**Notlar**", "");
  for (const note of plan.research.notes) {
    add(`- ${note}`);
  }
  add("", "## 7. Görsel ve ses kaynakları, lisanslar", "");
  for (const asset of plan.assets) {
    add(`- **${asset.title}** — ${asset.origin} Lisans: ${asset.licence}`);
  }
  add("", "## 8. Kalite kontrol raporu", "");
  if (!qc) {
    add("Kalite kontrol henüz çalıştırılmadı.");
  } else {
    add(
      `Otomatik kontrol: ${qc.summary.pass} geçti, ${qc.summary.warn} uyarı, ${qc.summary.fail} kaldı (${qc.checkedAt}).`,
      "",
      "| Kontrol | Sonuç | Ölçüm |",
      "| --- | --- | --- |",
    );
    for (const check of qc.checks) {
      add(
        `| ${check.title} | ${MARK[check.status] ?? check.status} | ${check.detail.replaceAll("|", "/")} |`,
      );
    }
    if (qc.humanChecklist) {
      add(
        "",
        "**Yayın öncesi on iki ölçüt.** Makine yalnızca ölçebildiğini yazar; gerisine puan verilmez, karar izleyenindir.",
        "",
        "| Ölçüt | Otomatik ölçüm | Sizin bakmanız gereken |",
        "| --- | --- | --- |",
      );
      for (const item of qc.humanChecklist) {
        add(
          `| ${item.title} | ${(item.automated ?? "ölçülemez").replaceAll("|", "/")} | ${item.human} |`,
        );
      }
    }
    add("", "**Otomatik kontrolün göremedikleri**", "");
    for (const limit of qc.limits) {
      add(`- ${limit}`);
    }
  }
  const file = path.join(paths.dir, "TESLIM.md");
  writeFileSync(file, `${out.join("\n")}\n`);
  return file;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const id = process.argv[2];
  if (!id) {
    throw new Error("Usage: handoff.ts <production-id>");
  }
  console.log(path.relative(ROOT, handoff(id)));
}

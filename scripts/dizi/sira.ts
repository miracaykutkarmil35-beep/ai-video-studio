/**
 * The scheduled worker's decision: is there an episode to produce now?
 *
 *   tsx scripts/dizi/sira.ts            prints the decision, changes nothing
 *   tsx scripts/dizi/sira.ts --isaretle marks the chosen episode "uretiliyor"
 *
 * Daily production is off by default (dizi/ayarlar.json -> otomasyon.acik).
 * While it is off, the scheduled run ends here in seconds and nothing is
 * rendered. When it is on, the worker takes the first episode of the active
 * series whose narration recording has been uploaded and that has not been
 * produced with it yet. An episode without a recording is never produced by
 * the schedule: no other voice is put in the narrator's place.
 *
 * Writes `dizi`, `bolum` and `karar` to $GITHUB_OUTPUT for the workflow.
 */
import { appendFileSync } from "node:fs";
import path from "node:path";
import { DIZI, type EpisodeRecord, episodePaths, exists, note, readJson, writeJson } from "./lib";

type Settings = { otomasyon: { acik: boolean }; aktifDizi: string | null };
type Series = { id: string; bolumler: { no: number; baslik: string; durum: string }[] };

const output = (values: Record<string, string>) => {
  for (const [key, value] of Object.entries(values)) {
    console.log(`${key}=${value}`);
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
    }
  }
};

const settings = readJson<Settings>(path.join(DIZI, "ayarlar.json"));
if (!settings.otomasyon.acik) {
  output({ karar: "kapali" });
  console.log("Günlük otomatik üretim kapalı; hiçbir şey üretilmedi.");
  process.exit(0);
}
if (!settings.aktifDizi) {
  output({ karar: "dizi-yok" });
  process.exit(0);
}
const series = readJson<Series>(episodePaths(settings.aktifDizi, 1).series);
const next = series.bolumler.find((b) => {
  const paths = episodePaths(series.id, b.no);
  if (!exists(paths.source) || !exists(paths.recording)) {
    return false;
  }
  const record = exists(paths.record) ? readJson<EpisodeRecord>(paths.record) : null;
  return !record || record.durum === "sirada" || record.durum === "ses-bekliyor" || record.durum === "yazildi";
});
if (!next) {
  output({ karar: "bekleyen-yok" });
  console.log("Seslendirmesi yüklenmiş ve üretilmemiş bölüm yok.");
  process.exit(0);
}
if (process.argv.includes("--isaretle")) {
  const paths = episodePaths(series.id, next.no);
  if (exists(paths.record)) {
    const record = readJson<EpisodeRecord>(paths.record);
    record.durum = "uretiliyor";
    note(record, "uretim-basladi", "zamanlanmış görev");
    writeJson(paths.record, record);
  }
}
output({ karar: "uret", dizi: series.id, bolum: String(next.no) });

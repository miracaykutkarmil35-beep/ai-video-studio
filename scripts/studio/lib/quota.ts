/**
 * Free-tier limits the studio depends on, measured where they can be
 * measured. Written to studio/state/usage.json for the panel.
 *
 * A limit that is used up blocks production. Nothing here ever enables a
 * paid plan, and nothing falls back to one.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { readJson, writeJson } from "./production";
import { ROOT } from "./render";
import type { Automation } from "./state";

export type QuotaItem = {
  id: string;
  label: string;
  status: "ok" | "warning" | "blocked" | "unknown";
  used?: number;
  limit?: number;
  unit?: string;
  note: string;
};

const folderMegabytes = (dir: string): number => {
  if (!existsSync(dir)) {
    return 0;
  }
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    bytes += entry.isDirectory()
      ? folderMegabytes(full) * 1e6
      : statSync(full).size;
  }
  return bytes / 1e6;
};

const repository = () => {
  const slug = process.env.GITHUB_REPOSITORY;
  if (!slug) {
    return null;
  }
  try {
    const out = execFileSync("gh", ["api", `repos/${slug}`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return JSON.parse(out) as { private: boolean; size: number };
  } catch {
    return null;
  }
};

export const checkQuotas = (automation: Automation) => {
  const items: QuotaItem[] = [];
  const repo = repository();

  // GitHub Actions: free and unmetered on public repositories only.
  if (!repo) {
    items.push({
      id: "actions",
      label: "GitHub Actions dakikaları",
      status: "unknown",
      note: "Depo bilgisi okunamadı (GitHub dışında çalışıyor ya da yetki yok).",
    });
  } else if (repo.private) {
    items.push({
      id: "actions",
      label: "GitHub Actions dakikaları",
      status: "blocked",
      note: "Depo özel: Actions dakikaları ücretsiz kotadan düşer (aylık 2.000 dk) ve aşımda ücretlendirilebilir. Otomatik üretim yalnızca açık depoda çalışır.",
    });
  } else {
    items.push({
      id: "actions",
      label: "GitHub Actions dakikaları",
      status: "ok",
      note: "Açık depo: standart çalıştırıcılarda dakika sınırı ve ücret yok.",
    });
  }

  // Repository size. GitHub recommends staying under 1 GB.
  const repoMb = repo
    ? repo.size / 1024
    : folderMegabytes(path.join(ROOT, ".git"));
  items.push({
    id: "repository",
    label: "Depo boyutu",
    status: repoMb > 950 ? "blocked" : repoMb > 750 ? "warning" : "ok",
    used: Math.round(repoMb),
    limit: 1000,
    unit: "MB",
    note:
      repoMb > 950
        ? "Depo GitHub'ın önerdiği 1 GB sınırına dayandı. Videolar depoya değil Releases'a yüklenmeli; eski dosyalar temizlenmeden üretim sürmez."
        : "GitHub'ın önerdiği üst sınır 1 GB. Filmler depoya değil Releases'a yüklenir.",
  });

  // Largest finished film against the per-file ceiling we allow ourselves.
  const out = path.join(ROOT, "out/studio");
  const films = existsSync(out)
    ? readdirSync(out).filter((f) => f.endsWith(".mp4"))
    : [];
  const largest = Math.max(
    0,
    ...films.map((f) => statSync(path.join(out, f)).size / 1e6),
  );
  items.push({
    id: "file",
    label: "Film dosyası boyutu",
    status: largest > automation.storage.maxVideoMegabytes ? "blocked" : "ok",
    used: Math.round(largest),
    limit: automation.storage.maxVideoMegabytes,
    unit: "MB",
    note: "GitHub depoya 100 MB'tan büyük dosya kabul etmez; Releases'ta dosya başına sınır 2 GB.",
  });

  items.push({
    id: "paid",
    label: "Ücretli servisler",
    status: automation.paidServices ? "blocked" : "ok",
    note: automation.paidServices
      ? "Yapılandırmada ücretli servis işaretlenmiş; kullanıcı onayı olmadan üretim yapılmaz."
      : "Etkin ücretli servis yok. Seslendirme, müzik, görüntü ve render tamamen yerel ve ücretsiz.",
  });

  const report = { checkedAt: new Date().toISOString(), items };
  const file = path.join(ROOT, "studio/state/usage.json");
  const previous = existsSync(file) ? readJson<typeof report>(file) : null;
  // Only rewrite when something changed, so idle runs make no commits.
  if (JSON.stringify(previous?.items) !== JSON.stringify(items)) {
    writeJson(file, report);
  }
  return report;
};

/**
 * Uploads a finished film and its review material to a GitHub release and
 * writes the download addresses into the production record.
 *
 * Runs in the scheduled workflow. Films are large; releases keep them out of
 * the repository's history. Nothing is posted to Instagram - sharing is done
 * by a person.
 *
 *   npx tsx scripts/studio/publish.ts <production-id>
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { productionPaths, readJson, writeJson } from "./lib/production";

const id = process.argv[2];
const repo = process.env.GITHUB_REPOSITORY;
if (!id || !repo) {
  throw new Error(
    "Usage: GITHUB_REPOSITORY=owner/name publish.ts <production-id>",
  );
}
const paths = productionPaths(id);
const tag = `film-${id}`;
const gh = (args: string[]) => execFileSync("gh", args, { encoding: "utf8" });
const files = [paths.output, paths.cover, paths.sheet].filter((f) =>
  existsSync(f),
);

try {
  gh(["release", "view", tag, "--repo", repo]);
} catch {
  gh([
    "release",
    "create",
    tag,
    "--repo",
    repo,
    "--title",
    `Film: ${id}`,
    "--notes",
    "İnceleme bekleyen film. Yönetim panelinden onaylanır.",
    "--latest=false",
  ]);
}
gh(["release", "upload", tag, ...files, "--repo", repo, "--clobber"]);

const base = `https://github.com/${repo}/releases/download/${tag}`;
const record = readJson<{
  video?: { file: string; megabytes: number; url?: string };
  cover?: { file: string; url?: string };
  history: { at: string; event: string; detail?: string }[];
}>(paths.record);
if (record.video) {
  record.video.url = `${base}/${path.basename(paths.output)}`;
}
if (record.cover) {
  record.cover.url = `${base}/${path.basename(paths.cover)}`;
}
record.history.push({
  at: new Date().toISOString(),
  event: "Film yüklendi",
  detail: tag,
});
writeJson(paths.record, record);
console.log(`Published ${files.length} files to ${tag}`);

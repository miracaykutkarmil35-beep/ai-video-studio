/**
 * Uploads a produced episode (film, cover, contact sheet) to a GitHub release
 * and writes the download addresses into the episode's record, so the panel
 * can play and download it without the files entering the repository's
 * history. Runs in the worker. Nothing is posted to Instagram.
 *
 *   GITHUB_REPOSITORY=owner/name tsx scripts/dizi/yayinla.ts <dizi> <bölüm>
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { type EpisodeRecord, episodePaths, exists, note, parseEpisodeArgs, readJson, writeJson } from "./lib";

const { dizi, bolum } = parseEpisodeArgs(process.argv.slice(2));
const repo = process.env.GITHUB_REPOSITORY;
if (!repo) {
  throw new Error("GITHUB_REPOSITORY is not set");
}
const paths = episodePaths(dizi, bolum);
const record = readJson<EpisodeRecord & { video?: { url?: string }; kapak?: { url?: string } }>(paths.record);
const tag = `dizi-${dizi}`;
const gh = (args: string[]) => execFileSync("gh", args, { encoding: "utf8" });
const files = [paths.video, paths.cover, paths.sheet].filter((f) => exists(f));
if (!exists(paths.video)) {
  throw new Error(`No film to publish: ${paths.video}`);
}
try {
  gh(["release", "view", tag, "--repo", repo]);
} catch {
  gh(["release", "create", tag, "--repo", repo, "--title", `Dizi: ${dizi}`, "--notes", "Bölümler yönetim panelinden izlenir ve onaylanır.", "--latest=false"]);
}
gh(["release", "upload", tag, ...files, "--repo", repo, "--clobber"]);
const base = `https://github.com/${repo}/releases/download/${tag}`;
if (record.video) {
  record.video.url = `${base}/${path.basename(paths.video)}`;
}
if (record.kapak) {
  record.kapak.url = `${base}/${path.basename(paths.cover)}`;
}
note(record, "yayinlandi", tag);
writeJson(paths.record, record);
console.log(`${record.id}: ${base}`);

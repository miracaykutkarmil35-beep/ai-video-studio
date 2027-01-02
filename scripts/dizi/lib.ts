/** Paths and small helpers shared by the drama studio's scripts. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const DIZI = path.join(ROOT, "dizi");

export const pad = (n: number) => String(n).padStart(2, "0");

export const episodePaths = (dizi: string, bolum: number) => {
  const dir = path.join(DIZI, "diziler", dizi);
  const stem = `bolum-${pad(bolum)}`;
  return {
    dir,
    stem,
    /** The writer's plan, with cues. */
    source: path.join(dir, `${stem}.src.json`),
    /** The same plan with every cue turned into seconds. */
    plan: path.join(dir, `${stem}.json`),
    /** Measured narration timing, once a recording exists. */
    timing: path.join(dir, `${stem}.ses.json`),
    /** Production record: status, checks, files. */
    record: path.join(dir, `${stem}.kayit.json`),
    /** The owner's narration recording, uploaded from the panel; used as recorded. */
    recording: path.join(dir, "ses", `${stem}.mp3`),
    /** The series record: bible, characters, episode outlines. */
    series: path.join(dir, "dizi.json"),
    /** Delivered files. */
    video: path.join(ROOT, "renders", "dizi", dizi, `${stem}.mp4`),
    cover: path.join(ROOT, "renders", "dizi", dizi, `${stem}-kapak.jpg`),
    sheet: path.join(ROOT, "renders", "dizi", dizi, `${stem}-kontrol.jpg`),
    /** Intermediate files; rebuilt on every run and never committed. */
    work: path.join(ROOT, ".cache", "dizi", "work", dizi, stem),
  };
};

export const readJson = <T>(file: string): T =>
  JSON.parse(readFileSync(file, "utf8")) as T;

export const writeJson = (file: string, data: unknown) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
};

export const exists = existsSync;

export const parseEpisodeArgs = (argv: string[]) => {
  const [dizi, bolum] = argv;
  if (!dizi || !bolum || Number.isNaN(Number(bolum))) {
    throw new Error("Usage: <dizi> <bölüm no>   e.g. yanlis-numara 1");
  }
  return { dizi, bolum: Number(bolum) };
};

export type Check = {
  readonly id: string;
  readonly baslik: string;
  readonly sonuc: "gecti" | "uyari" | "kaldi";
  readonly ayrinti: string;
};

/**
 * Where an episode stands. Only a person moves it to "onaylandi"; an episode
 * without a measured narration never gets past "ses-bekliyor".
 */
export type EpisodeStatus =
  | "yazildi"
  | "ses-bekliyor"
  | "sirada"
  | "uretiliyor"
  | "inceleme"
  | "onaylandi"
  | "hata"
  | "arsiv";

export type EpisodeRecord = {
  id: string;
  dizi: string;
  bolum: number;
  baslik: string;
  durum: EpisodeStatus;
  /** "tahmini": drawn to an estimate of the voice; a draft, not a delivery. */
  zamanlama: "tahmini" | "olculen";
  seslendirme: {
    mod: "manuel" | "otomatik";
    durum: "bekleniyor" | "yuklendi" | "hizalandi";
    dosya?: string;
    yuklendi?: string;
    sure?: number;
  };
  video?: { dosya: string; megabayt: number; sure: number; taslak: boolean; uretildi: string };
  kapak?: { dosya: string };
  kontrol?: { sonuc: "gecti" | "uyari" | "kaldi"; gecti: number; uyari: number; kaldi: number; maddeler: Check[]; foy?: string };
  hata?: string;
  gecmis: { at: string; olay: string; ayrinti?: string }[];
};

export const loadRecord = (dizi: string, bolum: number, baslik: string): EpisodeRecord => {
  const paths = episodePaths(dizi, bolum);
  if (existsSync(paths.record)) {
    return readJson<EpisodeRecord>(paths.record);
  }
  return {
    id: `${dizi}-b${pad(bolum)}`,
    dizi,
    bolum,
    baslik,
    durum: "yazildi",
    zamanlama: "tahmini",
    seslendirme: { mod: "manuel", durum: "bekleniyor" },
    gecmis: [],
  };
};

export const note = (record: EpisodeRecord, olay: string, ayrinti?: string) => {
  record.gecmis.push({ at: new Date().toISOString(), olay, ...(ayrinti ? { ayrinti } : {}) });
};

export const relative = (file: string) => path.relative(ROOT, file);

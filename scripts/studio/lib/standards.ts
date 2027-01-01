/**
 * The studio's standing quality standard, as the production line applies it.
 * The rules live in studio/config/standards.json; this module turns them
 * into checks that run before anything is rendered.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import type { MasterFilmPlan } from "../../../src/studio/plan/schema";
import { readJson } from "./production";
import { ROOT } from "./render";

export type Standards = {
  version: number;
  narration: {
    startingWordsFor60s: [number, number];
    mustEndBeforeEndSeconds: number;
    timeStretchAllowed: boolean;
    maxPaceRatioToSample: number;
    everyLineNamesItsScene: boolean;
    voiceMustBeLicensedForFilms: boolean;
  };
  picture: {
    allowedMedia: string[];
    labelOnScreen: Record<string, string>;
  };
  review: {
    humanApprovalRequired: boolean;
    dailyAutomationNeedsApprovedTestFilm: boolean;
  };
};

export const loadStandards = () =>
  readJson<Standards>(path.join(ROOT, "studio/config/standards.json"));

type Voice = { id: string; commercial: boolean; name: string };

/**
 * What stops a plan from being produced under the current standard.
 * An empty list means it may go to narration and render.
 */
export const standardProblems = (plan: MasterFilmPlan): string[] => {
  const standards = loadStandards();
  const problems: string[] = [];
  if (plan.standard < standards.version) {
    problems.push(
      `Plan ${plan.standard}. standarda göre yazılmış; geçerli standart ${standards.version}.`,
    );
  }
  const sceneIds = new Set(plan.scenes.map((s) => s.id));
  if (standards.narration.everyLineNamesItsScene) {
    const loose = plan.narration.lines.filter(
      (l) => !l.scene || !sceneIds.has(l.scene),
    );
    if (loose.length) {
      problems.push(
        `Hangi görüntünün üzerinde söyleneceği yazılmamış anlatım satırları: ${loose.map((l) => l.id).join(", ")}.`,
      );
    }
  }
  const media = new Set(standards.picture.allowedMedia);
  const foreign = plan.scenes.filter((s) => !media.has(s.medium));
  if (foreign.length) {
    problems.push(
      `Standardın izin vermediği görüntü türü: ${foreign.map((s) => `${s.id} (${s.medium})`).join(", ")}.`,
    );
  }
  for (const [medium, kind] of Object.entries(
    standards.picture.labelOnScreen,
  )) {
    const unlabelled = plan.scenes
      .filter((s) => s.medium === medium)
      .filter(
        (s) =>
          !plan.overlays.some(
            (o) =>
              o.type === "provenance" &&
              o.kind === kind &&
              o.from < s.to &&
              o.to > s.from,
          ),
      );
    if (unlabelled.length) {
      problems.push(
        `Ekranda tür etiketi olmayan sahne: ${unlabelled.map((s) => s.id).join(", ")}.`,
      );
    }
  }
  const voicesFile = path.join(ROOT, "studio/config/voices.json");
  if (
    standards.narration.voiceMustBeLicensedForFilms &&
    existsSync(voicesFile)
  ) {
    const voice = readJson<{ voices: Voice[] }>(voicesFile).voices.find(
      (v) => v.id === plan.narration.voice,
    );
    if (!voice) {
      problems.push(`Anlatıcı sesi katalogda yok: ${plan.narration.voice}.`);
    } else if (!voice.commercial) {
      problems.push(
        `${voice.name} sesinin lisansı filmde kullanıma izin vermiyor.`,
      );
    }
  }
  return problems;
};

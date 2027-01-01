/** Typed access to the studio's records for the panel's pages. */
import "server-only";
import { getStore } from "./store";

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
export type Automation = {
  enabled: boolean;
  timezone: string;
  dailyCount: number;
  slots: string[];
  maxAttemptsPerSlot: number;
  catchUpHours: number;
  director: { provider: string };
  storage: { videos: string; maxVideoMegabytes: number };
  paidServices: boolean;
};
export type Runs = {
  paused: { reason: string; at: string; code: string } | null;
  slots: Record<
    string,
    {
      status: string;
      attempts: number;
      topicId?: string;
      productionId?: string;
      startedAt: string;
      finishedAt?: string;
      note?: string;
    }
  >;
};
export type Usage = {
  checkedAt: string;
  items: {
    id: string;
    label: string;
    status: string;
    used?: number;
    limit?: number;
    unit?: string;
    note: string;
  }[];
};
export type ProductionRecord = {
  id: string;
  topicId: string;
  title: string;
  category: string;
  episode: number;
  status: "producing" | "failed" | "review" | "approved" | "shared";
  createdAt: string;
  updatedAt: string;
  video?: { file: string; megabytes: number; url?: string };
  cover?: { file: string; url?: string };
  metrics?: Record<string, number>;
  qc?: { automated: string; pass: number; warn: number; fail: number };
  /** The script was edited after the film was rendered. */
  scriptChangedAt?: string;
  review?: {
    sourcesChecked: boolean;
    note?: string;
    approvedAt?: string;
    sharedAt?: string;
  };
  history: { at: string; event: string; detail?: string }[];
};
export type Plan = {
  id: string;
  series: { name: string; episode: number };
  topic: { id: string; category: string; question: string };
  format: {
    width: number;
    height: number;
    fps: number;
    durationSeconds: number;
    renderSegments: number;
  };
  research: {
    notes: string[];
    sources: {
      id: string;
      title: string;
      publisher: string;
      url: string;
      accessed?: string;
      short?: string;
    }[];
    facts: { id: string; text: string; sourceIds: string[] }[];
    inferences: { id: string; text: string; basis: string }[];
  };
  script: { logline: string; arc: string };
  narration: {
    voice: string;
    direction: string;
    lines: {
      id: string;
      at: number;
      pages: string[];
      emphasis: string[];
      claim: string;
      basis: string[];
    }[];
  };
  visualBible: Record<string, unknown> & { palette: Record<string, string> };
  scenes: {
    id: string;
    from: number;
    to: number;
    role: string;
    title: string;
    purpose: string;
    shot: string;
    transitionIn: { type: string; motivation: string };
  }[];
  music: {
    direction: string;
    sections: { name: string; from: number; to: number }[];
  };
  assets: {
    id: string;
    kind: string;
    title: string;
    origin: string;
    licence: string;
    url?: string;
    files?: string[];
    depictsHypothetical?: boolean;
    usedIn: string[];
  }[];
  publish: {
    coverAt: number;
    coverTitle: string[];
    caption: string;
    hashtags: string[];
  };
};
export type QcReport = {
  production: string;
  checkedAt: string;
  automated: "pass" | "fail";
  humanReview: string;
  summary: { pass: number; warn: number; fail: number };
  checks: {
    id: string;
    title: string;
    status: "pass" | "warn" | "fail";
    detail: string;
  }[];
  files: { contactSheet: string; joins: string };
  /** The twelve criteria of the quality standard; absent in older reports. */
  humanChecklist?: {
    id: string;
    title: string;
    automated: string | null;
    human: string;
    verdict: string;
  }[];
  limits: string[];
};

const json = async <T>(file: string): Promise<T | null> => {
  const text = await getStore().read(file);
  return text ? (JSON.parse(text) as T) : null;
};
const must = async <T>(file: string): Promise<T> => {
  const value = await json<T>(file);
  if (value === null) {
    throw new Error(`${file} bulunamadı`);
  }
  return value;
};
export const saveJson = (file: string, data: unknown, message: string) =>
  getStore().write(file, `${JSON.stringify(data, null, 2)}\n`, message);

export const TOPICS = "studio/topics/topics.json";
export const AUTOMATION = "studio/config/automation.json";
export const BRAND = "studio/config/brand.json";
export const VOICE = "studio/config/voice.json";
export const RUNS = "studio/state/runs.json";
export const recordFile = (id: string) =>
  `studio/productions/${id}/record.json`;
export const planFile = (id: string) => `studio/productions/${id}/plan.json`;

export const getTopics = () =>
  must<{ version: number; note: string; topics: Topic[] }>(TOPICS);
export const getAutomation = () => must<Automation>(AUTOMATION);
export const getRuns = async () =>
  (await json<Runs>(RUNS)) ?? { paused: null, slots: {} };
export const getUsage = () => json<Usage>("studio/state/usage.json");
export const getBrand = () =>
  must<
    Record<string, unknown> & {
      series: string;
      tagline: string;
      palette: Record<string, string>;
      tone: string[];
      categories: string[];
      logoNote: string;
      typography: { family: string; licence: string };
    }
  >(BRAND);
export type VoiceSettings = {
  voice: string;
  pace: number;
  style: string;
  styles: Record<string, { label: string; direction: string }>;
  sentenceSilence: number;
  sentencePauseSeconds: number;
  maxTakes: number;
  minGapSeconds: number;
  postSpeed: number;
  verification: string;
};
export type CatalogueVoice = {
  id: string;
  engine: string;
  name: string;
  description: string;
  gender: string;
  licence: string;
  commercial: boolean;
  /** "owner": the right to publish rests on the owner's word. */
  licenceBasis?: string;
  requires?: string;
};
export type VoiceSample = {
  id: string;
  available: boolean;
  reason?: string;
  file?: string;
  seconds?: number;
  wordsPerMinute?: number;
  medianPitchHz?: number;
  readBackErrors?: number;
  readBackOf?: number;
  /** The sample is the owner's own recording, not the common test text. */
  ownText?: boolean;
  generatedAt?: string;
};
export const VOICES = "studio/config/voices.json";
export const VISUAL = "studio/config/visual.json";
export const getVoice = () => must<VoiceSettings>(VOICE);
export const getVoices = async () =>
  (await must<{ voices: CatalogueVoice[] }>(VOICES)).voices;
export const getVoiceSamples = async () =>
  (await json<{ text: string; note: string; samples: VoiceSample[] }>(
    "studio/config/voice-samples.json",
  )) ?? { text: "", note: "", samples: [] };
export type VisualSettings = {
  note: string;
  quality: string;
  qualities: Record<
    string,
    { label: string; scale: number; crf: number; note: string }
  >;
  enabled: string[];
  providers: {
    id: string;
    medium: string;
    name: string;
    available: boolean;
    cost: string;
    note?: string;
    reason?: string;
  }[];
};
export const getVisual = () => must<VisualSettings>(VISUAL);
export const getTtsUsage = async () =>
  (await json<Record<string, Record<string, number>>>(
    "studio/state/tts-usage.json",
  )) ?? {};

const validId = (id: string) => /^[a-z0-9][a-z0-9-]{0,80}$/.test(id);

export const getRecords = async (): Promise<ProductionRecord[]> => {
  const ids = (await getStore().list("studio/productions")).filter(validId);
  const records = await Promise.all(
    ids.map((id) => json<ProductionRecord>(recordFile(id))),
  );
  return records
    .filter((r): r is ProductionRecord => r !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

export const getProduction = async (id: string) => {
  if (!validId(id)) {
    return null;
  }
  const record = await json<ProductionRecord>(recordFile(id));
  if (!record) {
    return null;
  }
  const [plan, qc, narration] = await Promise.all([
    json<Plan>(planFile(id)),
    json<QcReport>(`studio/productions/${id}/qc.json`),
    json<{
      lines: {
        id: string;
        startMs: number;
        endMs: number;
        verified: boolean;
      }[];
    }>(`studio/productions/${id}/narration.json`),
  ]);
  return { record, plan, qc, narration };
};

/**
 * Address the browser loads a film, cover or sheet from: the release address
 * when the film was uploaded to one, otherwise the panel's own media route
 * (which checks the session and never exposes the repository token).
 */
export const mediaUrl = (file: string | undefined, url?: string) =>
  url ?? (file ? `/api/media?file=${encodeURIComponent(file)}` : null);

export const STATUS_LABEL: Record<string, string> = {
  producing: "Üretiliyor",
  failed: "Başarısız",
  review: "İnceleme bekliyor",
  approved: "Onaylandı",
  shared: "Paylaşıldı",
  available: "Kullanılabilir",
  reserved: "Üretimde",
  used: "Kullanıldı",
  skipped: "Atlandı",
};

export const formatDate = (iso: string | null | undefined, withTime = true) =>
  iso
    ? new Intl.DateTimeFormat("tr-TR", {
        timeZone: "Europe/Istanbul",
        day: "numeric",
        month: "long",
        ...(withTime
          ? { hour: "2-digit", minute: "2-digit" }
          : { year: "numeric" }),
      }).format(new Date(iso))
    : "—";

/** Typed access to the drama studio's records (dizi/) for the panel. */
import "server-only";
import { saveJson } from "./data";
import { getStore } from "./store";

export type DiziStatus =
  | "yazildi"
  | "ses-bekliyor"
  | "sirada"
  | "uretiliyor"
  | "inceleme"
  | "onaylandi"
  | "paylasildi"
  | "hata"
  | "arsiv";

export const DIZI_STATUS: Record<DiziStatus, { label: string; tone: string }> = {
  yazildi: { label: "Yazıldı", tone: "" },
  "ses-bekliyor": { label: "Seslendirme bekliyor", tone: "warn" },
  sirada: { label: "Üretim sırasında", tone: "blue" },
  uretiliyor: { label: "Üretiliyor", tone: "blue" },
  inceleme: { label: "İnceleme bekliyor", tone: "warn" },
  onaylandi: { label: "Onaylandı", tone: "good" },
  paylasildi: { label: "Paylaşıldı", tone: "good" },
  hata: { label: "Başarısız", tone: "bad" },
  arsiv: { label: "Arşivde", tone: "" },
};

export type Check = {
  id: string;
  baslik: string;
  sonuc: "gecti" | "uyari" | "kaldi";
  ayrinti: string;
};
export type EpisodeRecord = {
  id: string;
  dizi: string;
  bolum: number;
  baslik: string;
  durum: DiziStatus;
  zamanlama: "tahmini" | "olculen";
  seslendirme: {
    mod: "manuel" | "otomatik";
    durum: "bekleniyor" | "yuklendi" | "hizalandi";
    dosya?: string;
    yuklendi?: string;
  };
  video?: {
    dosya: string;
    megabayt: number;
    sure: number;
    taslak: boolean;
    uretildi: string;
    url?: string;
  };
  kapak?: { dosya: string; url?: string };
  kontrol?: {
    sonuc: "gecti" | "uyari" | "kaldi";
    gecti: number;
    uyari: number;
    kaldi: number;
    maddeler: Check[];
    foy?: string;
  };
  /** The narration text was edited after the picture was drawn. */
  metinDegisti?: string;
  hata?: string;
  gecmis: { at: string; olay: string; ayrinti?: string }[];
};

export type Outline = {
  no: number;
  baslik: string;
  ozet: string;
  kanca: string;
  bitis: { tur: string; metin: string };
  mekanlar: string[];
  karakterler: string[];
  ipuclari: string[];
  secim?: { soru: string; a: string; b: string };
  durum: "ozet" | "cekim-plani";
};
export type Series = {
  id: string;
  ad: string;
  tur: string;
  durum: string;
  bolumSayisi: number;
  anlatici: string;
  tanitim: string;
  anaHikaye: { baslangic: string; gelisme: string; son: string };
  tema: string;
  karakterler: {
    id: string;
    ad: string;
    yas: number;
    rol: string;
    kisilik: string;
    fiziksel: string;
    kiyafet: string;
    ses: string;
    iliskiler: Record<string, string>;
    kutuphane: string | null;
  }[];
  mekanlar: { id: string; ad: string; tanim: string; set: string | null }[];
  zamanCizelgesi: { zaman: string; olay: string }[];
  onemliNesneler: { id: string; ad: string; anlam: string }[];
  sirlar: { sir: string; ipuclari: number[]; aciklandigiBolum: number }[];
  bolumler: Outline[];
  final: string;
  sureklilikKurallari: string[];
};
export type EpisodePlan = {
  id: string;
  baslik: string;
  sure: number | string;
  anlatim: { id: string; text: string; spoken?: string; emphasis?: string[] }[];
  shots: { id: string; not?: string }[];
  aciklama: string;
  zamanlama?: "tahmini" | "olculen";
};
export type DiziTopic = {
  id: string;
  baslik: string;
  tur: string;
  fikir: string;
  kanca: string;
  durum: "havuzda" | "istendi" | "uretimde" | "tamamlandi" | "atlandi";
  dizi: string | null;
  eklendi?: string;
};
export type DiziSettings = {
  otomasyon: {
    acik: boolean;
    saatDilimi: string;
    saatler: string[];
    gunlukBolum: number;
    not: string;
  };
  aktifDizi: string | null;
  seslendirme: {
    mod: "manuel" | "otomatik";
    anlatici: string;
    otomatik: {
      durum: string;
      sesKimligi?: string;
      sesAdi?: string;
      model?: string;
      gerekenler: string[];
      not: string;
    };
  };
  yazar: { saglayici: string; not: string };
  secimModu: boolean;
  ucretliServisler: boolean;
  instagramPaylasimi: boolean;
};
export type Location = {
  id: string;
  ad: string;
  durum: "hazir" | "planlandi";
  tanim: string;
  kaynak: string | null;
  isaretler?: string[];
  hareketliParcalar?: string[];
  lisans?: string;
};
export type CharacterDefinition = {
  id: string;
  name: string;
  body: Record<string, number>;
  skin: { texture: string };
  hair: { style: string; colour: string };
  clothes: (string | { item: string })[];
};

export const TOPIC_KIND: Record<string, string> = {
  aile: "Aile",
  is: "İş yeri",
  mahalle: "Mahalle",
  para: "Para",
  guven: "Güven",
  sir: "Sır",
};

export const DIZI_SETTINGS = "dizi/ayarlar.json";
export const DIZI_TOPICS = "dizi/konular.json";
export const DIZI_REQUESTS = "dizi/istekler.json";
const pad = (n: number) => String(n).padStart(2, "0");
export const seriesFile = (id: string) => `dizi/diziler/${id}/dizi.json`;
export const episodeFiles = (dizi: string, no: number) => {
  const stem = `dizi/diziler/${dizi}/bolum-${pad(no)}`;
  return {
    source: `${stem}.src.json`,
    plan: `${stem}.json`,
    record: `${stem}.kayit.json`,
    timing: `${stem}.ses.json`,
    recording: `dizi/diziler/${dizi}/ses/bolum-${pad(no)}.mp3`,
  };
};

const json = async <T>(file: string): Promise<T | null> => {
  const text = await getStore().read(file);
  return text ? (JSON.parse(text) as T) : null;
};
const validId = (id: string) => /^[a-z0-9][a-z0-9-]{0,60}$/.test(id);

export const getDiziSettings = async () => {
  const settings = await json<DiziSettings>(DIZI_SETTINGS);
  if (!settings) {
    throw new Error(`${DIZI_SETTINGS} bulunamadı`);
  }
  return settings;
};
export const getDiziTopics = async () =>
  (await json<{ aciklama: string; konular: DiziTopic[] }>(DIZI_TOPICS)) ?? {
    aciklama: "",
    konular: [],
  };
export type StoryRequest = {
  id: string;
  konu: string;
  baslik: string;
  at: string;
  durum: "bekliyor" | "yazildi";
};
export const getRequests = async () =>
  (await json<{ istekler: StoryRequest[] }>(DIZI_REQUESTS)) ?? { istekler: [] };

export const getSeriesList = async (): Promise<Series[]> => {
  const ids = (await getStore().list("dizi/diziler")).filter(validId);
  const all = await Promise.all(ids.map((id) => json<Series>(seriesFile(id))));
  return all.filter((s): s is Series => s !== null);
};
export const getSeries = async (id: string) =>
  validId(id) ? json<Series>(seriesFile(id)) : null;

export type EpisodeView = {
  outline: Outline;
  record: EpisodeRecord | null;
  /** The status shown: the record's, or what the outline allows. */
  durum: DiziStatus;
};
export const getEpisodes = async (series: Series): Promise<EpisodeView[]> => {
  const records = await Promise.all(
    series.bolumler.map((b) =>
      json<EpisodeRecord>(episodeFiles(series.id, b.no).record),
    ),
  );
  return series.bolumler.map((outline, i) => ({
    outline,
    record: records[i],
    durum: records[i]?.durum ?? "yazildi",
  }));
};

export const getEpisode = async (dizi: string, no: number) => {
  const series = await getSeries(dizi);
  const outline = series?.bolumler.find((b) => b.no === no);
  if (!series || !outline) {
    return null;
  }
  const files = episodeFiles(dizi, no);
  const [source, plan, record, timing] = await Promise.all([
    json<EpisodePlan>(files.source),
    json<EpisodePlan>(files.plan),
    json<EpisodeRecord>(files.record),
    json<{ filmSeconds: number; recordingSeconds: number }>(files.timing),
  ]);
  return { series, outline, source, plan, record, timing, files };
};

export const getLocations = async () =>
  (await json<{ mekanlar: Location[] }>("dizi/kutuphane/mekanlar.json"))
    ?.mekanlar ?? [];

export const getCharacters = async () => {
  const store = getStore();
  const files = (await store.list("dizi/kutuphane/karakterler")).filter((f) =>
    f.endsWith(".json"),
  );
  const built = new Set(await store.list("public/dizi/characters"));
  const all = await Promise.all(
    files.map((f) =>
      json<CharacterDefinition>(`dizi/kutuphane/karakterler/${f}`),
    ),
  );
  return all
    .filter((c): c is CharacterDefinition => c !== null)
    .map((c) => ({
      ...c,
      built: built.has(`${c.id}.glb`),
      preview: built.has(`${c.id}.jpg`)
        ? `public/dizi/characters/${c.id}.jpg`
        : null,
    }));
};

/** The narration as one text to paste into ElevenLabs: a line per sentence group. */
export const narrationText = (plan: EpisodePlan | null) =>
  plan ? plan.anlatim.map((l) => l.spoken ?? l.text).join("\n\n") : "";

const clock = (at: Date, timeZone: string) => {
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

/**
 * The publishing calendar: the episodes that are not shared yet, laid on the
 * coming slots in order. It is a plan for the owner, who shares by hand.
 */
export const calendar = (
  settings: DiziSettings,
  episodes: EpisodeView[],
  days = 6,
  now = new Date(),
) => {
  const waiting = episodes.filter(
    (e) => e.durum !== "paylasildi" && e.durum !== "arsiv",
  );
  const slots: {
    date: string;
    time: string;
    episode: EpisodeView | null;
  }[] = [];
  let index = 0;
  for (let d = 0; d < days; d++) {
    const day = clock(
      new Date(now.getTime() + d * 86400_000),
      settings.otomasyon.saatDilimi,
    );
    for (const time of settings.otomasyon.saatler) {
      const [h, m] = time.split(":").map(Number);
      if (d === 0 && h * 60 + m <= clock(now, settings.otomasyon.saatDilimi).minutes) {
        continue;
      }
      slots.push({ date: day.date, time, episode: waiting[index++] ?? null });
    }
  }
  return slots;
};

export const saveDiziJson = saveJson;

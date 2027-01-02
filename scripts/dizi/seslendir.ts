/**
 * Automatic narration: has the owner's ElevenLabs account read an episode.
 *
 *   tsx scripts/dizi/seslendir.ts <dizi> <bölüm>              the episode's recording
 *   tsx scripts/dizi/seslendir.ts <dizi> <bölüm> --deneme=<f> a sample written to <f>;
 *                                 [--ses=<voice id>] [--satir=n01,n02]
 *   tsx scripts/dizi/seslendir.ts --hesap                     plan, credits, voices
 *
 * Runs only when dizi/ayarlar.json -> seslendirme.mod is "otomatik" (a sample
 * and --hesap are the exceptions: they never become part of a film). The key
 * is read from ELEVENLABS_API_KEY and is never written anywhere.
 *
 * What it will not do:
 *   - replace a recording that is already there (the owner's upload wins);
 *   - spend credits the account does not have: the remaining credits are read
 *     first and the run stops when the text does not fit;
 *   - touch the audio: the file is stored exactly as ElevenLabs returns it.
 *
 * Exit codes: 0 done or nothing to do, 3 cannot run (reason printed and
 * written to the episode's record).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { EpisodePlan } from "../../src/dizi/plan";
import { DIZI, type EpisodeRecord, episodePaths, exists, loadRecord, note, parseEpisodeArgs, readJson, relative, writeJson } from "./lib";

const API = "https://api.elevenlabs.io";

type Settings = {
  seslendirme: {
    mod: "manuel" | "otomatik";
    otomatik: { sesKimligi?: string; sesAdi?: string; model?: string; kararlilik?: number; benzerlik?: number };
  };
};
type Subscription = { tier: string; character_count: number; character_limit: number; status?: string };

const key = process.env.ELEVENLABS_API_KEY;
const flags = process.argv.slice(2).filter((a) => a.startsWith("--"));
const flag = (name: string) => flags.find((f) => f.startsWith(`--${name}=`))?.slice(name.length + 3);

const call = async (url: string, init?: RequestInit) => {
  const response = await fetch(`${API}${url}`, {
    ...init,
    headers: { "xi-api-key": key as string, ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    // The body of an error is ElevenLabs' own explanation; it holds no key.
    const body = (await response.text()).slice(0, 400);
    throw new Error(`ElevenLabs ${response.status}: ${body}`);
  }
  return response;
};

const main = async () => {
  if (!key) {
    return "ELEVENLABS_API_KEY tanımlı değil. Anahtar gizli değişken olarak girilmeden otomatik seslendirme çalışmaz.";
  }
  const settings = readJson<Settings>(path.join(DIZI, "ayarlar.json"));
  const auto = settings.seslendirme.otomatik;

  if (flags.includes("--hesap")) {
    const sub = (await (await call("/v1/user/subscription")).json()) as Subscription;
    console.log(`Plan: ${sub.tier} · kullanılan ${sub.character_count} / ${sub.character_limit} kredi`);
    const voices = (await (await call("/v1/voices")).json()) as {
      voices: { voice_id: string; name: string; category: string; labels?: Record<string, string> }[];
    };
    for (const v of voices.voices) {
      console.log(`${v.voice_id}  ${v.name}  [${v.category}] ${Object.values(v.labels ?? {}).join(", ")}`);
    }
    return null;
  }

  const { dizi, bolum } = parseEpisodeArgs(process.argv.slice(2).filter((a) => !a.startsWith("--")));
  const paths = episodePaths(dizi, bolum);
  const sample = flag("deneme");
  if (!sample) {
    if (settings.seslendirme.mod !== "otomatik") {
      console.log("Seslendirme manuel modda; otomatik seslendirme çalıştırılmadı.");
      return null;
    }
    if (exists(paths.recording)) {
      console.log(`Kayıt zaten var (${relative(paths.recording)}); yeniden üretilmedi.`);
      return null;
    }
  }
  const voice = flag("ses") ?? process.env.ELEVENLABS_VOICE_ID ?? auto.sesKimligi;
  if (!voice) {
    return "Ses seçilmedi: dizi/ayarlar.json -> seslendirme.otomatik.sesKimligi boş.";
  }
  const plan = readJson<EpisodePlan>(paths.source);
  const only = flag("satir")?.split(",");
  const lines = plan.anlatim.filter((l) => !only || only.includes(l.id));
  // The same text the panel offers for copying: one paragraph per line, so
  // the narrator pauses where the picture expects a pause.
  const text = lines.map((l) => l.spoken ?? l.text).join("\n\n");

  // A short sample may run with a key that cannot read the account; an
  // episode may not: without the remaining credits there is no way to know
  // that the text fits the plan.
  let sub: Subscription | null = null;
  try {
    sub = (await (await call("/v1/user/subscription")).json()) as Subscription;
  } catch (error) {
    if (!sample) {
      return `Hesabın kalan kredisi okunamadı (anahtarda "Kullanıcı: Okuma" izni olmalı): ${(error as Error).message}`;
    }
  }
  const left = sub ? sub.character_limit - sub.character_count : null;
  if (left !== null && left < text.length) {
    return `ElevenLabs kredisi yetmiyor: metin ${text.length} karakter, kalan ${left}. Üretim durduruldu; ek kredi satın alınmadı.`;
  }

  const response = await call(`/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text,
      model_id: auto.model ?? "eleven_multilingual_v2",
      voice_settings: { stability: auto.kararlilik ?? 0.5, similarity_boost: auto.benzerlik ?? 0.75 },
    }),
  });
  const audio = Buffer.from(await response.arrayBuffer());
  const target = sample ? path.resolve(sample) : paths.recording;
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, audio);
  const account = sub && left !== null ? `${sub.tier} planı, kalan ${left - text.length} kredi` : "kalan kredi okunamadı";
  console.log(
    `${text.length} karakter okundu (${account}): ${sample ? target : relative(target)}, ${(audio.length / 1e6).toFixed(2)} MB`,
  );
  if (!sample) {
    const record = loadRecord(dizi, bolum, plan.baslik);
    record.seslendirme = {
      mod: "otomatik",
      durum: "yuklendi",
      dosya: relative(paths.recording),
      yuklendi: new Date().toISOString(),
    };
    if (record.durum !== "uretiliyor") {
      record.durum = "sirada";
    }
    note(record, "seslendirme-uretildi", `ElevenLabs ${auto.sesAdi ?? voice}, ${text.length} karakter`);
    writeJson(paths.record, record);
  }
  return null;
};

const stop = (reason: string) => {
  console.error(reason);
  // Leave a trace on the episode when one was named.
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (args.length >= 2 && !flag("deneme")) {
    const { dizi, bolum } = parseEpisodeArgs(args);
    const paths = episodePaths(dizi, bolum);
    if (exists(paths.record)) {
      const record = readJson<EpisodeRecord>(paths.record);
      record.durum = "hata";
      record.hata = reason;
      note(record, "hata", reason);
      writeJson(paths.record, record);
    }
  }
  process.exit(3);
};

main().then(
  (reason) => (reason ? stop(reason) : undefined),
  (error: Error) => stop(error.message),
);

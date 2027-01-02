"use server";
/**
 * Everything the panel can change in the drama studio. Each action checks
 * the session, validates its input and writes through the store, so every
 * change is a commit. Nothing here renders: production runs in the worker
 * (GitHub Actions), which these actions can only ask to start.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { SESSION_COOKIE, validSession } from "./auth";
import {
  DIZI_REQUESTS,
  DIZI_SETTINGS,
  DIZI_TOPICS,
  type EpisodePlan,
  type EpisodeRecord,
  episodeFiles,
  getDiziSettings,
  getDiziTopics,
  getEpisode,
  getEpisodes,
  getRequests,
  getSeriesList,
  saveDiziJson,
} from "./dizi";
import { getStore } from "./store";

const WORKFLOW = "dizi.yml";
const MAX_UPLOAD = 4 * 1024 * 1024;

const guard = async () => {
  if (!(await validSession((await cookies()).get(SESSION_COOKIE)?.value))) {
    redirect("/login");
  }
};
const now = () => new Date().toISOString();
const text = (form: FormData, name: string, max = 400) =>
  String(form.get(name) ?? "")
    .trim()
    .slice(0, max);
const episodeOf = async (form: FormData) => {
  const dizi = text(form, "dizi", 60);
  const no = Number(form.get("bolum"));
  const episode = Number.isInteger(no) ? await getEpisode(dizi, no) : null;
  if (!episode) {
    throw new Error("Bölüm bulunamadı");
  }
  return { dizi, no, episode, page: `/dizi/bolum/${dizi}/${no}` };
};
const blank = (dizi: string, no: number, baslik: string): EpisodeRecord => ({
  id: `${dizi}-b${String(no).padStart(2, "0")}`,
  dizi,
  bolum: no,
  baslik,
  durum: "yazildi",
  zamanlama: "tahmini",
  seslendirme: { mod: "manuel", durum: "bekleniyor" },
  gecmis: [],
});
const back = (page: string, message: string): never =>
  redirect(`${page}?bildirim=${encodeURIComponent(message)}`);
const fold = (word: string) =>
  word.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]/gu, "");

// --- Narration ---------------------------------------------------------------

/** Manual mode: the owner's ElevenLabs recording for an episode. */
export const uploadNarration = async (form: FormData) => {
  await guard();
  const { dizi, no, episode, page } = await episodeOf(form);
  if (!episode.source) {
    back(page, "Bu bölümün çekim planı henüz yazılmadı; kayıt yüklenemez.");
  }
  const file = form.get("kayit");
  if (!(file instanceof File) || file.size === 0) {
    back(page, "Dosya seçilmedi.");
  }
  const upload = file as File;
  if (upload.size > MAX_UPLOAD) {
    back(page, "Dosya 4 MB'tan büyük. Bir dakikalık MP3 bu sınırın altındadır.");
  }
  const bytes = new Uint8Array(await upload.arrayBuffer());
  const id3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
  const frame = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  if (!id3 && !frame) {
    back(page, "Bu bir MP3 dosyası değil.");
  }
  const store = getStore();
  await store.writeBinary(
    episode.files.recording,
    bytes,
    `Dizi: ${dizi} ${no}. bölüm seslendirmesi yüklendi`,
  );
  const record = episode.record ?? blank(dizi, no, episode.outline.baslik);
  record.seslendirme = {
    mod: "manuel",
    durum: "yuklendi",
    dosya: episode.files.recording,
    yuklendi: now(),
  };
  record.durum = "sirada";
  delete record.hata;
  delete record.metinDegisti;
  record.gecmis.push({
    at: now(),
    olay: "seslendirme-yuklendi",
    ayrinti: `${(upload.size / 1e6).toFixed(2)} MB`,
  });
  let message =
    "Kayıt yüklendi. Üretim, işçi (GitHub Actions) çalıştığında başlar.";
  if (store.dispatchWorkflow) {
    try {
      await store.dispatchWorkflow(WORKFLOW, { dizi, bolum: String(no) });
      record.gecmis.push({ at: now(), olay: "uretim-istendi" });
      message = "Kayıt yüklendi ve üretim başlatıldı. Yaklaşık 45 dakika sürer.";
    } catch (error) {
      message = `Kayıt yüklendi, ancak üretim başlatılamadı: ${(error as Error).message}`;
    }
  } else {
    message =
      "Kayıt yüklendi. Panel yerel depoya bağlı; üretim buradan başlatılamaz.";
  }
  await saveDiziJson(
    episode.files.record,
    record,
    `Dizi: ${dizi} ${no}. bölüm sıraya alındı`,
  );
  revalidatePath("/dizi", "layout");
  back(page, message);
};

/** Edits the narration text. Words the picture is tied to have to stay. */
export const saveNarration = async (form: FormData) => {
  await guard();
  const { dizi, no, episode, page } = await episodeOf(form);
  const source = episode.source as (EpisodePlan & Record<string, unknown>) | null;
  if (!source) {
    back(page, "Bu bölümün çekim planı yok.");
  }
  const plan = source as EpisodePlan & Record<string, unknown>;
  const lines = plan.anlatim.map((line) => {
    const value = text(form, `satir:${line.id}`, 320);
    return value ? { ...line, text: value, spoken: undefined } : line;
  });
  // The picture changes on particular words ("@n05:ama"): they must survive.
  const raw = JSON.stringify({ ...plan, anlatim: [] });
  const missing: string[] = [];
  for (const match of raw.matchAll(/"@([a-z0-9-]+?)(?:\.end)?:([^+\-\s"]+)/g)) {
    const line = lines.find((l) => l.id === match[1]);
    const words = line?.text.split(/\s+/).map(fold) ?? [];
    if (!words.some((w) => w.startsWith(fold(match[2])))) {
      missing.push(`${match[1]}: “${match[2]}”`);
    }
  }
  if (missing.length > 0) {
    back(
      `${page}/metin`,
      `Görüntü şu kelimelere bağlı, metinde kalmalılar: ${[...new Set(missing)].join(", ")}`,
    );
  }
  const changed = lines.some((l, i) => l.text !== plan.anlatim[i].text);
  if (!changed) {
    back(page, "Metinde değişiklik yok.");
  }
  await saveDiziJson(
    episode.files.source,
    { ...plan, anlatim: lines },
    `Dizi: ${dizi} ${no}. bölüm metni düzenlendi`,
  );
  if (episode.record) {
    const record = episode.record;
    record.metinDegisti = now();
    record.gecmis.push({ at: now(), olay: "metin-duzenlendi" });
    await saveDiziJson(
      episode.files.record,
      record,
      `Dizi: ${dizi} ${no}. bölüm kaydı güncellendi`,
    );
  }
  revalidatePath("/dizi", "layout");
  back(
    page,
    "Metin kaydedildi. Yeni metni seslendirip kaydı yeniden yükleyin; bölüm yeniden üretilecek.",
  );
};

// --- Review ------------------------------------------------------------------

export const reviewEpisode = async (form: FormData) => {
  await guard();
  const { dizi, no, episode, page } = await episodeOf(form);
  const record = episode.record;
  if (!record) {
    back(page, "Bu bölüm henüz üretilmedi.");
  }
  const r = record as EpisodeRecord;
  const action = text(form, "islem", 20);
  const event = (olay: string, ayrinti?: string) =>
    r.gecmis.push({ at: now(), olay, ...(ayrinti ? { ayrinti } : {}) });
  if (action === "onayla") {
    const ready =
      r.durum === "inceleme" &&
      r.video &&
      !r.video.taslak &&
      r.zamanlama === "olculen" &&
      r.kontrol &&
      r.kontrol.kaldi === 0 &&
      !r.metinDegisti;
    if (!ready || form.get("izledim") !== "on") {
      back(page, "Bu bölüm onaylanamaz: seslendirmeli, kontrolden geçmiş ve izlenmiş olmalı.");
    }
    r.durum = "onaylandi";
    event("onaylandi", text(form, "not", 300) || undefined);
  } else if (action === "reddet" && r.durum === "inceleme") {
    r.durum = "hata";
    r.hata = `Kanal sahibi reddetti${text(form, "not", 300) ? `: ${text(form, "not", 300)}` : ""}`;
    event("reddedildi", text(form, "not", 300) || undefined);
  } else if (action === "paylasildi" && r.durum === "onaylandi") {
    r.durum = "paylasildi";
    event("paylasildi-olarak-isaretlendi");
  } else if (action === "paylasilmadi" && r.durum === "paylasildi") {
    r.durum = "onaylandi";
    event("paylasildi-isareti-kaldirildi");
  } else if (action === "arsivle" && r.durum !== "uretiliyor") {
    event("arsivlendi", `önceki durum: ${r.durum}`);
    r.durum = "arsiv";
  } else if (action === "arsivden-cikar" && r.durum === "arsiv") {
    r.durum = r.video && !r.video.taslak ? "inceleme" : "ses-bekliyor";
    event("arsivden-cikarildi");
  } else {
    back(page, "Bu işlem bölümün şu anki durumunda yapılamaz.");
  }
  await saveDiziJson(
    episode.files.record,
    r,
    `Dizi: ${dizi} ${no}. bölüm - ${action}`,
  );
  revalidatePath("/dizi", "layout");
  back(page, "Kaydedildi.");
};

/** Asks the worker to produce an episode again. */
export const produceEpisode = async (form: FormData) => {
  await guard();
  const { dizi, no, episode, page } = await episodeOf(form);
  const store = getStore();
  if (!store.dispatchWorkflow) {
    back(page, "Panel yerel depoya bağlı; üretim buradan başlatılamaz.");
  }
  const draft = form.get("taslak") === "true";
  if (!draft && episode.record?.seslendirme.durum === "bekleniyor") {
    back(page, "Önce seslendirme kaydını yükleyin.");
  }
  try {
    await store.dispatchWorkflow?.(WORKFLOW, {
      dizi,
      bolum: String(no),
      taslak: draft ? "true" : "false",
    });
  } catch (error) {
    back(page, `Üretim başlatılamadı: ${(error as Error).message}`);
  }
  const record = episode.record ?? blank(dizi, no, episode.outline.baslik);
  record.durum = "sirada";
  record.gecmis.push({
    at: now(),
    olay: "uretim-istendi",
    ayrinti: draft ? "animasyon taslağı" : undefined,
  });
  await saveDiziJson(
    episode.files.record,
    record,
    `Dizi: ${dizi} ${no}. bölüm üretimi istendi`,
  );
  revalidatePath("/dizi", "layout");
  back(page, "Üretim istendi. Yaklaşık 45 dakika sürer.");
};

// --- Topic pool ----------------------------------------------------------------

const slug = (value: string) =>
  value
    .toLocaleLowerCase("tr")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);

export const addDiziTopic = async (form: FormData) => {
  await guard();
  const baslik = text(form, "baslik", 80);
  const fikir = text(form, "fikir", 400);
  const tur = text(form, "tur", 20);
  if (baslik.length < 3 || fikir.length < 20) {
    back("/dizi/konular", "Başlık ve en az bir cümlelik fikir gerekli.");
  }
  const pool = await getDiziTopics();
  const id = slug(baslik);
  if (!id || pool.konular.some((k) => k.id === id)) {
    back("/dizi/konular", "Bu başlıkla bir konu zaten var.");
  }
  pool.konular.push({
    id,
    baslik,
    tur,
    fikir,
    kanca: text(form, "kanca", 200),
    durum: "havuzda",
    dizi: null,
    eklendi: now(),
  });
  await saveDiziJson(DIZI_TOPICS, pool, `Dizi konusu eklendi: ${baslik}`);
  revalidatePath("/dizi", "layout");
  back("/dizi/konular", "Konu havuza eklendi.");
};

export const setDiziTopic = async (form: FormData) => {
  await guard();
  const id = text(form, "id", 60);
  const action = text(form, "islem", 20);
  const pool = await getDiziTopics();
  const topic = pool.konular.find((k) => k.id === id);
  if (!topic || topic.durum === "uretimde" || topic.durum === "tamamlandi") {
    back("/dizi/konular", "Bu konu değiştirilemez.");
  }
  const t = topic as (typeof pool.konular)[number];
  if (action === "atla") {
    t.durum = "atlandi";
  } else if (action === "geri-al") {
    t.durum = "havuzda";
  } else if (action === "iste") {
    // A request for the writer. Nothing is written automatically: see
    // dizi/README.md for who the writer is and what it costs.
    const requests = await getRequests();
    if (!requests.istekler.some((r) => r.konu === id && r.durum === "bekliyor")) {
      requests.istekler.push({
        id: `${id}-${Date.now().toString(36)}`,
        konu: id,
        baslik: t.baslik,
        at: now(),
        durum: "bekliyor",
      });
      await saveDiziJson(DIZI_REQUESTS, requests, `Hikâye istendi: ${t.baslik}`);
    }
    t.durum = "istendi";
  } else {
    back("/dizi/konular", "Bilinmeyen işlem.");
  }
  await saveDiziJson(DIZI_TOPICS, pool, `Dizi konusu güncellendi: ${t.baslik}`);
  revalidatePath("/dizi", "layout");
  back(action === "iste" ? "/dizi/hikaye" : "/dizi/konular", "Kaydedildi.");
};

// --- Settings ------------------------------------------------------------------

export const saveDiziSettings = async (form: FormData) => {
  await guard();
  const settings = await getDiziSettings();
  const times = [text(form, "saat1", 5), text(form, "saat2", 5)].filter((t) =>
    /^([01]\d|2[0-3]):[0-5]\d$/.test(t),
  );
  if (times.length !== 2 || times[0] === times[1]) {
    back("/dizi/ayarlar", "İki farklı saat girin (ör. 12:30 ve 20:30).");
  }
  const wantsOn = form.get("otomasyon") === "on";
  if (wantsOn && !settings.otomasyon.acik) {
    // Daily production opens only after the owner has approved an episode.
    const all = await Promise.all((await getSeriesList()).map(getEpisodes));
    const approved = all
      .flat()
      .some((e) => e.durum === "onaylandi" || e.durum === "paylasildi");
    if (!approved) {
      back(
        "/dizi/ayarlar",
        "Otomatik üretim, siz bir bölümü onayladıktan sonra açılabilir. Henüz onaylanmış bölüm yok.",
      );
    }
  }
  settings.otomasyon.saatler = times.sort();
  settings.otomasyon.acik = wantsOn;
  settings.secimModu = form.get("secim") === "on";
  const voiceId = text(form, "sesKimligi", 64);
  if (voiceId && !/^[A-Za-z0-9]{8,64}$/.test(voiceId)) {
    back("/dizi/ayarlar", "Ses kimliği yalnızca harf ve rakamdan oluşur.");
  }
  const wantsAuto = form.get("sesModu") === "otomatik";
  if (wantsAuto && !voiceId) {
    back("/dizi/ayarlar", "Otomatik seslendirme için önce bir ses kimliği girin.");
  }
  settings.seslendirme.mod = wantsAuto ? "otomatik" : "manuel";
  settings.seslendirme.otomatik.durum = wantsAuto ? "açık" : "kapalı";
  settings.seslendirme.otomatik.sesKimligi = voiceId;
  settings.seslendirme.otomatik.sesAdi = text(form, "sesAdi", 60);
  await saveDiziJson(DIZI_SETTINGS, settings, "Dizi ayarları güncellendi");
  revalidatePath("/dizi", "layout");
  back("/dizi/ayarlar", "Ayarlar kaydedildi.");
};

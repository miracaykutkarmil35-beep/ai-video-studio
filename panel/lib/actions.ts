"use server";
/**
 * Everything the panel can change. Each action checks the session itself
 * (middleware is the first gate, not the only one), validates its input and
 * writes through the store, so every change is a commit with a message.
 */
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  checkPassword,
  createSession,
  SESSION_COOKIE,
  SESSION_DAYS,
  validSession,
} from "./auth";
import {
  AUTOMATION,
  BRAND,
  RUNS,
  TOPICS,
  VISUAL,
  VOICE,
  getAutomation,
  getBrand,
  getProduction,
  getRecords,
  getRuns,
  getTopics,
  getVisual,
  getVoice,
  getVoices,
  getVoiceSamples,
  planFile,
  recordFile,
  saveJson,
} from "./data";
import { getStore } from "./store";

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

// --- Sign in / out ----------------------------------------------------------
const attempts = new Map<string, { count: number; until: number }>();

export const signIn = async (_: { error: string } | null, form: FormData) => {
  const ip =
    (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const entry = attempts.get(ip);
  if (entry && entry.count >= 5 && entry.until > Date.now()) {
    return {
      error: "Çok fazla deneme yapıldı. 10 dakika sonra yeniden deneyin.",
    };
  }
  // The same delay whether the password is right or wrong.
  await new Promise((resolve) => setTimeout(resolve, 500));
  if (!(await checkPassword(String(form.get("password") ?? "")))) {
    attempts.set(ip, {
      count: (entry && entry.until > Date.now() ? entry.count : 0) + 1,
      until: Date.now() + 600_000,
    });
    return { error: "Parola yanlış." };
  }
  attempts.delete(ip);
  (await cookies()).set(SESSION_COOKIE, await createSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
  redirect("/");
};

export const signOut = async () => {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
};

// --- Topics ------------------------------------------------------------------
export const updateTopic = async (form: FormData) => {
  await guard();
  const data = await getTopics();
  const topic = data.topics.find((t) => t.id === text(form, "id"));
  if (!topic) {
    return;
  }
  const action = text(form, "action");
  if (action === "priority") {
    topic.priority = Math.min(
      3,
      Math.max(1, Number(form.get("priority")) || topic.priority),
    );
  } else if (action === "skip" && topic.status === "available") {
    topic.status = "skipped";
  } else if (action === "restore" && topic.status === "skipped") {
    topic.status = "available";
  } else {
    return;
  }
  await saveJson(TOPICS, data, `Panel: konu ${topic.id} güncellendi`);
  revalidatePath("/konular");
};

export const addTopic = async (form: FormData) => {
  await guard();
  const data = await getTopics();
  const brand = await getBrand();
  const question = text(form, "question", 140);
  const category = text(form, "category");
  if (question.length < 12 || !brand.categories.includes(category)) {
    return;
  }
  const normal = (s: string) =>
    s.toLocaleLowerCase("tr").replace(/[^a-zçğıöşü0-9]/g, "");
  if (data.topics.some((t) => normal(t.question) === normal(question))) {
    return;
  }
  const next = Math.max(...data.topics.map((t) => Number(t.id.slice(2)))) + 1;
  data.topics.push({
    id: `t-${String(next).padStart(3, "0")}`,
    question,
    category,
    priority: 2,
    // A new topic has no visual kit until someone confirms one can film it.
    kit: null,
    status: "available",
    productionId: null,
    producedAt: null,
  });
  await saveJson(TOPICS, data, `Panel: yeni konu eklendi`);
  revalidatePath("/konular");
};

// --- Productions ----------------------------------------------------------------
export const reviewProduction = async (form: FormData) => {
  await guard();
  const id = text(form, "id");
  const production = await getProduction(id);
  if (!production) {
    return;
  }
  const { record } = production;
  const action = text(form, "action");
  const push = (event: string, detail?: string) =>
    record.history.push({ at: now(), event, detail });
  const topics = await getTopics();
  const topic = topics.topics.find(
    (t) => t.id === record.topicId || t.productionId === record.id,
  );

  if (action === "approve" && record.status === "review") {
    // Approval is a person's statement that they watched the film and checked
    // its sources. The machine cannot make it.
    if (form.get("watched") !== "on" || form.get("sources") !== "on") {
      return;
    }
    if (record.qc?.automated !== "pass" || record.scriptChangedAt) {
      return;
    }
    record.status = "approved";
    record.review = {
      sourcesChecked: true,
      note: text(form, "note") || undefined,
      approvedAt: now(),
    };
    push("Kullanıcı onayladı", record.review.note);
    if (topic) {
      topic.status = "used";
      topic.productionId = record.id;
      topic.producedAt = topic.producedAt ?? now();
    }
  } else if (action === "share" && record.status === "approved") {
    record.status = "shared";
    record.review = { sourcesChecked: true, ...record.review, sharedAt: now() };
    push("Paylaşıldı olarak işaretlendi", "Paylaşımı kullanıcı kendisi yaptı");
  } else if (action === "unshare" && record.status === "shared") {
    record.status = "approved";
    push("Paylaşıldı işareti kaldırıldı");
  } else if (
    action === "reject" &&
    (record.status === "review" || record.status === "approved")
  ) {
    record.status = "failed";
    push("Kullanıcı reddetti", text(form, "note") || undefined);
    if (topic && topic.status !== "used") {
      topic.status = "available";
      topic.productionId = null;
    }
  } else {
    return;
  }
  record.updatedAt = now();
  await saveJson(recordFile(id), record, `Panel: ${id} - ${record.status}`);
  if (topic) {
    await saveJson(TOPICS, topics, `Panel: konu ${topic.id} - ${topic.status}`);
  }
  revalidatePath("/", "layout");
};

export const regenerate = async (form: FormData) => {
  await guard();
  const id = text(form, "id");
  const store = getStore();
  const production = await getProduction(id);
  if (!production || !store.dispatch) {
    return;
  }
  const segments = text(form, "segments", 12).replace(/[^0-9,]/g, "");
  const keep = form.get("keepNarration") === "true";
  await store.dispatch({
    production: id,
    segments,
    keep_narration: keep ? "true" : "false",
  });
  production.record.history.push({
    at: now(),
    event: segments
      ? `${segments}. bölümün yeniden üretimi istendi`
      : keep
        ? "Görüntünün yeniden üretimi istendi"
        : "Yeniden üretim istendi (seslendirme dahil)",
    detail: "İş akışı başlatıldı",
  });
  production.record.updatedAt = now();
  await saveJson(
    recordFile(id),
    production.record,
    `Panel: ${id} yeniden üretim istendi`,
  );
  revalidatePath(`/videolar/${id}`);
};

export const saveScript = async (form: FormData) => {
  await guard();
  const id = text(form, "id");
  const production = await getProduction(id);
  if (!production?.plan) {
    return;
  }
  const { plan, record } = production;
  let changed = false;
  for (const line of plan.narration.lines) {
    const value = form.get(`line:${line.id}`);
    if (typeof value !== "string") {
      continue;
    }
    // One caption page per row; empty rows are dropped.
    const pages = value
      .split("\n")
      .map((p) => p.trim().slice(0, 90))
      .filter(Boolean);
    if (
      pages.length > 0 &&
      JSON.stringify(pages) !== JSON.stringify(line.pages)
    ) {
      line.pages = pages;
      changed = true;
    }
  }
  const caption = text(form, "caption", 2200);
  if (caption && caption !== plan.publish.caption) {
    plan.publish.caption = caption;
    await saveJson(
      planFile(id),
      plan,
      `Panel: ${id} paylaşım metni düzenlendi`,
    );
  }
  if (changed) {
    await saveJson(planFile(id), plan, `Panel: ${id} senaryosu düzenlendi`);
    // The rendered film no longer matches its script: it cannot be approved
    // until it is produced again.
    record.scriptChangedAt = now();
    record.history.push({
      at: now(),
      event: "Senaryo düzenlendi",
      detail: "Film yeniden üretilmeli",
    });
    record.updatedAt = now();
    await saveJson(recordFile(id), record, `Panel: ${id} senaryo değişti`);
  }
  revalidatePath(`/videolar/${id}`, "layout");
  redirect(`/videolar/${id}`);
};

// --- Settings -----------------------------------------------------------------------
export const saveAutomation = async (form: FormData) => {
  await guard();
  const automation = await getAutomation();
  const slots = [
    ...new Set(
      form
        .getAll("slot")
        .map(String)
        .filter((s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s)),
    ),
  ].sort();
  if (slots.length === 0) {
    return;
  }
  automation.slots = slots;
  automation.dailyCount = Math.min(
    slots.length,
    Math.max(1, Number(form.get("dailyCount")) || 4),
  );
  const wants = form.get("enabled") === "on";
  // Daily production can only be switched on once a person has approved a film.
  const approved = (await getRecords()).some(
    (r) => r.status === "approved" || r.status === "shared",
  );
  automation.enabled = wants && approved;
  await saveJson(
    AUTOMATION,
    automation,
    `Panel: otomasyon ayarları (${automation.enabled ? "açık" : "kapalı"})`,
  );
  revalidatePath("/", "layout");
};

export const resume = async () => {
  await guard();
  const runs = await getRuns();
  if (runs.paused) {
    runs.paused = null;
    await saveJson(RUNS, runs, "Panel: üretim duraklatması kaldırıldı");
    revalidatePath("/", "layout");
  }
};

export const saveBrand = async (form: FormData) => {
  await guard();
  const brand = await getBrand();
  const series = text(form, "series", 60);
  if (series.length < 2) {
    return;
  }
  brand.series = series;
  brand.tagline = text(form, "tagline", 120);
  for (const key of Object.keys(brand.palette)) {
    const value = text(form, `color:${key}`, 7);
    if (/^#[0-9a-fA-F]{6}$/.test(value)) {
      brand.palette[key] = value.toUpperCase();
    }
  }
  await saveJson(BRAND, brand, "Panel: marka kimliği güncellendi");
  revalidatePath("/marka");
};

export const saveVoice = async (form: FormData) => {
  await guard();
  const [voice, voices, samples] = await Promise.all([
    getVoice(),
    getVoices(),
    getVoiceSamples(),
  ]);
  const pace = Number(form.get("pace"));
  const chosen = voices.find((v) => v.id === text(form, "voice", 60));
  const style = text(form, "style", 40);
  // A voice can be chosen only when its sample really exists and its
  // licence allows use in a film.
  const usable =
    chosen?.commercial &&
    chosen.engine !== "supplied" &&
    samples.samples.some((s) => s.id === chosen.id && s.available);
  if (!(pace >= 0.85 && pace <= 1.2) || !usable || !voice.styles[style]) {
    return;
  }
  voice.voice = chosen.id;
  voice.style = style;
  voice.pace = Number(pace.toFixed(2));
  await saveJson(
    VOICE,
    voice,
    `Panel: anlatıcı ${chosen.name}, üslup ${style}, hız ${voice.pace}`,
  );
  revalidatePath("/ses");
};

export const saveVisual = async (form: FormData) => {
  await guard();
  const visual = await getVisual();
  const quality = text(form, "quality", 20);
  if (!visual.qualities[quality]) {
    return;
  }
  visual.quality = quality;
  visual.enabled = visual.providers
    .filter((p) => p.available && form.get(`provider:${p.id}`) === "on")
    .map((p) => p.id);
  await saveJson(
    VISUAL,
    visual,
    `Panel: görsel kalite ${quality}, kaynaklar ${visual.enabled.join(", ")}`,
  );
  revalidatePath("/gorsel");
};

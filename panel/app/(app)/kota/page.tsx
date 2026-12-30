import { Header, Row, Section, Status } from "@/components/ui";
import {
  formatDate,
  getRecords,
  getTtsUsage,
  getUsage,
  getVoice,
  getVoices,
} from "@/lib/data";

const SERVICES = [
  ["Görüntü, müzik, seslendirme", "Depodaki kodla üretilir", "0 ₺"],
  [
    "Render ve zamanlama · GitHub Actions",
    "Açık depoda ücretsiz ve dakika sınırsız; özel depoda ayda 2.000 dk",
    "0 ₺",
  ],
  [
    "Film dosyaları · GitHub Releases",
    "Dosya başına 2 GB; toplam sınır yok",
    "0 ₺",
  ],
  [
    "Panel · Vercel Hobby",
    "Yalnızca kişisel, ticari olmayan kullanım. Ticari kullanımda Pro gerekir (ücretli, onayınız olmadan açılmaz).",
    "0 ₺",
  ],
  ["Remotion", "Kişiler ve 3 kişiye kadar şirketler için ücretsiz", "0 ₺"],
];

const Quota = async () => {
  const [usage, records, tts, voice, voices] = await Promise.all([
    getUsage(),
    getRecords(),
    getTtsUsage(),
    getVoice(),
    getVoices(),
  ]);
  const narrator = voices.find((v) => v.id === voice.voice);
  const today = new Date().toISOString().slice(0, 10);
  const ttsDays = Object.entries(tts).sort(([a], [b]) => b.localeCompare(a));
  const measured = records.filter((r) => r.metrics?.totalSeconds);
  const minutes =
    measured.reduce((sum, r) => sum + (r.metrics?.totalSeconds ?? 0), 0) / 60;
  const megabytes = records.reduce(
    (sum, r) => sum + (r.video?.megabytes ?? 0),
    0,
  );
  const perFilm = measured.length ? minutes / measured.length : 0;
  return (
    <>
      <Header
        back={{ href: "/diger", label: "Diğer" }}
        title="Kota ve maliyet"
        lede="Etkin ücretli servis yok. Aylık maliyet: 0 ₺."
      />
      <div className="stats">
        <div className="stat">
          <b>{perFilm ? `${perFilm.toFixed(0)} dk` : "—"}</b>
          <span>Film başına ölçülen üretim süresi</span>
        </div>
        <div className="stat">
          <b>{megabytes.toFixed(0)} MB</b>
          <span>Üretilen filmlerin toplamı</span>
        </div>
        <div className="stat">
          <b>{perFilm ? `${Math.round(perFilm * 4 * 30)} dk` : "—"}</b>
          <span>Günde 4 filmle aylık çalışma süresi (tahmin)</span>
        </div>
        <div className="stat">
          <b>
            {records.length && megabytes
              ? `${(((megabytes / records.length) * 120) / 1000).toFixed(1)} GB`
              : "—"}
          </b>
          <span>Ayda 120 filmin kaplayacağı alan (tahmin)</span>
        </div>
      </div>
      <Section
        title="Seslendirme kotası"
        note="Yerel sesler (Piper) kota kullanmaz. Gemini API'nin ücretsiz katmanında günlük istek sınırı vardır (kaynaklar 10 ile 100 arasında değişen sayılar veriyor; hesabınızdaki gerçek sınır Google AI Studio'da yazar). Sınır dolarsa üretim durur; ücretli katmana geçilmez."
      >
        <div className="card">
          <Row
            title="Seçili anlatıcı"
            sub={narrator?.licence}
            value={narrator?.name ?? voice.voice}
          />
          <Row
            title="Gemini istekleri · bugün"
            value={String(
              Object.values(tts[today] ?? {}).reduce((a, b) => a + b, 0),
            )}
          />
          {ttsDays.slice(0, 5).map(([day, counts]) => (
            <Row
              key={day}
              title={day}
              sub={Object.entries(counts)
                .map(([id, n]) => `${id}: ${n}`)
                .join(" · ")}
            />
          ))}
        </div>
      </Section>
      <Section
        title="Sınırlar"
        note={
          usage
            ? `Son ölçüm: ${formatDate(usage.checkedAt)}`
            : "Henüz ölçüm yapılmadı; ilk üretimde yapılır."
        }
      >
        <div className="card">
          {(usage?.items ?? []).map((item) => {
            const ratio = item.limit
              ? Math.min(1, (item.used ?? 0) / item.limit)
              : null;
            return (
              <div className="row" key={item.id} style={{ display: "block" }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <span className="grow">{item.label}</span>
                  {item.limit ? (
                    <span className="value">
                      {item.used} / {item.limit} {item.unit}
                    </span>
                  ) : null}
                  <Status value={item.status} />
                </div>
                {ratio !== null ? (
                  <div
                    className={`meter ${item.status === "blocked" ? "bad" : item.status === "warning" ? "warn" : ""}`}
                  >
                    <i style={{ width: `${Math.max(2, ratio * 100)}%` }} />
                  </div>
                ) : null}
                <span className="sub">{item.note}</span>
              </div>
            );
          })}
        </div>
      </Section>
      <Section
        title="Kullanılan servisler"
        note="Koşullar 2026 sonu itibarıyla derlenmiştir ve değişebilir; ayrıntılar docs/STUDIO.md dosyasındadır."
      >
        <div className="card">
          {SERVICES.map(([title, sub, value]) => (
            <Row key={title} title={title} sub={sub} value={value} />
          ))}
        </div>
      </Section>
    </>
  );
};
export default Quota;

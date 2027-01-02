import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { Header, Row, Section } from "@/components/ui";
import { getDiziSettings, getEpisode, getEpisodes, getSeriesList, narrationText } from "@/lib/dizi";

const VOICE: Record<string, string> = {
  bekleniyor: "Kayıt bekleniyor",
  yuklendi: "Yüklendi, üretim bekliyor",
  hizalandi: "Filmde",
};

const VoiceCentre = async () => {
  const [settings, list] = await Promise.all([getDiziSettings(), getSeriesList()]);
  const active = list.find((s) => s.id === settings.aktifDizi) ?? list[0];
  const episodes = active ? await getEpisodes(active) : [];
  const planned = episodes.filter((e) => e.outline.durum === "cekim-plani");
  const details = await Promise.all(
    planned.map((e) => getEpisode(active.id, e.outline.no)),
  );
  return (
    <>
      <Header
        title="Seslendirme merkezi"
        lede={`Anlatıcı: ${settings.seslendirme.anlatici}`}
      />
      <div className="card">
        <Row
          title="Manuel mod"
          sub="Metni kopyalayın, ElevenLabs'te okutun, MP3'ü bölümün sayfasından yükleyin. Görüntü ve altyazı kaydın gerçek zamanlarına göre çizilir."
          value={
            <span className={`pill ${settings.seslendirme.mod === "manuel" ? "good" : ""}`}>
              {settings.seslendirme.mod === "manuel" ? "Açık" : "Yedek"}
            </span>
          }
        />
        <Row
          title="Otomatik mod"
          sub={`${settings.seslendirme.otomatik.not} Gerekenler: ${settings.seslendirme.otomatik.gerekenler.join(", ")}.`}
          value={
            <span className={`pill ${settings.seslendirme.mod === "otomatik" ? "warn" : ""}`}>
              {settings.seslendirme.mod === "otomatik" ? "Açık" : "Kapalı"}
            </span>
          }
        />
      </div>
      <p className="note">
        Kayıt olduğu gibi kullanılır; hızlandırılmaz, yavaşlatılmaz, süzülmez.
        Kaydı olmayan bölüm, başka bir sesle tamamlanmış gibi gösterilmez.
      </p>

      <Section title="Seslendirilecek bölümler">
        {details.length === 0 ? (
          <div className="banner">Çekim planı hazır bölüm yok.</div>
        ) : (
          <div className="stack">
            {details.map((d) => {
              if (!d) {
                return null;
              }
              const narration = narrationText(d.source);
              const state = d.record?.seslendirme.durum ?? "bekleniyor";
              return (
                <div className="card pad stack" key={d.outline.no}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <b>
                      {d.outline.no}. {d.outline.baslik}
                    </b>
                    <span className={`pill ${state === "hizalandi" ? "good" : state === "yuklendi" ? "blue" : "warn"}`}>
                      {VOICE[state]}
                    </span>
                  </div>
                  <p className="prose" style={{ color: "var(--muted)" }}>{narration}</p>
                  <div className="note" style={{ margin: 0 }}>
                    {narration.split(/\s+/).filter(Boolean).length} kelime
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <CopyButton text={narration} label="Metni kopyala" />
                    <Link href={`/dizi/bolum/${active.id}/${d.outline.no}`} className="btn small">
                      Kaydı yükle
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>
    </>
  );
};
export default VoiceCentre;

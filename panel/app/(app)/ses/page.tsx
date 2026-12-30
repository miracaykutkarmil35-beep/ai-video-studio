import { Submit } from "@/components/Submit";
import { Header, Row, Section } from "@/components/ui";
import { saveVoice } from "@/lib/actions";
import { getVoice, getVoices, getVoiceSamples, mediaUrl } from "@/lib/data";

const Voice = async () => {
  const [voice, voices, samples] = await Promise.all([
    getVoice(),
    getVoices(),
    getVoiceSamples(),
  ]);
  const sampleOf = (id: string) => samples.samples.find((s) => s.id === id);
  const ready = voices.filter((v) => sampleOf(v.id)?.available);
  const waiting = voices.filter((v) => !sampleOf(v.id)?.available);
  return (
    <>
      <Header
        back={{ href: "/diger", label: "Diğer" }}
        title="Seslendirme"
        lede="Bütün seride tek anlatıcı. Seçim bir sonraki üretimden itibaren geçerlidir; bir filmin içinde ses değişmez."
      />
      <form action={saveVoice}>
        <Section
          title="Anlatıcı sesi"
          note={`Her ses aynı metni okur: “${samples.text}” Ölçümler ses dosyasından alınır; doğallığı siz dinleyerek değerlendirirsiniz.`}
        >
          <div className="stack">
            {ready.map((v) => {
              const s = sampleOf(v.id)!;
              return (
                <label key={v.id} className="card pad stack voice">
                  <span className="voice-head">
                    <input
                      type="radio"
                      name="voice"
                      value={v.id}
                      defaultChecked={voice.voice === v.id}
                      disabled={!v.commercial || v.engine === "supplied"}
                    />
                    <span>
                      <strong>{v.name}</strong>
                      {voice.voice === v.id ? " · seçili" : ""}
                      <span className="sub">{v.description}</span>
                    </span>
                  </span>
                  <audio
                    controls
                    preload="none"
                    src={mediaUrl(`public/${s.file}`) ?? ""}
                    style={{ width: "100%" }}
                  />
                  <span className="sub">
                    {s.ownText
                      ? `${s.seconds} sn · temel frekans ${s.medianPitchHz} Hz · örnek, verdiğiniz kaydın kendisidir (ortak deneme metni değil)`
                      : `${s.seconds} sn · ${s.wordsPerMinute} kelime/dk · temel frekans ${s.medianPitchHz} Hz · geri okuma hatası ${s.readBackErrors}/${s.readBackOf} harf`}
                  </span>
                  <span className="sub">
                    Lisans: {v.licence}
                    {v.commercial ? "" : " — filmde kullanılamaz"}
                    {v.engine === "supplied"
                      ? " Stüdyo bu sesi kendisi üretemediği için otomatik üretimin anlatıcısı olarak seçilemez."
                      : ""}
                  </span>
                </label>
              );
            })}
          </div>
        </Section>
        {waiting.length ? (
          <Section
            title="Örneği henüz üretilemeyen sesler"
            note="Bu sesler için ses dosyası yoktur; sahte örnek gösterilmez. Gereken şey sağlanınca örnekler üretilir ve burada dinlenebilir."
          >
            <div className="card">
              {waiting.map((v) => (
                <Row
                  key={v.id}
                  title={v.name}
                  sub={`${v.description} Eksik: ${sampleOf(v.id)?.reason ?? "örnek üretilmedi"}.`}
                />
              ))}
            </div>
          </Section>
        ) : null}
        <Section
          title="Anlatım"
          note="Hız, sesin kendi konuşma temposunu ayarlar (1,00 doğal tempo; büyüdükçe yavaşlar). Kayıt bittikten sonra ses hızlandırılmaz: metin 60 saniyeye sığmazsa üretim durur ve metin kısaltılır."
        >
          <div className="card">
            <div className="field">
              <label htmlFor="style">Anlatım üslubu</label>
              <select
                id="style"
                name="style"
                className="input"
                defaultValue={voice.style}
              >
                {Object.entries(voice.styles).map(([id, style]) => (
                  <option key={id} value={id}>
                    {style.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="pace">Konuşma hızı (0,85 – 1,20)</label>
              <input
                id="pace"
                name="pace"
                className="input"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.85"
                max="1.2"
                defaultValue={voice.pace}
              />
            </div>
          </div>
        </Section>
        <div className="section">
          <Submit className="btn primary">Kaydet</Submit>
        </div>
      </form>
      <Section title="Doğrulama" note={voice.verification}>
        <div />
      </Section>
      <Section
        title="Bilinen sınır"
        note="Yerel açık kaynak sesler (Piper) anlaşılırdır ama profesyonel bir belgesel anlatıcısının doğallığına ulaşmaz. Üslup yönlendirmesi yalnızca Gemini seslerinde etkilidir; Piper seslerinde üslup yalnızca tempoyu değiştirir."
      >
        <div />
      </Section>
    </>
  );
};
export default Voice;

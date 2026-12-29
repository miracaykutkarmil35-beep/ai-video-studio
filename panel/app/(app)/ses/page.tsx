import { Submit } from "@/components/Submit";
import { Header, Row, Section } from "@/components/ui";
import { saveVoice } from "@/lib/actions";
import { getVoice } from "@/lib/data";

const Voice = async () => {
  const voice = await getVoice();
  return (
    <>
      <Header
        back={{ href: "/diger", label: "Diğer" }}
        title="Seslendirme"
        lede="Bütün seride tek anlatıcı. Ayarlar bir sonraki üretimden itibaren geçerlidir."
      />
      <div className="card">
        <Row title="Ses" sub={voice.licence} value={voice.voice} />
        <Row
          title="Motor"
          sub="Yerel çalışır; hesap, anahtar ya da ücret gerektirmez."
          value="Piper"
        />
        <Row title="Doğrulama" sub={voice.verification} />
      </div>
      <form action={saveVoice}>
        <Section
          title="Okuma"
          note="Hız 1,00 ölçülen doğal tempodur; büyüdükçe yavaşlar. Metin 60 saniyeye sığmazsa üretim durur, film kısaltılmaz."
        >
          <div className="card">
            <div className="field">
              <label htmlFor="pace">Hız çarpanı (0,80 – 1,25)</label>
              <input
                id="pace"
                name="pace"
                className="input"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.8"
                max="1.25"
                defaultValue={voice.pace}
              />
            </div>
            <div className="field">
              <label htmlFor="sentenceSilence">
                Cümle arası sessizlik, saniye (0 – 0,6)
              </label>
              <input
                id="sentenceSilence"
                name="sentenceSilence"
                className="input"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                max="0.6"
                defaultValue={voice.sentenceSilence}
              />
            </div>
          </div>
        </Section>
        <div className="section">
          <Submit className="btn primary">Kaydet</Submit>
        </div>
      </form>
      <Section
        title="Bilinen sınır"
        note="Bu ses açık kaynaklı bir sentez sesidir: anlaşılır ve tutarlıdır, ancak profesyonel bir seslendirme sanatçısının vurgu ve duygusuna ulaşmaz. Daha doğal Türkçe sesler ya ücretlidir ya da ticari kullanıma kapalı lisanslıdır."
      >
        <div />
      </Section>
    </>
  );
};
export default Voice;

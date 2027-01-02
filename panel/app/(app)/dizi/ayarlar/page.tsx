import { Notice } from "@/components/dizi-ui";
import { Submit } from "@/components/Submit";
import { Header, Row, Section } from "@/components/ui";
import { getDiziSettings } from "@/lib/dizi";
import { saveDiziSettings } from "@/lib/dizi-actions";
import { getStore } from "@/lib/store";

const Settings = async ({
  searchParams,
}: {
  searchParams: Promise<{ bildirim?: string }>;
}) => {
  const { bildirim } = await searchParams;
  const settings = await getDiziSettings();
  const store = getStore();
  return (
    <>
      <Header title="Dizi ayarları" />
      <Notice text={bildirim} />
      <form action={saveDiziSettings}>
        <div className="card">
          <label className="row">
            <span className="grow">
              Günlük otomatik üretim
              <span className="sub">{settings.otomasyon.not}</span>
            </span>
            <input type="checkbox" className="switch" name="otomasyon" defaultChecked={settings.otomasyon.acik} />
          </label>
          <div className="field">
            <label htmlFor="saat1">Birinci bölüm saati (Türkiye)</label>
            <input id="saat1" name="saat1" type="time" className="input" defaultValue={settings.otomasyon.saatler[0]} required />
          </div>
          <div className="field">
            <label htmlFor="saat2">İkinci bölüm saati (Türkiye)</label>
            <input id="saat2" name="saat2" type="time" className="input" defaultValue={settings.otomasyon.saatler[1]} required />
          </div>
          <div className="field">
            <label htmlFor="sesModu">Seslendirme</label>
            <select id="sesModu" name="sesModu" className="input" defaultValue={settings.seslendirme.mod}>
              <option value="manuel">Manuel: MP3&apos;ü ben yüklerim</option>
              <option value="otomatik">Otomatik: ElevenLabs hesabım okusun</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="sesKimligi">ElevenLabs ses kimliği (Voice ID)</label>
            <input id="sesKimligi" name="sesKimligi" className="input" maxLength={64} defaultValue={settings.seslendirme.otomatik.sesKimligi ?? ""} autoCapitalize="off" autoCorrect="off" />
          </div>
          <div className="field">
            <label htmlFor="sesAdi">Sesin adı (isteğe bağlı)</label>
            <input id="sesAdi" name="sesAdi" className="input" maxLength={60} defaultValue={settings.seslendirme.otomatik.sesAdi ?? ""} />
          </div>
          <label className="row">
            <span className="grow">
              Seçim modu
              <span className="sub">
                Bölüm sonunda izleyiciye A/B sorusu sorulur (açıklama metnine eklenir). Sorusu yazılmış bölümlerde geçerlidir.
              </span>
            </span>
            <input type="checkbox" className="switch" name="secim" defaultChecked={settings.secimModu} />
          </label>
        </div>
        <Section note="Zamanlanmış görevin saatleri GitHub tarafında sabittir (12.30 ve 20.30); burada değiştirilen saatler yayın takvimini belirler. Görev saatini de değiştirmek için .github/workflows/dizi.yml güncellenmelidir.">
          <Submit className="btn primary">Kaydet</Submit>
        </Section>
      </form>

      <Section title="Bağlantılar ve sınırlar">
        <div className="card">
          <Row title="Veri kaynağı" sub={store.label} />
          <Row
            title="Üretim işçisi"
            sub={store.dispatchWorkflow ? "GitHub Actions (dizi.yml) bu panelden başlatılabilir." : "Panel yerel depoya bağlı; işçi buradan başlatılamaz."}
            value={<span className={`pill ${store.dispatchWorkflow ? "good" : "warn"}`}>{store.dispatchWorkflow ? "Bağlı" : "Bağlı değil"}</span>}
          />
          <Row title="Seslendirme" sub={`${settings.seslendirme.mod === "manuel" ? "Manuel mod" : "Otomatik mod"} · ${settings.seslendirme.anlatici}`} />
          <Row
            title="ElevenLabs otomatik mod"
            sub={settings.seslendirme.otomatik.not}
            value={
              <span className={`pill ${settings.seslendirme.mod === "otomatik" ? "warn" : ""}`}>
                {settings.seslendirme.mod === "otomatik" ? "Açık" : "Kapalı"}
              </span>
            }
          />
          <Row title="Senaryo yazarı" sub={settings.yazar.not} value={<span className="pill warn">{settings.yazar.saglayici === "yok" ? "Bağlı değil" : settings.yazar.saglayici}</span>} />
          <Row title="Ücretli servisler" sub="Onayınız olmadan hiçbir ücretli servis etkinleştirilmez." value={<span className="pill good">{settings.ucretliServisler ? "Açık" : "Kapalı"}</span>} />
          <Row title="Instagram'a otomatik paylaşım" sub="Videoları siz paylaşırsınız." value={<span className="pill good">Kapalı</span>} />
        </div>
      </Section>
    </>
  );
};
export default Settings;

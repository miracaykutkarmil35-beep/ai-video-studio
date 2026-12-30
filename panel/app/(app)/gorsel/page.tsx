import { Submit } from "@/components/Submit";
import { Header, Row, Section } from "@/components/ui";
import { saveVisual } from "@/lib/actions";
import { getVisual } from "@/lib/data";

const Visual = async () => {
  const visual = await getVisual();
  const usable = visual.providers.filter((p) => p.available);
  const blocked = visual.providers.filter((p) => !p.available);
  return (
    <>
      <Header
        back={{ href: "/diger", label: "Diğer" }}
        title="Görsel motoru"
        lede="Filmlerin görüntüsü hangi kaynaklardan gelebilir ve hangi kalitede çizilir."
      />
      <form action={saveVisual}>
        <Section
          title="Görsel kaynakları"
          note="Kapalı bir kaynakla yapılmış sahne kalite kontrolden geçmez. Her sahnenin türü (gerçek görüntü, canlandırma, görselleştirme) filmde ekranda yazar."
        >
          <div className="card">
            {usable.map((p) => (
              <label key={p.id} className="row">
                <span className="grow">
                  <span>{p.name}</span>
                  <span className="sub">
                    {p.note} Maliyet: {p.cost}.
                  </span>
                </span>
                <input
                  type="checkbox"
                  name={`provider:${p.id}`}
                  defaultChecked={visual.enabled.includes(p.id)}
                />
              </label>
            ))}
          </div>
        </Section>
        <Section
          title="Gerçekçilik ve kalite"
          note="Bu ayar render parametrelerini doğrudan değiştirir; görüntünün içeriğini değiştirmez."
        >
          <div className="card">
            {Object.entries(visual.qualities).map(([id, q]) => (
              <label key={id} className="row">
                <span className="grow">
                  <span>{q.label}</span>
                  <span className="sub">{q.note}</span>
                </span>
                <input
                  type="radio"
                  name="quality"
                  value={id}
                  defaultChecked={visual.quality === id}
                />
              </label>
            ))}
          </div>
        </Section>
        <div className="section">
          <Submit className="btn primary">Kaydet</Submit>
        </div>
      </form>
      <Section
        title="Şu an kullanılamayan kaynaklar"
        note="Bunlar çalışıyormuş gibi gösterilmez. Ücretli olanlar siz onaylamadan etkinleştirilmez."
      >
        <div className="card">
          {blocked.map((p) => (
            <Row
              key={p.id}
              title={p.name}
              sub={`${p.reason} Maliyet: ${p.cost}.`}
            />
          ))}
        </div>
      </Section>
    </>
  );
};
export default Visual;

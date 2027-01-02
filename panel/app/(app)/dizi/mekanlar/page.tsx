import { Header, Row } from "@/components/ui";
import { getLocations } from "@/lib/dizi";

const Locations = async () => {
  const locations = await getLocations();
  return (
    <>
      <Header
        title="Mekân kütüphanesi"
        lede="Mekânlar üç boyutlu sahne olarak bir kez kurulur ve bölümler arasında yeniden kullanılır."
      />
      <div className="stack">
        {locations.map((m) => (
          <div className="card" key={m.id}>
            <Row
              title={m.ad}
              sub={m.tanim}
              value={
                <span className={`pill ${m.durum === "hazir" ? "good" : ""}`}>
                  {m.durum === "hazir" ? "Hazır" : "Planlandı"}
                </span>
              }
            />
            {m.hareketliParcalar ? (
              <Row title="Hareketli parçalar" sub={m.hareketliParcalar.join(", ")} />
            ) : null}
            {m.isaretler ? <Row title="Oyuncu işaretleri" sub={m.isaretler.join(", ")} /> : null}
            {m.lisans ? <Row title="Lisans" sub={m.lisans} /> : null}
          </div>
        ))}
      </div>
      <p className="note">
        “Planlandı” yazan mekânlar henüz kurulmadı; o mekânda geçen bölümler
        kurulmadan üretilemez.
      </p>
    </>
  );
};
export default Locations;

import { Header, Row, Section } from "@/components/ui";
import { mediaUrl } from "@/lib/data";
import { getCharacters, getSeriesList } from "@/lib/dizi";

const Characters = async () => {
  const [characters, list] = await Promise.all([getCharacters(), getSeriesList()]);
  const roles = list.flatMap((s) =>
    s.karakterler.map((k) => ({ ...k, series: s.ad })),
  );
  return (
    <>
      <Header
        title="Karakter kütüphanesi"
        lede="Her karakter tek bir tanım dosyasından üretilir ve her bölümde aynı model kullanılır: yüz, vücut, saç ve kıyafet bölümden bölüme değişmez."
      />
      <div className="stack">
        {characters.map((c) => {
          const role = roles.find((r) => r.kutuphane === c.id);
          const preview = c.preview ? mediaUrl(c.preview) : null;
          return (
            <div className="card" key={c.id}>
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt={`${c.name} model önizlemesi`} style={{ width: "100%", display: "block" }} />
              ) : null}
              <Row
                title={c.name}
                sub={role ? `${role.series} · ${role.rol}` : "Henüz bir dizide kullanılmıyor"}
                value={
                  <span className={`pill ${c.built ? "good" : "warn"}`}>
                    {c.built ? "Model hazır" : "Model üretilmedi"}
                  </span>
                }
              />
              {role ? <Row title="Görünüm" sub={`${role.fiziksel} ${role.kiyafet}`} /> : null}
              <Row
                title="Tanım"
                sub={`Ten: ${c.skin.texture} · saç: ${c.hair.style} · kıyafet: ${c.clothes
                  .map((item) => (typeof item === "string" ? item : item.item))
                  .join(", ")}`}
              />
            </div>
          );
        })}
      </div>
      <Section
        title="Henüz modeli olmayan roller"
        note="Bu karakterler hikâye kitabında tanımlı; modelleri, göründükleri bölümün çekim planı yazılırken üretilir."
      >
        <div className="card">
          {roles.filter((r) => !characters.some((c) => c.id === r.kutuphane && c.built)).length === 0 ? (
            <Row title="Bütün rollerin modeli hazır." />
          ) : (
            roles
              .filter((r) => !characters.some((c) => c.id === r.kutuphane && c.built))
              .map((r) => <Row key={`${r.series}-${r.id}`} title={`${r.ad} · ${r.yas}`} sub={`${r.series} · ${r.fiziksel}`} />)
          )}
        </div>
      </Section>
      <p className="note">
        Modeller MakeHuman&apos;ın CC0 (kamu malı) varlıklarından üretilir; kıyafetler
        logosuz düz kumaş olarak yeniden boyanır. Lisans kayıtları:
        dizi/LISANSLAR.md.
      </p>
    </>
  );
};
export default Characters;

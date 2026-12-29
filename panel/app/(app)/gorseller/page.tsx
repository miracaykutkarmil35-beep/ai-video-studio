import { Header, Row, Section } from "@/components/ui";
import { getProduction, getRecords, mediaUrl } from "@/lib/data";

const KIND: Record<string, string> = {
  texture: "Doku",
  procedural: "Üretilmiş görsel",
  font: "Yazı tipi",
  voice: "Ses",
  music: "Müzik",
  data: "Veri",
};

const Assets = async () => {
  const records = await getRecords();
  const productions = (
    await Promise.all(records.map((r) => getProduction(r.id)))
  ).filter((p) => p?.plan);
  return (
    <>
      <Header
        title="Görsel kütüphanesi"
        lede="Filmlerde kullanılan her görsel, ses ve veri; kaynağı ve lisansıyla."
      />
      {productions.length === 0 ? (
        <div className="banner">Henüz kayıtlı varlık yok.</div>
      ) : null}
      {productions.map((p) => {
        const cover = mediaUrl(p!.record.cover?.file, p!.record.cover?.url);
        const sheet = mediaUrl(p!.qc?.files.contactSheet);
        return (
          <Section key={p!.record.id} title={p!.record.title}>
            <div className="stack">
              {cover || sheet ? (
                <div className="card pad stack">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {cover ? (
                    <img
                      src={cover}
                      alt="Kapak görseli"
                      style={{ width: 140, borderRadius: 12 }}
                      loading="lazy"
                    />
                  ) : null}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {sheet ? (
                    <img
                      className="sheetimg"
                      src={sheet}
                      alt="Filmden kareler"
                      loading="lazy"
                    />
                  ) : null}
                </div>
              ) : null}
              <div className="card">
                {p!.plan!.assets.map((a) => (
                  <Row
                    key={a.id}
                    title={a.title}
                    sub={
                      <>
                        {KIND[a.kind] ?? a.kind} · {a.source}
                        <br />
                        Lisans: {a.licence}
                        {a.depictsHypothetical
                          ? " · Varsayımsal görüntü, belgesel değildir"
                          : ""}
                      </>
                    }
                  />
                ))}
              </div>
            </div>
          </Section>
        );
      })}
    </>
  );
};
export default Assets;

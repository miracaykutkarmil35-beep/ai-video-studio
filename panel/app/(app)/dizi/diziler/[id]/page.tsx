import { notFound } from "next/navigation";
import { DiziPill } from "@/components/dizi-ui";
import { Header, LinkRow, Row, Section } from "@/components/ui";
import { getEpisodes, getSeries } from "@/lib/dizi";

const SeriesPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const series = await getSeries(id);
  if (!series) {
    notFound();
  }
  const episodes = await getEpisodes(series);
  const name = (key: string) =>
    series.karakterler.find((k) => k.id === key)?.ad ?? key;
  return (
    <>
      <Header
        back={{ href: "/dizi/diziler", label: "Diziler" }}
        eyebrow={series.tur}
        title={series.ad}
        lede={series.tanitim}
      />
      <Section title="Bölümler">
        <div className="card">
          {episodes.map((e) => (
            <LinkRow
              key={e.outline.no}
              href={`/dizi/bolum/${series.id}/${e.outline.no}`}
              title={`${e.outline.no}. ${e.outline.baslik}`}
              sub={`Bitiş: ${e.outline.bitis.tur}${
                e.outline.durum === "ozet" ? " · çekim planı yazılmadı" : ""
              }`}
              value={<DiziPill value={e.durum} />}
            />
          ))}
        </div>
      </Section>

      <Section title="Hikâye kitabı" note={`Anlatıcı: ${series.anlatici}`}>
        <div className="card">
          <Row title="Başlangıç" sub={series.anaHikaye.baslangic} />
          <Row title="Gelişme" sub={series.anaHikaye.gelisme} />
          <Row title="Son" sub={series.anaHikaye.son} />
          <Row title="Tema" sub={series.tema} />
        </div>
      </Section>

      <Section title="Karakterler">
        <div className="card">
          {series.karakterler.map((k) => (
            <Row
              key={k.id}
              title={`${k.ad} · ${k.yas}`}
              sub={
                <>
                  {k.rol} {k.kisilik}
                  <br />
                  {k.fiziksel} {k.kiyafet}
                  <br />
                  {Object.entries(k.iliskiler)
                    .map(([who, what]) => `${name(who)}: ${what}`)
                    .join(" · ")}
                </>
              }
            />
          ))}
        </div>
      </Section>

      <Section title="Mekânlar">
        <div className="card">
          {series.mekanlar.map((m) => (
            <Row
              key={m.id}
              title={m.ad}
              sub={m.tanim}
              value={
                <span className={`pill ${m.set ? "good" : ""}`}>
                  {m.set ? "Hazır" : "Kurulmadı"}
                </span>
              }
            />
          ))}
        </div>
      </Section>

      <Section title="Zaman çizelgesi">
        <div className="card">
          <ol className="timeline">
            {series.zamanCizelgesi.map((z, i) => (
              <li key={i}>
                <time>{z.zaman}</time>
                {z.olay}
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section title="Önemli nesneler">
        <div className="card">
          {series.onemliNesneler.map((n) => (
            <Row key={n.id} title={n.ad} sub={n.anlam} />
          ))}
        </div>
      </Section>

      <Section
        title="Sırlar ve ipuçları"
        note="Bu bölüm izleyiciye gösterilmez; süreklilik denetimi içindir."
      >
        <div className="card">
          {series.sirlar.map((s, i) => (
            <Row
              key={i}
              title={s.sir}
              sub={`İpuçları: ${s.ipuclari.join(", ")}. bölüm`}
              value={`${s.aciklandigiBolum}. bölüm`}
            />
          ))}
        </div>
      </Section>

      <Section title="Final">
        <div className="card pad">
          <p className="prose">{series.final}</p>
        </div>
      </Section>

      <Section title="Süreklilik kuralları">
        <div className="card">
          {series.sureklilikKurallari.map((rule, i) => (
            <Row key={i} title={rule} />
          ))}
        </div>
      </Section>
    </>
  );
};
export default SeriesPage;

import { Header, LinkRow, Section } from "@/components/ui";
import { getDiziSettings, getEpisodes, getSeriesList } from "@/lib/dizi";

const SeriesList = async () => {
  const [list, settings] = await Promise.all([getSeriesList(), getDiziSettings()]);
  const episodes = await Promise.all(list.map(getEpisodes));
  return (
    <>
      <Header
        title="Diziler"
        lede="Her dizi on bölümdür. İlk bölüm üretilmeden önce bütün bölümler ve hikâye kitabı yazılır."
      />
      <Section>
        {list.length === 0 ? (
          <div className="banner">Henüz dizi yok.</div>
        ) : (
          <div className="card">
            {list.map((series, i) => (
              <LinkRow
                key={series.id}
                href={`/dizi/diziler/${series.id}`}
                title={series.ad}
                sub={`${series.tur} · ${
                  episodes[i].filter((e) => e.record?.video).length
                } / ${series.bolumSayisi} bölüm üretildi${
                  series.id === settings.aktifDizi ? " · aktif" : ""
                }`}
              />
            ))}
          </div>
        )}
      </Section>
    </>
  );
};
export default SeriesList;

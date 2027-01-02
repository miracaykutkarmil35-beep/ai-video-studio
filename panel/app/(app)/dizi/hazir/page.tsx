import Link from "next/link";
import { DiziPill } from "@/components/dizi-ui";
import { Header, Section } from "@/components/ui";
import { mediaUrl } from "@/lib/data";
import { getEpisodes, getSeriesList } from "@/lib/dizi";

const Ready = async () => {
  const list = await getSeriesList();
  const all = (
    await Promise.all(
      list.map(async (s) => (await getEpisodes(s)).map((e) => ({ ...e, series: s }))),
    )
  )
    .flat()
    .filter((e) => e.record?.video && e.durum !== "arsiv");
  const finished = all.filter((e) => !e.record?.video?.taslak);
  const drafts = all.filter((e) => e.record?.video?.taslak);
  const grid = (items: typeof all) => (
    <div className="videos">
      {items.map((e) => {
        const cover = mediaUrl(e.record?.kapak?.dosya, e.record?.kapak?.url);
        return (
          <Link key={`${e.series.id}-${e.outline.no}`} href={`/dizi/bolum/${e.series.id}/${e.outline.no}`}>
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt="" className="poster" />
            ) : (
              <div className="poster" />
            )}
            <div className="meta">
              {e.outline.no}. {e.outline.baslik}
            </div>
            <div style={{ marginTop: 6 }}>
              <DiziPill value={e.durum} />
            </div>
          </Link>
        );
      })}
    </div>
  );
  return (
    <>
      <Header title="Hazır videolar" lede="Seslendirmesiyle üretilmiş, kontrolden geçmiş bölümler." />
      <Section>
        {finished.length === 0 ? (
          <div className="banner">
            Henüz seslendirmeli bölüm yok. Bir bölümün kaydını yüklediğinizde
            burada görünür.
          </div>
        ) : (
          grid(finished)
        )}
      </Section>
      {drafts.length > 0 ? (
        <Section
          title="Animasyon taslakları"
          note="Taslaklar seslendirmesizdir; animasyonu değerlendirmeniz içindir, paylaşılmak için değil."
        >
          {grid(drafts)}
        </Section>
      ) : null}
    </>
  );
};
export default Ready;

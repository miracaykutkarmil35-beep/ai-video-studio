import Link from "next/link";
import { eventLabel } from "@/components/dizi-ui";
import { Header, Section } from "@/components/ui";
import { formatDate } from "@/lib/data";
import { getEpisodes, getSeriesList } from "@/lib/dizi";

const Logs = async () => {
  const list = await getSeriesList();
  const events = (
    await Promise.all(
      list.map(async (s) =>
        (await getEpisodes(s)).flatMap((e) =>
          (e.record?.gecmis ?? []).map((h) => ({ ...h, series: s, no: e.outline.no, baslik: e.outline.baslik })),
        ),
      ),
    )
  )
    .flat()
    .sort((a, b) => b.at.localeCompare(a.at));
  const errors = events.filter((e) => e.olay === "hata" || e.olay === "kalite-kontrol-kaldi" || e.olay === "reddedildi");
  const item = (e: (typeof events)[number], i: number) => (
    <li key={i}>
      <time>{formatDate(e.at)}</time>
      <Link href={`/dizi/bolum/${e.series.id}/${e.no}`}>
        {e.no}. bölüm · {eventLabel(e.olay)}
      </Link>
      {e.ayrinti ? <small>{e.ayrinti}</small> : null}
    </li>
  );
  return (
    <>
      <Header title="Hata ve işlem kayıtları" lede="Her üretim adımı ve her panel işlemi bölümün kaydına yazılır." />
      <Section title={`Hatalar (${errors.length})`}>
        {errors.length === 0 ? (
          <div className="banner">Kayıtlı hata yok.</div>
        ) : (
          <div className="card">
            <ol className="timeline">{errors.map(item)}</ol>
          </div>
        )}
      </Section>
      <Section title="Bütün işlemler">
        {events.length === 0 ? (
          <div className="banner">Henüz işlem yok.</div>
        ) : (
          <div className="card">
            <ol className="timeline">{events.slice(0, 120).map(item)}</ol>
          </div>
        )}
      </Section>
    </>
  );
};
export default Logs;

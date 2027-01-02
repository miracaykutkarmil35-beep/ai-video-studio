import { DiziPill } from "@/components/dizi-ui";
import { Header, LinkRow, Section } from "@/components/ui";
import { formatDate } from "@/lib/data";
import { getEpisodes, getSeriesList } from "@/lib/dizi";
import { getStore } from "@/lib/store";

const Queue = async () => {
  const list = await getSeriesList();
  const all = (
    await Promise.all(
      list.map(async (s) => (await getEpisodes(s)).map((e) => ({ ...e, series: s }))),
    )
  ).flat();
  const of = (...states: string[]) => all.filter((e) => states.includes(e.durum));
  const groups = [
    { title: "Üretiliyor", items: of("uretiliyor") },
    { title: "Sırada", items: of("sirada") },
    { title: "Seslendirme bekliyor", items: all.filter((e) => e.durum === "ses-bekliyor" || (e.durum === "yazildi" && e.outline.durum === "cekim-plani")) },
    { title: "Başarısız", items: of("hata") },
    { title: "Çekim planı yazılmadı", items: all.filter((e) => e.durum === "yazildi" && e.outline.durum === "ozet") },
  ];
  return (
    <>
      <Header
        title="Üretim kuyruğu"
        lede="Bir bölümün çizimi yaklaşık 45 dakika sürer ve panelin içinde değil, işçide (GitHub Actions) çalışır."
      />
      {getStore().dispatchWorkflow ? null : (
        <div className="banner warn">
          <b>Panel yerel depoya bağlı</b>
          Üretim buradan başlatılamaz. Vercel&apos;de GITHUB_REPO ve GITHUB_TOKEN
          tanımlıyken başlatılabilir.
        </div>
      )}
      {groups.map((group) => (
        <Section key={group.title} title={`${group.title} (${group.items.length})`}>
          {group.items.length === 0 ? (
            <div className="banner">Yok.</div>
          ) : (
            <div className="card">
              {group.items.map((e) => (
                <LinkRow
                  key={`${e.series.id}-${e.outline.no}`}
                  href={`/dizi/bolum/${e.series.id}/${e.outline.no}`}
                  title={`${e.outline.no}. ${e.outline.baslik}`}
                  sub={
                    e.record?.hata ??
                    `${e.series.ad}${e.record?.gecmis.length ? ` · ${formatDate(e.record.gecmis[e.record.gecmis.length - 1].at)}` : ""}`
                  }
                  value={<DiziPill value={e.durum} />}
                />
              ))}
            </div>
          )}
        </Section>
      ))}
    </>
  );
};
export default Queue;

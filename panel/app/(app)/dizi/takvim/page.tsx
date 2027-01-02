import { DiziPill } from "@/components/dizi-ui";
import { Header, LinkRow, Row, Section } from "@/components/ui";
import { calendar, getDiziSettings, getEpisodes, getSeriesList } from "@/lib/dizi";

const day = (date: string) =>
  new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );

const Calendar = async () => {
  const [settings, list] = await Promise.all([getDiziSettings(), getSeriesList()]);
  const active = list.find((s) => s.id === settings.aktifDizi) ?? list[0];
  const slots = active ? calendar(settings, await getEpisodes(active), 6) : [];
  const days = [...new Set(slots.map((s) => s.date))];
  return (
    <>
      <Header
        title="Yayın takvimi"
        lede={`Günde ${settings.otomasyon.gunlukBolum} bölüm: ${settings.otomasyon.saatler.join(" ve ")} (Türkiye saati). On bölümlük bir dizi beş günde tamamlanır.`}
      />
      <div className="banner">
        <b>Bu bir paylaşım planıdır</b>
        Panel Instagram&apos;a paylaşım yapmaz. Sıradaki bölüm hazırsa indirip bu
        saatlerde kendiniz paylaşırsınız.
      </div>
      {days.map((date) => (
        <Section key={date} title={day(date)}>
          <div className="card">
            {slots
              .filter((s) => s.date === date)
              .map((s) =>
                s.episode && active ? (
                  <LinkRow
                    key={s.time}
                    href={`/dizi/bolum/${active.id}/${s.episode.outline.no}`}
                    title={`${s.time} · ${s.episode.outline.no}. bölüm`}
                    sub={s.episode.outline.baslik}
                    value={<DiziPill value={s.episode.durum} />}
                  />
                ) : (
                  <Row key={s.time} title={s.time} sub="Bu saate bölüm yok" />
                ),
              )}
          </div>
        </Section>
      ))}
      <Section>
        <div className="card">
          <LinkRow href="/dizi/ayarlar" title="Saatleri değiştir" />
        </div>
      </Section>
    </>
  );
};
export default Calendar;

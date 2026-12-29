import Link from "next/link";
import { Header, Row, Section, Status } from "@/components/ui";
import {
  formatDate,
  getAutomation,
  getRecords,
  getRuns,
  getTopics,
} from "@/lib/data";
import { queue, upcomingSlots } from "@/lib/schedule";

const Calendar = async () => {
  const [automation, runs, topics, records] = await Promise.all([
    getAutomation(),
    getRuns(),
    getTopics(),
    getRecords(),
  ]);
  const slots = upcomingSlots(automation, runs, 3);
  const days = [...new Set(slots.map((s) => s.date))];
  const next = queue(topics.topics);
  const history = Object.entries(runs.slots)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 20);
  const day = (date: string) =>
    new Intl.DateTimeFormat("tr-TR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(new Date(`${date}T12:00:00Z`));
  return (
    <>
      <Header
        title="Üretim takvimi"
        lede={`Günde ${automation.dailyCount} film · ${automation.slots.slice(0, automation.dailyCount).join(", ")} (${automation.timezone})`}
      />
      {!automation.enabled ? (
        <div className="banner">
          <b>Otomasyon kapalı</b>
          Aşağıdaki saatler plandır; otomasyon açılana kadar hiçbirinde üretim
          yapılmaz.
        </div>
      ) : null}
      {days.map((date) => (
        <Section key={date} title={day(date)}>
          <div className="card">
            {slots
              .filter((s) => s.date === date)
              .map((s) => (
                <Row
                  key={s.key}
                  title={s.time}
                  sub={
                    s.run?.note ??
                    (s.run?.productionId
                      ? s.run.productionId
                      : s.state === "past"
                        ? "Bu saatte üretim yapılmadı"
                        : automation.enabled
                          ? "Planlandı"
                          : "Otomasyon kapalı")
                  }
                  value={
                    s.run ? (
                      <Status value={s.run.status} />
                    ) : s.state === "next" ? (
                      <span className="pill blue">Sıradaki</span>
                    ) : undefined
                  }
                />
              ))}
          </div>
        </Section>
      ))}
      <Section
        title="Sıradaki konular"
        note="Sıra: önce öncelik, sonra bir önceki filmle aynı kategoriden kaçınma. Her üretim, konusunun film planı depoda hazırsa başlar."
      >
        <div className="card">
          {next.slice(0, 6).map((t, i) => (
            <Row
              key={t.id}
              title={t.question}
              sub={`${t.category} · Öncelik ${t.priority}`}
              value={i + 1}
            />
          ))}
          {next.length === 0 ? <Row title="Çekilebilir konu kalmadı" /> : null}
        </div>
      </Section>
      <Section title="Geçmiş çalışmalar">
        <div className="card">
          {history.length === 0 ? (
            <Row
              title="Henüz zamanlanmış üretim yok"
              sub="Elle üretilen filmler Videolar bölümündedir."
            />
          ) : null}
          {history.map(([key, run]) => (
            <Row
              key={key}
              title={key.replace("T", " · ")}
              sub={run.note ?? run.productionId}
              value={<Status value={run.status} />}
            />
          ))}
        </div>
      </Section>
      <Section title="Üretilen filmler">
        <div className="card">
          {records.map((r) => (
            <Link key={r.id} href={`/videolar/${r.id}`} className="row chev">
              <span className="grow">
                {r.title}
                <span className="sub">{formatDate(r.createdAt)}</span>
              </span>
              <Status value={r.status} />
            </Link>
          ))}
        </div>
      </Section>
    </>
  );
};
export default Calendar;

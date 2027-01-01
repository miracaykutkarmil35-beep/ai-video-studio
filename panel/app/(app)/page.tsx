import Link from "next/link";
import { Header, LinkRow, Row, Section, Status } from "@/components/ui";
import { Submit } from "@/components/Submit";
import { resume } from "@/lib/actions";
import {
  formatDate,
  getAutomation,
  getRecords,
  getRuns,
  getTopics,
  mediaUrl,
} from "@/lib/data";
import { queue, upcomingSlots } from "@/lib/schedule";
import { getStore } from "@/lib/store";

const Dashboard = async () => {
  const [automation, runs, records, topics] = await Promise.all([
    getAutomation(),
    getRuns(),
    getRecords(),
    getTopics(),
  ]);
  const waiting = records.filter((r) => r.status === "review");
  const approved = records.filter(
    (r) => r.status === "approved" || r.status === "shared",
  );
  const next = upcomingSlots(automation, runs, 2).find(
    (s) => s.state === "next",
  );
  const producible = queue(topics.topics);
  const latest = records[0];
  const cover = latest ? mediaUrl(latest.cover?.file, latest.cover?.url) : null;
  return (
    <>
      <Header
        eyebrow="Ya Şöyle Olsaydı?"
        title="Stüdyo"
        lede={`Veri kaynağı: ${getStore().label}`}
      />
      <div className="stack">
        {runs.paused ? (
          <div className="banner bad">
            <b>Üretim duraklatıldı</b>
            {runs.paused.reason}
            <span className="note" style={{ margin: 0 }}>
              {formatDate(runs.paused.at)}
            </span>
            <form action={resume} style={{ marginTop: 8 }}>
              <Submit className="btn small" busy="Kaldırılıyor…">
                Duraklatmayı kaldır
              </Submit>
            </form>
          </div>
        ) : null}
        {waiting.length > 0 ? (
          <Link href={`/videolar/${waiting[0].id}`} className="banner warn">
            <b>{waiting.length} film onayınızı bekliyor</b>
            {waiting[0].title}
          </Link>
        ) : null}
        {!automation.enabled ? (
          <div className="banner">
            <b>Günlük otomatik üretim kapalı</b>
            {approved.length === 0
              ? "İlk film sizin tarafınızdan onaylanmadan açılamaz."
              : "Otomasyon ayarlarından açabilirsiniz."}
          </div>
        ) : (
          <div className="banner good">
            <b>Günlük otomatik üretim açık</b>
            {next
              ? `Sıradaki üretim: ${next.date} ${next.time}`
              : "Bugün için planlı saat kalmadı."}
          </div>
        )}
      </div>

      <Section>
        <div className="stats">
          <div className="stat">
            <b>{waiting.length}</b>
            <span>İnceleme bekleyen</span>
          </div>
          <div className="stat">
            <b>{approved.length}</b>
            <span>Onaylanan film</span>
          </div>
          <div className="stat">
            <b>
              {topics.topics.filter((t) => t.status === "available").length}
            </b>
            <span>Kullanılmamış konu</span>
          </div>
          <div className="stat">
            <b>{producible.length}</b>
            <span>Mevcut görsel setle çekilebilir</span>
          </div>
        </div>
      </Section>

      {latest ? (
        <Section title="Son üretim">
          <Link
            href={`/videolar/${latest.id}`}
            className="card"
            style={{
              display: "flex",
              gap: 14,
              padding: 12,
              alignItems: "center",
            }}
          >
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cover}
                alt=""
                style={{
                  width: 84,
                  aspectRatio: "9 / 16",
                  objectFit: "cover",
                  borderRadius: 10,
                }}
              />
            ) : null}
            <span className="grow" style={{ display: "grid", gap: 6 }}>
              <b style={{ fontSize: 17, lineHeight: 1.25 }}>{latest.title}</b>
              <span className="note" style={{ margin: 0 }}>
                {latest.category} · {formatDate(latest.updatedAt)}
              </span>
              <span>
                <Status value={latest.status} />
              </span>
            </span>
          </Link>
        </Section>
      ) : null}

      <Section title="Durum">
        <div className="card">
          <LinkRow
            href="/takvim"
            title="Üretim takvimi"
            value={`${automation.dailyCount} film/gün`}
          />
          <LinkRow href="/kota" title="Kota ve maliyet" value="0 ₺" />
          <LinkRow
            href="/kalite"
            title="Kalite kontrol raporları"
            value={records.filter((r) => r.qc).length}
          />
          <Row
            title="Sıradaki konu"
            sub={producible[0]?.question ?? "Çekilebilir konu kalmadı"}
          />
        </div>
      </Section>
    </>
  );
};
export default Dashboard;

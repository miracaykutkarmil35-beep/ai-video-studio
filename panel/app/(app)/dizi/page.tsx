import Link from "next/link";
import { DiziPill } from "@/components/dizi-ui";
import { Header, LinkRow, Row, Section } from "@/components/ui";
import { formatDate, mediaUrl } from "@/lib/data";
import {
  calendar,
  getDiziSettings,
  getDiziTopics,
  getEpisodes,
  getRequests,
  getSeriesList,
} from "@/lib/dizi";
import { getStore } from "@/lib/store";

const Dashboard = async () => {
  const [settings, list, topics, requests] = await Promise.all([
    getDiziSettings(),
    getSeriesList(),
    getDiziTopics(),
    getRequests(),
  ]);
  const active = list.find((s) => s.id === settings.aktifDizi) ?? list[0];
  const episodes = active ? await getEpisodes(active) : [];
  const count = (...states: string[]) =>
    episodes.filter((e) => states.includes(e.durum)).length;
  const review = episodes.filter((e) => e.durum === "inceleme");
  const voice = episodes.filter(
    (e) => e.durum === "ses-bekliyor" || (e.durum === "yazildi" && e.outline.durum === "cekim-plani"),
  );
  const failed = episodes.filter((e) => e.durum === "hata");
  const latest = [...episodes].reverse().find((e) => e.record?.video);
  const cover = latest
    ? mediaUrl(latest.record?.kapak?.dosya, latest.record?.kapak?.url)
    : null;
  const next = active ? calendar(settings, episodes, 2)[0] : undefined;
  return (
    <>
      <Header
        eyebrow="3D animasyon dizi stüdyosu"
        title="Dizi"
        lede={`Veri kaynağı: ${getStore().label}`}
      />
      <div className="stack">
        {failed.length > 0 ? (
          <Link
            href={`/dizi/bolum/${active.id}/${failed[0].outline.no}`}
            className="banner bad"
          >
            <b>{failed.length} bölüm başarısız</b>
            {failed[0].outline.no}. bölüm: {failed[0].record?.hata ?? "ayrıntı kayıtta"}
          </Link>
        ) : null}
        {review.length > 0 ? (
          <Link
            href={`/dizi/bolum/${active.id}/${review[0].outline.no}`}
            className="banner warn"
          >
            <b>{review.length} bölüm onayınızı bekliyor</b>
            {review[0].outline.no}. bölüm · {review[0].outline.baslik}
          </Link>
        ) : null}
        {voice.length > 0 ? (
          <Link href="/dizi/ses" className="banner warn">
            <b>{voice.length} bölüm seslendirme bekliyor</b>
            Metni kopyalayıp ElevenLabs kaydını yükleyin.
          </Link>
        ) : null}
        <div className={`banner ${settings.otomasyon.acik ? "good" : ""}`}>
          <b>
            Günlük otomatik üretim {settings.otomasyon.acik ? "açık" : "kapalı"}
          </b>
          {settings.otomasyon.acik
            ? `Her gün ${settings.otomasyon.saatler.join(" ve ")} (Türkiye saati).`
            : "İlk test bölümünü onaylamanızdan sonra, sizin isteğinizle açılır."}
        </div>
      </div>

      {active ? (
        <Section title="Aktif dizi">
          <div className="card">
            <LinkRow
              href={`/dizi/diziler/${active.id}`}
              title={active.ad}
              sub={active.tanitim}
            />
            <Row title="Bölüm" value={`${episodes.length} / ${active.bolumSayisi}`} />
            <Row
              title="Çekim planı hazır"
              value={episodes.filter((e) => e.outline.durum === "cekim-plani").length}
            />
            <Row title="Onaylanan" value={count("onaylandi", "paylasildi")} />
            <Row title="Paylaşılan" value={count("paylasildi")} />
          </div>
        </Section>
      ) : (
        <Section title="Aktif dizi">
          <div className="banner">Henüz dizi yok.</div>
        </Section>
      )}

      {latest && active ? (
        <Section title="Son üretilen">
          <Link
            href={`/dizi/bolum/${active.id}/${latest.outline.no}`}
            className="card"
            style={{ display: "grid", gridTemplateColumns: "96px 1fr", gap: 14, padding: 12 }}
          >
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt="" className="poster" />
            ) : (
              <div className="poster" />
            )}
            <div className="stack" style={{ alignContent: "center" }}>
              <div style={{ fontWeight: 650 }}>
                {latest.outline.no}. bölüm · {latest.outline.baslik}
              </div>
              <div>
                <DiziPill value={latest.durum} />
              </div>
              <div className="note" style={{ margin: 0 }}>
                {latest.record?.video?.taslak
                  ? "Seslendirmesiz animasyon taslağı"
                  : "Seslendirmeli"}{" "}
                · {formatDate(latest.record?.video?.uretildi)}
              </div>
            </div>
          </Link>
        </Section>
      ) : null}

      <Section title="Özet">
        <div className="stats">
          <div className="stat">
            <b>{topics.konular.filter((k) => k.durum === "havuzda").length}</b>
            <span>havuzdaki konu</span>
          </div>
          <div className="stat">
            <b>{requests.istekler.filter((r) => r.durum === "bekliyor").length}</b>
            <span>yazılmayı bekleyen hikâye</span>
          </div>
          <div className="stat">
            <b>{count("sirada", "uretiliyor")}</b>
            <span>üretim kuyruğunda</span>
          </div>
          <div className="stat">
            <b>{next ? next.time : "—"}</b>
            <span>
              {next?.episode
                ? `sıradaki yayın: ${next.episode.outline.no}. bölüm`
                : "sıradaki yayın saati"}
            </span>
          </div>
        </div>
      </Section>
      <p className="note">
        Panel Instagram&apos;a hiçbir şey göndermez. Videoları indirip kendiniz
        paylaşırsınız.
      </p>
    </>
  );
};
export default Dashboard;

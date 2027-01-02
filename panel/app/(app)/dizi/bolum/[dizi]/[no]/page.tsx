import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/CopyButton";
import { DiziPill, eventLabel, Notice, ResultPill } from "@/components/dizi-ui";
import { Submit } from "@/components/Submit";
import { Header, Row, Section } from "@/components/ui";
import { formatDate, mediaUrl } from "@/lib/data";
import { getEpisode, narrationText } from "@/lib/dizi";
import { produceEpisode, reviewEpisode, uploadNarration } from "@/lib/dizi-actions";
import { getStore } from "@/lib/store";

const EpisodePage = async ({
  params,
  searchParams,
}: {
  params: Promise<{ dizi: string; no: string }>;
  searchParams: Promise<{ bildirim?: string }>;
}) => {
  const { dizi, no } = await params;
  const { bildirim } = await searchParams;
  const episode = await getEpisode(dizi, Number(no));
  if (!episode) {
    notFound();
  }
  const { series, outline, source, record } = episode;
  const store = getStore();
  const video = mediaUrl(record?.video?.dosya, record?.video?.url);
  const cover = mediaUrl(record?.kapak?.dosya, record?.kapak?.url);
  const local = (url: string | null) =>
    url?.startsWith("/api/media") ? `${url}&download=1` : url;
  const narration = narrationText(source);
  const words = narration.split(/\s+/).filter(Boolean).length;
  const durum = record?.durum ?? "yazildi";
  const draft = record?.video?.taslak ?? false;
  const canApprove =
    durum === "inceleme" &&
    !draft &&
    record?.kontrol?.kaldi === 0 &&
    !record?.metinDegisti;
  const hidden = (
    <>
      <input type="hidden" name="dizi" value={series.id} />
      <input type="hidden" name="bolum" value={outline.no} />
    </>
  );
  return (
    <>
      <Header
        back={{ href: `/dizi/diziler/${series.id}`, label: series.ad }}
        eyebrow={`${outline.no}. bölüm`}
        title={outline.baslik}
      />
      <Notice text={bildirim} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <DiziPill value={durum} />
        {record?.kontrol ? (
          <span className={`pill ${record.kontrol.kaldi ? "bad" : record.kontrol.uyari ? "warn" : "good"}`}>
            Otomatik kontrol: {record.kontrol.gecti} geçti
            {record.kontrol.uyari ? `, ${record.kontrol.uyari} uyarı` : ""}
            {record.kontrol.kaldi ? `, ${record.kontrol.kaldi} kaldı` : ""}
          </span>
        ) : null}
      </div>
      {draft ? (
        <div className="banner warn" style={{ marginBottom: 14 }}>
          <b>Bu bir animasyon taslağıdır</b>
          Seslendirme yok; görüntü tahmini okuma süresine göre çizildi. Kayıt
          yüklendiğinde bölüm, sesin gerçek zamanlarına göre yeniden üretilir.
          Taslak onaylanamaz ve paylaşılmak için değildir.
        </div>
      ) : null}
      {record?.metinDegisti ? (
        <div className="banner warn" style={{ marginBottom: 14 }}>
          <b>Metin değişti</b>
          Bu video eski metinle üretildi. Yeni metnin kaydını yükleyin.
        </div>
      ) : null}
      {durum === "hata" && record?.hata ? (
        <div className="banner bad" style={{ marginBottom: 14 }}>
          <b>Üretim başarısız</b>
          {record.hata}
        </div>
      ) : null}

      {video ? (
        <video
          className="player"
          src={video}
          poster={cover ?? undefined}
          controls
          playsInline
          preload="metadata"
        />
      ) : (
        <div className="banner">
          {outline.durum === "ozet"
            ? "Bu bölümün çekim planı henüz yazılmadı; yalnızca özeti var."
            : "Bu bölüm henüz üretilmedi."}
        </div>
      )}
      <div className="btns two" style={{ marginTop: 12 }}>
        {video ? (
          <a className="btn primary" href={local(video) ?? video} download>
            MP4 indir
          </a>
        ) : (
          <span className="btn" aria-disabled="true">
            MP4 yok
          </span>
        )}
        {cover ? (
          <a className="btn" href={local(cover) ?? cover} download>
            Kapağı indir
          </a>
        ) : (
          <span className="btn" aria-disabled="true">
            Kapak yok
          </span>
        )}
      </div>
      {record?.video ? (
        <p className="note">
          {record.video.megabayt} MB · {record.video.sure} sn · 1080×1920 · 30
          kare/sn · H.264 + AAC · {formatDate(record.video.uretildi)}
        </p>
      ) : null}

      {durum === "inceleme" ? (
        <Section
          title="İnceleme ve onay"
          note="Otomatik kontrol biçimi, süreyi, sesi ve sürekliliği ölçer. Bölümün iyi olup olmadığına siz karar verirsiniz."
        >
          <form action={reviewEpisode} className="card">
            {hidden}
            <label className="check">
              <input type="checkbox" name="izledim" required disabled={!canApprove} />
              Bölümü baştan sona, sesli izledim.
            </label>
            <div className="field">
              <label htmlFor="not">Not (isteğe bağlı)</label>
              <input id="not" name="not" className="input" maxLength={300} />
            </div>
            <div className="pad btns">
              <Submit className="btn primary" name="islem" value="onayla" disabled={!canApprove} busy="Onaylanıyor…">
                Onayla
              </Submit>
              <Submit className="btn danger" name="islem" value="reddet" busy="…">
                Reddet
              </Submit>
            </div>
          </form>
        </Section>
      ) : null}
      {durum === "onaylandi" || durum === "paylasildi" ? (
        <Section
          title="Paylaşım"
          note="Panel Instagram'a hiçbir şey göndermez. Videoyu indirip kendiniz paylaşır, sonra burada işaretlersiniz."
        >
          <form action={reviewEpisode} className="btns">
            {hidden}
            {durum === "onaylandi" ? (
              <Submit className="btn primary" name="islem" value="paylasildi" busy="…">
                Paylaşıldı olarak işaretle
              </Submit>
            ) : (
              <Submit className="btn" name="islem" value="paylasilmadi" busy="…">
                Paylaşıldı işaretini kaldır
              </Submit>
            )}
          </form>
        </Section>
      ) : null}

      <Section title="Bölüm özeti">
        <div className="card">
          <Row title="İlk cümle (kanca)" sub={outline.kanca} />
          <Row title="Özet" sub={outline.ozet} />
          <Row title={`Bitiş · ${outline.bitis.tur}`} sub={outline.bitis.metin} />
          {outline.secim ? (
            <Row
              title="İzleyici sorusu (seçim modu)"
              sub={`${outline.secim.soru} A: ${outline.secim.a} · B: ${outline.secim.b}`}
            />
          ) : null}
        </div>
      </Section>

      {source ? (
        <>
          <Section
            title="Seslendirme metni"
            note={`${words} kelime. ElevenLabs'te dizinin sesiyle (Dizi → Ayarlar) tek parça okutun; kaydı hızlandırmadan, olduğu gibi yükleyin.`}
          >
            <div className="card">
              {source.anlatim.map((line) => (
                <Row key={line.id} title={line.spoken ?? line.text} />
              ))}
              <div className="pad" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <CopyButton text={narration} label="Seslendirme metnini kopyala" />
                <Link href={`/dizi/bolum/${series.id}/${outline.no}/metin`} className="btn small">
                  Metni düzenle
                </Link>
              </div>
            </div>
          </Section>

          <Section
            title="Seslendirme kaydı"
            note="MP3, en çok 4 MB. Kayıt olduğu gibi kullanılır: hız, perde ya da süzgeç uygulanmaz. Görüntü ve altyazı kaydın zamanlarına göre yeniden çizilir."
          >
            <form action={uploadNarration} className="card">
              {hidden}
              <Row
                title="Durum"
                value={
                  record?.seslendirme.durum === "hizalandi"
                    ? "Filmde"
                    : record?.seslendirme.durum === "yuklendi"
                      ? "Yüklendi, üretim bekliyor"
                      : "Bekleniyor"
                }
              />
              <div className="field">
                <label htmlFor="kayit">ElevenLabs MP3 dosyası</label>
                <input id="kayit" name="kayit" type="file" accept="audio/mpeg,.mp3" required className="input" />
              </div>
              <div className="pad">
                <Submit className="btn primary" busy="Yükleniyor…">
                  Kaydı yükle ve üret
                </Submit>
              </div>
            </form>
          </Section>

          <Section title="Paylaşım metni">
            <div className="card pad stack">
              <p className="prose">{source.aciklama}</p>
              <div>
                <CopyButton text={source.aciklama} label="Açıklamayı kopyala" />
              </div>
            </div>
          </Section>

          <Section title="Çekim planı" note={`${source.shots.length} çekim`}>
            <div className="card">
              {source.shots.map((shot, i) => (
                <Row key={shot.id} title={`${i + 1}. ${shot.not ?? shot.id}`} />
              ))}
            </div>
          </Section>
        </>
      ) : null}

      {record?.kontrol ? (
        <Section title="Kalite kontrol">
          <div className="card">
            {record.kontrol.maddeler.map((c) => (
              <Row key={c.id} title={c.baslik} sub={c.ayrinti} value={<ResultPill value={c.sonuc} />} />
            ))}
          </div>
          {record.kontrol.foy ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={mediaUrl(record.kontrol.foy) ?? ""}
              alt="Her çekimden bir kare"
              style={{ width: "100%", borderRadius: 12, marginTop: 12 }}
            />
          ) : null}
        </Section>
      ) : null}

      {source ? (
        <Section
          title="Yeniden üret"
          note={
            store.dispatchWorkflow
              ? "Üretim GitHub Actions üzerinde çalışır ve yaklaşık 45 dakika sürer. Bu yol GitHub üzerinde henüz denenmedi."
              : "Panel yerel depoya bağlı; üretim buradan başlatılamaz."
          }
        >
          <div className="stack">
            <form action={produceEpisode}>
              {hidden}
              <Submit className="btn" disabled={!store.dispatchWorkflow || record?.seslendirme.durum !== "yuklendi" && record?.seslendirme.durum !== "hizalandi"} busy="Başlatılıyor…">
                Yüklü kayıtla yeniden üret
              </Submit>
            </form>
            <form action={produceEpisode}>
              {hidden}
              <input type="hidden" name="taslak" value="true" />
              <Submit className="btn" disabled={!store.dispatchWorkflow} busy="Başlatılıyor…">
                Seslendirmesiz animasyon taslağı üret
              </Submit>
            </form>
          </div>
        </Section>
      ) : null}

      {record ? (
        <Section title="Arşiv">
          <form action={reviewEpisode}>
            {hidden}
            {durum === "arsiv" ? (
              <Submit className="btn" name="islem" value="arsivden-cikar" busy="…">
                Arşivden çıkar
              </Submit>
            ) : (
              <Submit className="btn danger" name="islem" value="arsivle" busy="…" disabled={durum === "uretiliyor"}>
                Arşivle
              </Submit>
            )}
          </form>
        </Section>
      ) : null}

      {record && record.gecmis.length > 0 ? (
        <Section title="İşlem geçmişi">
          <div className="card">
            <ol className="timeline">
              {[...record.gecmis].reverse().map((h, i) => (
                <li key={i}>
                  <time>{formatDate(h.at)}</time>
                  {eventLabel(h.olay)}
                  {h.ayrinti ? <small>{h.ayrinti}</small> : null}
                </li>
              ))}
            </ol>
          </div>
        </Section>
      ) : null}
    </>
  );
};
export default EpisodePage;

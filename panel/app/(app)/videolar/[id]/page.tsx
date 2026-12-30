import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/CopyButton";
import { Submit } from "@/components/Submit";
import { Header, Row, Section, Status } from "@/components/ui";
import { regenerate, reviewProduction } from "@/lib/actions";
import { formatDate, getProduction, mediaUrl } from "@/lib/data";
import { getStore } from "@/lib/store";

const CLAIM: Record<string, string> = {
  fact: "Bilimsel veri",
  hypothesis: "Bilimsel hipotez",
  hypothetical: "Varsayım",
  question: "Soru",
};

const Detail = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const production = await getProduction(id);
  if (!production) {
    notFound();
  }
  const { record, plan, qc } = production;
  const store = getStore();
  const video = mediaUrl(record.video?.file, record.video?.url);
  const cover = mediaUrl(record.cover?.file, record.cover?.url);
  const local = (url: string | null) =>
    url?.startsWith("/api/media") ? `${url}&download=1` : url;
  const download = local(video);
  const caption = plan
    ? `${plan.publish.caption}\n\n${plan.publish.hashtags.join(" ")}`
    : "";
  const stale = Boolean(record.scriptChangedAt);
  const canApprove =
    record.status === "review" && qc?.automated === "pass" && !stale;
  return (
    <>
      <Header
        back={{ href: "/videolar", label: "Videolar" }}
        eyebrow={`Bölüm ${String(record.episode).padStart(2, "0")} · ${record.category}`}
        title={record.title}
      />
      <div
        style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}
      >
        <Status value={record.status} />
        {qc ? (
          <span className={`pill ${qc.automated === "pass" ? "good" : "bad"}`}>
            Otomatik kontrol: {qc.summary.pass} geçti
            {qc.summary.warn ? `, ${qc.summary.warn} uyarı` : ""}
            {qc.summary.fail ? `, ${qc.summary.fail} hata` : ""}
          </span>
        ) : null}
      </div>
      {stale ? (
        <div className="banner warn" style={{ marginBottom: 14 }}>
          <b>Senaryo değişti</b>
          Bu film eski senaryoyla üretildi. Onaylanabilmesi için yeniden
          üretilmesi gerekir.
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
        <div className="banner">Bu üretimin film dosyası yok.</div>
      )}
      <div className="btns two" style={{ marginTop: 12 }}>
        {download ? (
          <a className="btn primary" href={download} download>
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
      {record.video ? (
        <p className="note">
          {record.video.megabytes} MB · 1080×1920 · H.264 + AAC
        </p>
      ) : null}

      {record.status === "review" ? (
        <Section
          title="İnceleme ve onay"
          note="Otomatik kontroller biçimi, sürekliliği ve ses seviyesini ölçer; filmin iyi olup olmadığına ve kaynakların doğruluğuna siz karar verirsiniz."
        >
          <form action={reviewProduction} className="card">
            <input type="hidden" name="id" value={record.id} />
            <label className="check">
              <input
                type="checkbox"
                name="watched"
                required
                disabled={!canApprove}
              />
              Filmi baştan sona, sesli izledim.
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="sources"
                required
                disabled={!canApprove}
              />
              Kaynakları açıp filmdeki bilgilerle karşılaştırdım.
            </label>
            <div className="field">
              <label htmlFor="note">Not (isteğe bağlı)</label>
              <input id="note" name="note" className="input" maxLength={300} />
            </div>
            <div className="pad btns">
              <Submit
                className="btn primary"
                name="action"
                value="approve"
                disabled={!canApprove}
                busy="Onaylanıyor…"
              >
                Onayla
              </Submit>
              <Submit
                className="btn danger"
                name="action"
                value="reject"
                busy="…"
              >
                Reddet
              </Submit>
            </div>
          </form>
        </Section>
      ) : null}
      {record.status === "approved" || record.status === "shared" ? (
        <Section
          title="Paylaşım"
          note="Panel Instagram'a hiçbir şey göndermez. Filmi indirip kendiniz paylaşır, sonra burada işaretlersiniz."
        >
          <form action={reviewProduction} className="btns">
            <input type="hidden" name="id" value={record.id} />
            {record.status === "approved" ? (
              <Submit
                className="btn primary"
                name="action"
                value="share"
                busy="…"
              >
                Paylaşıldı olarak işaretle
              </Submit>
            ) : (
              <Submit className="btn" name="action" value="unshare" busy="…">
                Paylaşıldı işaretini kaldır
              </Submit>
            )}
          </form>
        </Section>
      ) : null}

      {plan ? (
        <>
          <Section title="Paylaşım metni">
            <div className="card pad stack">
              <p className="prose">{plan.publish.caption}</p>
              <div className="tags">
                {plan.publish.hashtags.map((h) => (
                  <span key={h} className="tag">
                    {h}
                  </span>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <CopyButton
                  text={caption}
                  label="Metni ve etiketleri kopyala"
                />
                <CopyButton
                  text={plan.publish.hashtags.join(" ")}
                  label="Yalnızca etiketler"
                />
              </div>
            </div>
          </Section>

          <Section title="Senaryo">
            <div className="card">
              <div className="pad stack">
                <p style={{ fontWeight: 600 }}>{plan.script.logline}</p>
                <p className="prose" style={{ color: "var(--muted)" }}>
                  {plan.script.arc}
                </p>
              </div>
              {plan.scenes.map((scene) => (
                <Row
                  key={scene.id}
                  title={scene.title}
                  sub={scene.purpose}
                  value={`${scene.from}–${scene.to} sn`}
                />
              ))}
              <Link
                href={`/videolar/${record.id}/senaryo`}
                className="row chev"
              >
                <span className="grow" style={{ color: "var(--blue)" }}>
                  Senaryo editörünü aç
                </span>
              </Link>
            </div>
          </Section>

          <Section
            title="Seslendirme metni"
            note={`${plan.narration.voice} · ${plan.narration.direction}`}
          >
            <div className="card">
              {plan.narration.lines.map((line) => (
                <Row
                  key={line.id}
                  title={line.pages.join(" ")}
                  sub={`${line.at.toFixed(1)} sn · ${CLAIM[line.claim] ?? line.claim}`}
                />
              ))}
              <div className="pad">
                <CopyButton
                  text={plan.narration.lines
                    .map((l) => l.pages.join(" "))
                    .join("\n")}
                  label="Metni kopyala"
                />
              </div>
            </div>
          </Section>

          <Section
            title="Kaynaklar"
            note="Gerçek veriler aşağıdaki kaynaklara dayanır; varsayımlar filmde ayrıca etiketlenir."
          >
            <div className="card">
              {plan.research.sources.map((s) => (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="row chev"
                >
                  <span className="grow">
                    {s.title}
                    <span className="sub">
                      {s.publisher}
                      {s.accessed ? ` · erişim ${s.accessed}` : ""}
                    </span>
                  </span>
                </a>
              ))}
            </div>
            <div className="card" style={{ marginTop: 12 }}>
              {plan.research.facts.map((f) => (
                <Row
                  key={f.id}
                  title={f.text}
                  sub={`Gerçek · kaynak: ${f.sourceIds.join(", ")}`}
                />
              ))}
              {plan.research.inferences.map((f) => (
                <Row
                  key={f.id}
                  title={f.text}
                  sub={`Varsayımsal çıkarım · ${f.basis}`}
                />
              ))}
            </div>
          </Section>
        </>
      ) : null}

      {qc ? (
        <Section title="Kalite kontrol">
          <div className="card">
            {qc.checks.map((c) => (
              <Row
                key={c.id}
                title={c.title}
                sub={c.detail}
                value={<Status value={c.status} />}
              />
            ))}
          </div>
          <p className="note">
            {formatDate(qc.checkedAt)} ·{" "}
            <Link
              href={`/kalite?film=${record.id}`}
              style={{ color: "var(--blue)" }}
            >
              Raporun tamamı ve kare tabloları
            </Link>
          </p>
        </Section>
      ) : null}

      <Section
        title="Yeniden üret"
        note={
          store.dispatch
            ? "GitHub Actions üzerinde üretim başlatır; film yaklaşık yarım saat içinde yenilenir."
            : "Yeniden üretim GitHub Actions üzerinde çalışır. Panel şu an yerel depoya bağlı olduğu için buradan başlatılamaz; komut satırında: npx tsx scripts/studio/produce.ts " +
              record.id
        }
      >
        <div className="stack">
          <form action={regenerate}>
            <input type="hidden" name="id" value={record.id} />
            <Submit
              className="btn"
              disabled={!store.dispatch}
              busy="Başlatılıyor…"
            >
              Tümünü yeniden üret (seslendirme dahil)
            </Submit>
          </form>
          <form action={regenerate}>
            <input type="hidden" name="id" value={record.id} />
            <input type="hidden" name="keepNarration" value="true" />
            <div className="field" style={{ padding: 0, border: 0 }}>
              <label htmlFor="segments">
                Yalnızca bir bölümün görüntüsü (seslendirme korunur)
              </label>
              <select id="segments" name="segments" className="input">
                {Array.from(
                  { length: plan?.format.renderSegments ?? 4 },
                  (_, i) => {
                    const length =
                      (plan?.format.durationSeconds ?? 60) /
                      (plan?.format.renderSegments ?? 4);
                    return (
                      <option key={i} value={i + 1}>
                        {i + 1}. bölüm ({i * length}–{(i + 1) * length} sn)
                      </option>
                    );
                  },
                )}
              </select>
            </div>
            <Submit
              className="btn"
              disabled={!store.dispatch}
              busy="Başlatılıyor…"
            >
              Bu bölümü yeniden çiz
            </Submit>
          </form>
          <p className="note">
            Bölüm bazında yeniden çizim, önceki üretimin çalışma dosyaları
            dururken yalnızca o bölümü çizer (yerelde: produce.ts {record.id}{" "}
            --rerender 3 --keep-narration). GitHub Actions her çalışmada temiz
            bir makine açtığı için orada tüm film yeniden çizilir ve seslendirme
            yeniden kaydedilir; bu yol GitHub üzerinde henüz denenmedi.
          </p>
        </div>
      </Section>

      <Section title="Üretim geçmişi">
        <div className="card">
          <ol className="timeline">
            {[...record.history].reverse().map((h, i) => (
              <li key={i}>
                <time>{formatDate(h.at)}</time>
                {h.event}
                {h.detail ? <small>{h.detail}</small> : null}
              </li>
            ))}
          </ol>
        </div>
        {record.metrics ? (
          <p className="note">
            Render {Math.round((record.metrics.renderSeconds ?? 0) / 60)} dk ·
            toplam {Math.round((record.metrics.totalSeconds ?? 0) / 60)} dk
          </p>
        ) : null}
      </Section>
    </>
  );
};
export default Detail;

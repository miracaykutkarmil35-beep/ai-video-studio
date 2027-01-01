import Link from "next/link";
import { Header, Row, Section, Status } from "@/components/ui";
import { formatDate, getProduction, getRecords, mediaUrl } from "@/lib/data";

const Quality = async ({
  searchParams,
}: {
  searchParams: Promise<{ film?: string }>;
}) => {
  const { film } = await searchParams;
  const records = await getRecords();
  const id = film ?? records.find((r) => r.qc)?.id;
  const production = id ? await getProduction(id) : null;
  const qc = production?.qc;
  return (
    <>
      <Header
        back={{ href: "/diger", label: "Diğer" }}
        title="Kalite kontrol"
        lede="Her film teslim edilen dosya üzerinden denetlenir. Geçen film 'hazır' değil, 'incelemeye hazır' olur."
      />
      <div className="chips">
        {records
          .filter((r) => r.qc)
          .map((r) => (
            <Link
              key={r.id}
              href={`/kalite?film=${r.id}`}
              className={`chip ${r.id === id ? "on" : ""}`}
            >
              {r.title}
            </Link>
          ))}
      </div>
      {!qc || !production ? (
        <div className="banner">Henüz kalite raporu yok.</div>
      ) : (
        <>
          <div className={`banner ${qc.automated === "pass" ? "good" : "bad"}`}>
            <b>
              {qc.automated === "pass"
                ? "Otomatik kontrol geçti"
                : "Otomatik kontrol başarısız"}
            </b>
            {qc.summary.pass} geçti · {qc.summary.warn} uyarı ·{" "}
            {qc.summary.fail} hata · {formatDate(qc.checkedAt)}
          </div>
          <Section title="Denetimler">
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
          </Section>
          <Section
            title="15, 30 ve 45. saniye birleşimleri"
            note="Her satır bir birleşim: ilk iki kare önceki parçanın sonu, son iki kare sonraki parçanın başı."
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="sheetimg"
              src={mediaUrl(qc.files.joins) ?? ""}
              alt="Parça birleşimlerinin iki yanındaki kareler"
              loading="lazy"
            />
          </Section>
          <Section title="Filmden kareler">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="sheetimg"
              src={mediaUrl(qc.files.contactSheet) ?? ""}
              alt="Filmin eşit aralıklı 24 karesi"
              loading="lazy"
            />
          </Section>
          {qc.humanChecklist ? (
            <Section
              title="Yayın öncesi on iki ölçüt"
              note="Makinenin ölçebildiği kısım yazılıdır; geri kalanına puan verilmez, sizin izlemeniz beklenir. Film siz onaylamadan 'hazır' sayılmaz."
            >
              <div className="card checklist">
                {qc.humanChecklist.map((c) => (
                  <Row
                    key={c.id}
                    title={c.title}
                    sub={
                      <>
                        {c.automated
                          ? `Otomatik: ${c.automated}. `
                          : "Otomatik ölçüm yok. "}
                        {c.human}
                      </>
                    }
                    value={<span className="verdict">sizde</span>}
                  />
                ))}
              </div>
            </Section>
          ) : null}
          <Section title="Otomatik kontrolün göremedikleri">
            <div className="card">
              {qc.limits.map((l) => (
                <Row key={l} title={l} />
              ))}
            </div>
          </Section>
          <div className="section">
            <Link className="btn" href={`/videolar/${production.record.id}`}>
              Filmi aç
            </Link>
          </div>
        </>
      )}
    </>
  );
};
export default Quality;

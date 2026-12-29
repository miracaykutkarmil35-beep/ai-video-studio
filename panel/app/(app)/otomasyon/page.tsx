import { Submit } from "@/components/Submit";
import { Header, Row, Section } from "@/components/ui";
import { resume, saveAutomation } from "@/lib/actions";
import { formatDate, getAutomation, getRecords, getRuns } from "@/lib/data";

const HOURS = [
  "07:00",
  "09:00",
  "10:30",
  "12:00",
  "14:00",
  "16:00",
  "18:00",
  "20:00",
  "21:30",
];

const Automation = async () => {
  const [automation, runs, records] = await Promise.all([
    getAutomation(),
    getRuns(),
    getRecords(),
  ]);
  const approved = records.some(
    (r) => r.status === "approved" || r.status === "shared",
  );
  const options = [...new Set([...HOURS, ...automation.slots])].sort();
  return (
    <>
      <Header
        back={{ href: "/diger", label: "Diğer" }}
        title="Otomasyon"
        lede="Zamanlanmış üretim GitHub Actions üzerinde çalışır."
      />
      {runs.paused ? (
        <div className="banner bad" style={{ marginBottom: 14 }}>
          <b>Üretim duraklatıldı</b>
          {runs.paused.reason}
          <span className="note" style={{ margin: 0 }}>
            {formatDate(runs.paused.at)}
          </span>
          <form action={resume} style={{ marginTop: 8 }}>
            <Submit className="btn small" busy="…">
              Duraklatmayı kaldır
            </Submit>
          </form>
        </div>
      ) : null}
      <form action={saveAutomation}>
        <div className="card">
          <label className="row">
            <span className="grow">
              Günlük otomatik üretim
              <span className="sub">
                {approved
                  ? "Açıkken her saatte bir film üretilir ve incelemenize sunulur."
                  : "İlk film sizin tarafınızdan onaylanmadan açılamaz."}
              </span>
            </span>
            <input
              type="checkbox"
              name="enabled"
              className="switch"
              defaultChecked={automation.enabled}
              disabled={!approved}
            />
          </label>
          <div className="field">
            <label htmlFor="dailyCount">Günlük film sayısı</label>
            <select
              id="dailyCount"
              name="dailyCount"
              className="input"
              defaultValue={automation.dailyCount}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </div>
        </div>
        <Section
          title={`Üretim saatleri · ${automation.timezone}`}
          note="Günlük sayı kadar saat, en erkenden başlayarak kullanılır. Yeni bir saat eklemek iş akışı dosyasındaki zamanlamayı da güncellemeyi gerektirir; varsayılan dört saat hazırdır."
        >
          <div className="card">
            {options.map((slot) => (
              <label key={slot} className="check">
                <input
                  type="checkbox"
                  name="slot"
                  value={slot}
                  defaultChecked={automation.slots.includes(slot)}
                  disabled={
                    !["09:00", "12:00", "16:00", "20:00"].includes(slot)
                  }
                />
                {slot}
              </label>
            ))}
          </div>
        </Section>
        <div className="section">
          <Submit className="btn primary">Kaydet</Submit>
        </div>
      </form>
      <Section title="Kurallar">
        <div className="card">
          <Row
            title="Geç başlayan iş"
            sub={`Zamanlanmış iş ${automation.catchUpHours} saate kadar gecikirse o saatin filmi yine üretilir; daha geç kalırsa saat atlanır.`}
          />
          <Row
            title="Yeniden deneme"
            sub={`Bir saat için en çok ${automation.maxAttemptsPerSlot} deneme. Sonra konu havuza geri döner.`}
          />
          <Row
            title="Tekrar yok"
            sub="Bir konu yalnızca bir kez üretilir; aynı saat için ikinci bir üretim başlamaz."
          />
          <Row
            title="Ücretli servis"
            sub="Ücretsiz bir sınır dolarsa üretim durur ve burada bildirilir. Ücretli kullanıma kendiliğinden geçilmez."
            value={automation.paidServices ? "Açık" : "Kapalı"}
          />
          <Row
            title="Yapay zekâ yönetmeni"
            sub="Konudan film planı yazan modül henüz bağlı değil. Bağlanana kadar yalnızca planı depoda hazır olan konular üretilir."
            value={
              automation.director.provider === "none"
                ? "Yok"
                : automation.director.provider
            }
          />
          <Row
            title="Instagram"
            sub="Otomatik paylaşım yoktur ve eklenmeyecektir."
          />
        </div>
      </Section>
    </>
  );
};
export default Automation;

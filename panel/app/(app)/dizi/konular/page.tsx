import { Notice } from "@/components/dizi-ui";
import { Submit } from "@/components/Submit";
import { Header, Section } from "@/components/ui";
import { getDiziTopics, TOPIC_KIND } from "@/lib/dizi";
import { addDiziTopic, setDiziTopic } from "@/lib/dizi-actions";

const STATE: Record<string, { label: string; tone: string }> = {
  havuzda: { label: "Havuzda", tone: "" },
  istendi: { label: "Hikâyesi istendi", tone: "blue" },
  uretimde: { label: "Üretimde", tone: "warn" },
  tamamlandi: { label: "Tamamlandı", tone: "good" },
  atlandi: { label: "Atlandı", tone: "" },
};

const Topics = async ({
  searchParams,
}: {
  searchParams: Promise<{ bildirim?: string; tur?: string }>;
}) => {
  const { bildirim, tur } = await searchParams;
  const pool = await getDiziTopics();
  const shown = pool.konular.filter((k) => !tur || k.tur === tur);
  return (
    <>
      <Header
        title="Konu havuzu"
        lede={`${pool.konular.length} özgün fikir · ${pool.konular.filter((k) => k.durum === "havuzda").length} kullanılabilir`}
      />
      <Notice text={bildirim} />
      <nav className="chips" aria-label="Tür">
        <a href="/dizi/konular" className={`chip ${!tur ? "on" : ""}`}>
          Tümü
        </a>
        {Object.entries(TOPIC_KIND).map(([key, label]) => (
          <a key={key} href={`/dizi/konular?tur=${key}`} className={`chip ${tur === key ? "on" : ""}`}>
            {label}
          </a>
        ))}
      </nav>
      <div className="stack">
        {shown.map((k) => (
          <div className="card pad stack" key={k.id}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
              <b>{k.baslik}</b>
              <span className={`pill ${STATE[k.durum]?.tone ?? ""}`}>
                {STATE[k.durum]?.label ?? k.durum}
              </span>
            </div>
            <p className="prose" style={{ color: "var(--muted)" }}>{k.fikir}</p>
            {k.kanca ? <p className="prose">“{k.kanca}”</p> : null}
            <div className="note" style={{ margin: 0 }}>{TOPIC_KIND[k.tur] ?? k.tur}</div>
            {k.durum === "havuzda" || k.durum === "atlandi" ? (
              <form action={setDiziTopic} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input type="hidden" name="id" value={k.id} />
                {k.durum === "havuzda" ? (
                  <>
                    <Submit className="btn small" name="islem" value="iste" busy="…">
                      Hikâyesini iste
                    </Submit>
                    <Submit className="btn small" name="islem" value="atla" busy="…">
                      Atla
                    </Submit>
                  </>
                ) : (
                  <Submit className="btn small" name="islem" value="geri-al" busy="…">
                    Havuza geri al
                  </Submit>
                )}
              </form>
            ) : null}
          </div>
        ))}
      </div>

      <Section title="Yeni fikir ekle">
        <form action={addDiziTopic} className="card">
          <div className="field">
            <label htmlFor="baslik">Başlık</label>
            <input id="baslik" name="baslik" className="input" maxLength={80} required />
          </div>
          <div className="field">
            <label htmlFor="tur">Tür</label>
            <select id="tur" name="tur" className="input">
              {Object.entries(TOPIC_KIND).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="fikir">Fikir (tek cümlelik çatışma)</label>
            <textarea id="fikir" name="fikir" className="input" rows={3} maxLength={400} required />
          </div>
          <div className="field">
            <label htmlFor="kanca">İlk cümle (isteğe bağlı)</label>
            <input id="kanca" name="kanca" className="input" maxLength={200} />
          </div>
          <div className="pad">
            <Submit className="btn primary">Havuza ekle</Submit>
          </div>
        </form>
      </Section>
    </>
  );
};
export default Topics;

import Link from "next/link";
import { Header, Section, Status } from "@/components/ui";
import { Submit } from "@/components/Submit";
import { addTopic, updateTopic } from "@/lib/actions";
import { getBrand, getTopics } from "@/lib/data";

const STATES = [
  ["", "Tümü"],
  ["available", "Kullanılabilir"],
  ["review", "İncelemede"],
  ["used", "Kullanıldı"],
  ["skipped", "Atlandı"],
];

const Topics = async ({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) => {
  const { k = "", d = "", q = "" } = await searchParams;
  const [{ topics }, brand] = await Promise.all([getTopics(), getBrand()]);
  const needle = q.toLocaleLowerCase("tr");
  const shown = topics.filter(
    (t) =>
      (!k || t.category === k) &&
      (!d || t.status === d) &&
      (!needle || t.question.toLocaleLowerCase("tr").includes(needle)),
  );
  const href = (next: Record<string, string>) => {
    const params = new URLSearchParams({
      ...(k ? { k } : {}),
      ...(d ? { d } : {}),
      ...(q ? { q } : {}),
      ...next,
    });
    [...params].forEach(([key, value]) => !value && params.delete(key));
    return `/konular${params.size ? `?${params}` : ""}`;
  };
  return (
    <>
      <Header
        title="Konu havuzu"
        lede={`${topics.length} konu · ${topics.filter((t) => t.status === "available").length} kullanılabilir · ${topics.filter((t) => t.kit).length} konu mevcut görsel setle çekilebilir`}
      />
      <form action="/konular" style={{ marginBottom: 12 }}>
        {k ? <input type="hidden" name="k" value={k} /> : null}
        {d ? <input type="hidden" name="d" value={d} /> : null}
        <input
          className="input"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Konularda ara"
          aria-label="Konularda ara"
        />
      </form>
      <div className="chips" aria-label="Kategori">
        <Link href={href({ k: "" })} className={`chip ${k ? "" : "on"}`}>
          Tüm kategoriler
        </Link>
        {brand.categories.map((c) => (
          <Link
            key={c}
            href={href({ k: c })}
            className={`chip ${k === c ? "on" : ""}`}
          >
            {c}
          </Link>
        ))}
      </div>
      <div className="chips" aria-label="Durum">
        {STATES.map(([value, label]) => (
          <Link
            key={value}
            href={href({ d: value })}
            className={`chip ${d === value ? "on" : ""}`}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="card">
        {shown.length === 0 ? (
          <div className="row">
            <span className="grow sub">Bu süzgece uyan konu yok.</span>
          </div>
        ) : null}
        {shown.map((t) => (
          <details key={t.id} className="row" style={{ display: "block" }}>
            <summary style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <span className="grow">
                {t.question}
                <span className="sub">
                  {t.category} · Öncelik {t.priority} ·{" "}
                  {t.kit ? "Çekilebilir" : "Görsel set gerekli"}
                </span>
              </span>
              <Status value={t.status} />
            </summary>
            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                padding: "12px 0 4px",
              }}
            >
              {t.productionId ? (
                <Link
                  className="btn small"
                  href={`/videolar/${t.productionId}`}
                >
                  Filmi aç
                </Link>
              ) : null}
              {[1, 2, 3]
                .filter((p) => p !== t.priority)
                .map((p) => (
                  <form key={p} action={updateTopic}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="action" value="priority" />
                    <input type="hidden" name="priority" value={p} />
                    <Submit className="btn small" busy="…">
                      Öncelik {p}
                    </Submit>
                  </form>
                ))}
              {t.status === "available" || t.status === "skipped" ? (
                <form action={updateTopic}>
                  <input type="hidden" name="id" value={t.id} />
                  <input
                    type="hidden"
                    name="action"
                    value={t.status === "available" ? "skip" : "restore"}
                  />
                  <Submit className="btn small danger" busy="…">
                    {t.status === "available" ? "Atla" : "Geri al"}
                  </Submit>
                </form>
              ) : null}
            </div>
          </details>
        ))}
      </div>

      <Section
        title="Yeni konu"
        note="Eklenen konu, onu çekebilecek bir görsel set doğrulanana kadar otomatik üretime girmez. Aynı soru ikinci kez eklenemez."
      >
        <form action={addTopic} className="card">
          <div className="field">
            <label htmlFor="question">Soru</label>
            <input
              id="question"
              name="question"
              className="input"
              required
              minLength={12}
              maxLength={140}
              placeholder="… olsaydı?"
            />
          </div>
          <div className="field">
            <label htmlFor="category">Kategori</label>
            <select id="category" name="category" className="input">
              {brand.categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="pad">
            <Submit className="btn primary">Konuyu ekle</Submit>
          </div>
        </form>
      </Section>
    </>
  );
};
export default Topics;

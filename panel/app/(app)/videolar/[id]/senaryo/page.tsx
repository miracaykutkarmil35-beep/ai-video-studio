import { notFound } from "next/navigation";
import { Submit } from "@/components/Submit";
import { Header, Section } from "@/components/ui";
import { saveScript } from "@/lib/actions";
import { getProduction } from "@/lib/data";

const CLAIM: Record<string, string> = {
  fact: "Bilimsel veri",
  hypothesis: "Bilimsel hipotez",
  hypothetical: "Varsayım",
  question: "Soru",
};

const Script = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const production = await getProduction(id);
  if (!production?.plan) {
    notFound();
  }
  const { plan, record } = production;
  const locked = record.status === "approved" || record.status === "shared";
  return (
    <>
      <Header
        back={{ href: `/videolar/${id}`, label: "Film" }}
        title="Senaryo editörü"
        lede={plan.topic.question}
      />
      <div className="banner warn">
        <b>Metni değiştirmek filmi geçersiz kılar</b>
        Seslendirme ve altyazı bu metinden üretilir. Kaydettiğiniz değişiklikten
        sonra film yeniden üretilene kadar onaylanamaz.
        {locked ? " Bu film onaylandığı için metni kilitli." : ""}
      </div>
      <form action={saveScript}>
        <input type="hidden" name="id" value={id} />
        <Section
          title="Anlatım"
          note="Her satır bir altyazı sayfasıdır (en çok iki ekran satırı). Bir cümlenin dayanağı (kaynak ya da varsayım) burada değişmez."
        >
          <div className="card">
            {plan.narration.lines.map((line) => (
              <div className="field" key={line.id}>
                <label htmlFor={line.id}>
                  {line.at.toFixed(1)} sn · {CLAIM[line.claim] ?? line.claim}
                </label>
                <textarea
                  id={line.id}
                  name={`line:${line.id}`}
                  className="input"
                  rows={Math.max(2, line.pages.length)}
                  defaultValue={line.pages.join("\n")}
                  readOnly={locked}
                />
              </div>
            ))}
          </div>
        </Section>
        <Section
          title="Paylaşım metni"
          note="Yalnızca Instagram açıklamasıdır; filmi etkilemez."
        >
          <div className="card">
            <div className="field">
              <label htmlFor="caption">Açıklama</label>
              <textarea
                id="caption"
                name="caption"
                className="input"
                rows={7}
                defaultValue={plan.publish.caption}
                maxLength={2200}
              />
            </div>
          </div>
        </Section>
        <div className="section">
          <Submit className="btn primary">Kaydet</Submit>
        </div>
      </form>
    </>
  );
};
export default Script;

import { notFound } from "next/navigation";
import { Notice } from "@/components/dizi-ui";
import { Submit } from "@/components/Submit";
import { Header, Section } from "@/components/ui";
import { getEpisode } from "@/lib/dizi";
import { saveNarration } from "@/lib/dizi-actions";

const NarrationEditor = async ({
  params,
  searchParams,
}: {
  params: Promise<{ dizi: string; no: string }>;
  searchParams: Promise<{ bildirim?: string }>;
}) => {
  const { dizi, no } = await params;
  const { bildirim } = await searchParams;
  const episode = await getEpisode(dizi, Number(no));
  if (!episode?.source) {
    notFound();
  }
  const { series, outline, source } = episode;
  return (
    <>
      <Header
        back={{ href: `/dizi/bolum/${series.id}/${outline.no}`, label: `${outline.no}. bölüm` }}
        title="Metni düzenle"
        lede="Her kutu bir anlatım satırıdır. Görüntü bazı kelimelere bağlıdır; o kelimeler silinirse kayıt reddedilir ve hangileri olduğu söylenir."
      />
      <Notice text={bildirim} />
      <form action={saveNarration}>
        <input type="hidden" name="dizi" value={series.id} />
        <input type="hidden" name="bolum" value={outline.no} />
        <div className="card">
          {source.anlatim.map((line, i) => (
            <div className="field" key={line.id}>
              <label htmlFor={line.id}>{i + 1}. satır</label>
              <textarea
                id={line.id}
                name={`satir:${line.id}`}
                className="input"
                rows={3}
                maxLength={320}
                defaultValue={line.text}
                required
              />
            </div>
          ))}
        </div>
        <Section note="Metin değişince eski seslendirme geçersiz olur: yeni metni ElevenLabs'te okutup kaydı yeniden yüklemeniz gerekir.">
          <Submit className="btn primary">Metni kaydet</Submit>
        </Section>
      </form>
    </>
  );
};
export default NarrationEditor;

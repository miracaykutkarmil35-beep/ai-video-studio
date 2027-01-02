import Link from "next/link";
import { Notice } from "@/components/dizi-ui";
import { Header, LinkRow, Row, Section } from "@/components/ui";
import { formatDate } from "@/lib/data";
import { getDiziSettings, getRequests } from "@/lib/dizi";

const STEPS = [
  "Konu havuzundan bir fikir seçilir.",
  "On bölümün tamamı planlanır: her bölümün özeti, ilk cümlesi ve bitişi.",
  "Hikâye kitabı yazılır: karakterler, mekânlar, zaman çizelgesi, önemli nesneler, ipuçları, sırlar ve final.",
  "Süreklilik denetlenir: her sırrın ipucu önce, açıklaması sonra gelir; final bütün soruları kapatır.",
  "Her bölüm için çekim planı yazılır: 8-15 çekim, kamera açıları, oyuncu hareketleri, ses ipuçları.",
  "Seslendirme metni panelde görünür; siz kaydı yükleyince bölüm üretilir.",
];

const Story = async ({
  searchParams,
}: {
  searchParams: Promise<{ bildirim?: string }>;
}) => {
  const { bildirim } = await searchParams;
  const [settings, requests] = await Promise.all([getDiziSettings(), getRequests()]);
  const waiting = requests.istekler.filter((r) => r.durum === "bekliyor");
  return (
    <>
      <Header
        title="Hikâye oluşturma"
        lede="Bir konudan on bölümlük diziye giden yol."
      />
      <Notice text={bildirim} />
      <div className={`banner ${settings.yazar.saglayici === "yok" ? "warn" : "good"}`}>
        <b>
          {settings.yazar.saglayici === "yok"
            ? "Otomatik yazar bağlı değil"
            : `Yazar: ${settings.yazar.saglayici}`}
        </b>
        {settings.yazar.not}
      </div>

      <Section
        title="Yazılmayı bekleyen istekler"
        note="İstek bir kayıttır; kendi kendine hikâyeye dönüşmez. Yazar çalıştığında (şu an: bir Claude Code oturumunda 'bekleyen hikâye isteklerini yaz' demeniz yeterli) sırayla işlenir."
      >
        {waiting.length === 0 ? (
          <div className="banner">
            Bekleyen istek yok.{" "}
            <Link href="/dizi/konular" style={{ color: "var(--blue)" }}>
              Konu havuzundan
            </Link>{" "}
            bir fikrin hikâyesini isteyebilirsiniz.
          </div>
        ) : (
          <div className="card">
            {waiting.map((r) => (
              <Row key={r.id} title={r.baslik} sub={formatDate(r.at)} value="Bekliyor" />
            ))}
          </div>
        )}
      </Section>

      <Section title="Adımlar">
        <div className="card">
          {STEPS.map((step, i) => (
            <Row key={i} title={`${i + 1}. ${step}`} />
          ))}
        </div>
      </Section>

      <Section>
        <div className="card">
          <LinkRow href="/dizi/diziler" title="Yazılmış diziler" sub="Hikâye kitapları ve bölümler" />
          <LinkRow href="/dizi/konular" title="Konu havuzu" />
        </div>
      </Section>
    </>
  );
};
export default Story;

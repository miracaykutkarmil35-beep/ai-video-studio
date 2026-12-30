import { Submit } from "@/components/Submit";
import { Header, LinkRow, Section } from "@/components/ui";
import { signOut } from "@/lib/actions";
import { getStore } from "@/lib/store";

const More = () => (
  <>
    <Header title="Diğer" />
    <div className="card">
      <LinkRow
        href="/gorseller"
        title="Görsel kütüphanesi"
        sub="Varlıklar, kaynaklar, lisanslar"
      />
      <LinkRow href="/kalite" title="Kalite kontrol raporları" />
      <LinkRow href="/kota" title="Kota ve maliyet takibi" />
    </div>
    <Section title="Ayarlar">
      <div className="card">
        <LinkRow href="/marka" title="Marka kimliği" />
        <LinkRow
          href="/ses"
          title="Seslendirme"
          sub="Anlatıcı sesi, örnekler, hız, üslup"
        />
        <LinkRow
          href="/gorsel"
          title="Görsel motoru"
          sub="Görsel kaynakları, kalite"
        />
        <LinkRow href="/otomasyon" title="Otomasyon ayarları" />
      </div>
    </Section>
    <Section
      note={`Veri kaynağı: ${getStore().label}. Her değişiklik depoya bir kayıt olarak yazılır.`}
    >
      <form action={signOut}>
        <Submit className="btn danger" busy="Çıkılıyor…">
          Oturumu kapat
        </Submit>
      </form>
    </Section>
  </>
);
export default More;

import { DIZI_STATUS, type DiziStatus } from "@/lib/dizi";

export const DiziPill = ({ value }: { value: DiziStatus }) => (
  <span className={`pill ${DIZI_STATUS[value]?.tone ?? ""}`}>
    {DIZI_STATUS[value]?.label ?? value}
  </span>
);

const RESULT = { gecti: "Geçti", uyari: "Uyarı", kaldi: "Kaldı" } as const;
const RESULT_TONE = { gecti: "good", uyari: "warn", kaldi: "bad" } as const;
export const ResultPill = ({ value }: { value: keyof typeof RESULT }) => (
  <span className={`pill ${RESULT_TONE[value]}`}>{RESULT[value]}</span>
);

/** What an action said, passed back in the address. */
export const Notice = ({ text }: { text?: string }) =>
  text ? (
    <div className="banner" role="status" style={{ marginBottom: 14 }}>
      {text}
    </div>
  ) : null;

const EVENTS: Record<string, string> = {
  "uretim-basladi": "Üretim başladı",
  "uretim-istendi": "Üretim istendi",
  "taslak-hazir": "Animasyon taslağı hazır",
  "inceleme-bekliyor": "İnceleme bekliyor",
  "kalite-kontrol": "Kalite kontrol",
  "kalite-kontrol-kaldi": "Kalite kontrolden kaldı",
  "ses-bekliyor": "Seslendirme bekleniyor",
  "seslendirme-yuklendi": "Seslendirme yüklendi",
  "seslendirme-olculdu": "Seslendirme ölçüldü",
  "metin-duzenlendi": "Metin düzenlendi",
  onaylandi: "Onaylandı",
  reddedildi: "Reddedildi",
  "paylasildi-olarak-isaretlendi": "Paylaşıldı olarak işaretlendi",
  "paylasildi-isareti-kaldirildi": "Paylaşıldı işareti kaldırıldı",
  arsivlendi: "Arşivlendi",
  "arsivden-cikarildi": "Arşivden çıkarıldı",
  yayinlandi: "Dosyalar yüklendi",
  hata: "Hata",
};
export const eventLabel = (event: string) => EVENTS[event] ?? event;

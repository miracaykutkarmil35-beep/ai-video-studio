# Bu depoda çalışan her oturum için kurallar

Bu depo "YA ŞÖYLE OLSAYDI?" serisinin otonom video stüdyosudur. Aşağıdaki
kurallar kalıcıdır: film planı yazan, kod değiştiren ya da üretim başlatan her
oturum bunlara uyar. Kuralların makinece denetlenen kısmı
`studio/config/standards.json` dosyasındadır; üretim hattı (`run-slot.ts`,
`produce.ts`, `qc.ts`) o dosyayı okur ve standarda uymayan planı çizmeden
durdurur. Bir kuralı değiştirmek gerekiyorsa önce kanal sahibine sor.

Ayrıntılı mimari: `docs/STUDIO.md`. Servis araştırması: `docs/ARASTIRMA.md`.

## Değişmeyen sınırlar

- Ücretli hiçbir servis, abonelik ya da API kanal sahibinin açık onayı
  olmadan etkinleştirilmez. Ücretsiz kota bitince üretim **durur** ve panelde
  bildirilir; sessizce ücretli katmana geçilmez.
- Günlük otomatik üretim (`studio/config/automation.json` → `enabled`) yalnızca
  kanal sahibi bir test filmini onayladıktan sonra, onun isteğiyle açılır.
- Instagram'a otomatik paylaşım yapılmaz.
- API anahtarı depoya, istemci koduna ya da sohbete yazılmaz.
- Önceki filmler (`renders/`, `studio/productions/*`) değiştirilmez, silinmez.
- Çalışmayan bir şey çalışıyormuş gibi gösterilmez: sahte düğme, örnek sonuç,
  uydurma ölçüm ya da doğrulanmamış kalite puanı yoktur. Denenmemiş yol
  "denenmedi" diye yazılır.

## Bir film nasıl yapılır

1. **Araştırma.** İddialar birincil kaynaktan (NASA, NOAA, ESA, hakemli
   yayın) doğrulanır. Uydurma istatistik, araştırma ya da kaynak yazılmaz.
   Varsayım, gerçek gibi sunulmaz: her anlatım satırının `claim` alanı
   (`fact`, `hypothetical`, `hypothesis`, `question`) doğru doldurulur.
2. **Ana Film Planı.** Film dört ayrı video değil, tek zaman çizelgesidir.
   Yazım dosyası `studio/productions/<id>/plan.src.json`; `standard: 2`.
   15, 30 ve 45. saniyeler yalnızca render sınırıdır: orada açılış, kapanış,
   logo, kararma, kamera kesmesi ya da müzik başlangıcı olmaz.
3. **Önce ses, sonra görüntü.** `narrate.py` metni kaydeder ve gerçek
   süreleri ölçer; `conform.ts` plandaki ipuçlarını (`"@n05"`,
   `"@n05:kelime"`, `"@n05.end+0.4"`) bu ölçümlerle sayıya çevirip `plan.json`
   üretir. Görüntü sese uydurulur; ses görüntüye uydurulmaz.
4. **Üretim.** `npx tsx scripts/studio/produce.ts <id>`: seslendirme,
   yerleştirme, müzik, miks, dört parça render, birleştirme, kalite kontrol.
5. **İnceleme.** Film `review` durumunda bekler. Otomatik kontrol yalnızca
   ölçülebileni ölçer; filmi "hazır" yapan kanal sahibinin onayıdır.

## Seslendirme

- Anlatıcı: tok, doğal, güven veren, akıcı İstanbul Türkçesi; belgesel
  anlatıcısı gibi. Robotik, monoton ya da teatral değil.
- Metin konuşma dilinde yazılır: kısa cümleler, zor bitişik sayılar yok,
  özel adların ve terimlerin okunuşu denetlenir (`spoken` alanı).
- 60 saniyelik film için başlangıç 110-140 kelimedir; asıl ölçü seçilen sesin
  **gerçek okuma süresidir**. Sığmıyorsa metin kısaltılır.
- Ses kayıttan sonra hızlandırılmaz ya da yavaşlatılmaz. (`postSpeed` hep 1.)
- Bir filmde tek anlatıcı. Tek parça okuyabilen ses (Gemini) filmi tek
  seferde okur; cümle cümle çalışan ses (Piper) her cümleyi ayrı okur.
- Kanal sahibi hazır bir anlatım kaydı verirse (`narration.recording`, ses
  türü `supplied`) kayıt **olduğu gibi** kullanılır: süzgeç, hız ya da perde
  değişikliği, cümle bazında seviye ayarı yapılmaz. Yalnızca paragraf
  aralarındaki sessizlikten bölünür; plandaki metin kayıtta söylenen metindir
  ve görüntü o kaydın zamanlarına yerleştirilir. Kalite kontrol, filmdeki
  sesi verilen dosyayla örnek örnek karşılaştırır.
- Gerçek bir kişinin sesi izinsiz klonlanmaz. Yalnızca
  `studio/config/voices.json` içinde `commercial: true` olan sesler kullanılır.
- Son söz filmin bitiminden en az 1,5 saniye önce biter.

## Görüntü

- Varsayılan ve zorunlu hedef fotogerçekçi sinematik belgeseldir. Çizgi film,
  vektör illüstrasyon, emoji, ikon animasyonu, yapay görünen basit 3B ana
  görsel olarak kullanılmaz.
- Görüntü türleri (`scene.medium`) ve öncelik sırası:
  1. `footage` — gerçek kayıt (ör. NASA SDO). Ekranda "GERÇEK GÖRÜNTÜ".
  2. `render3d` — gerçek uydu dokularıyla ışın izlemeli Dünya.
  3. `plate25d` — derinlik haritasıyla hareket ettirilen fotoğraf. **Video
     değildir ve öyle adlandırılmaz.** Ekranda "CANLANDIRMA".
  4. `visualisation` — görünmeyen şeylerin (alan çizgisi, parçacık, yörünge)
     bilimsel görselleştirmesi. Ekranda etiketlenir.
- Bir fotoğrafa yalnızca yakınlaşma/uzaklaşma verilerek sahne yapılmaz:
  katmanlar derinliğe göre ayrı hareket eder, gökyüzü, ışık, canlılar ayrıca
  canlandırılır.
- Yapay zekâ ile üretilmiş ya da varsayımsal bir görüntü gerçek belgesel
  görüntüsü gibi sunulmaz.
- Bu ortamda GPU yoktur; üretken video modelleri (Wan, LTX, Hunyuan, Veo)
  çalışmaz. Çalışıyormuş gibi yazılmaz. Yalnızca
  `studio/config/visual.json` içinde açık olan kaynaklar kullanılır.
- İnternetten rastgele görsel indirilmez. Her dosyanın kaynağı ve lisansı
  planın `assets` listesine yazılır. NASA logosu kullanılmaz, NASA onayı ima
  edilmez.
- Gerçek logo dosyası yoksa marka adı sade tipografiyle yazılır; logo
  uydurulmaz.

## Ses ve görüntü uyumu

- Her anlatım satırı hangi sahnenin üzerinde söylendiğini (`scene`) yazar;
  kalite kontrol bunu ölçer.
- Görüntü değişimleri önemli kelimelere bağlanır (`"@n05:kelime"`).
- Ses efektleri ekrandaki olayla aynı ana konur. Müzik film boyunca tek
  parçadır ve anlatıcı konuşurken geri çekilir.
- Altyazı gerçek konuşmadan ölçülür; sade beyaz, tek altın vurgu, Reels
  güvenli alanının içinde (üst 270, alt 672, yan 90 piksel).

## Yazım

- Kullanıcıya dönük her metin (panel, altyazı, açıklama, rapor) Türkçedir ve
  Türkçe karakterler doğru kullanılır. Kod yorumları ve commit mesajları
  İngilizcedir.
- Kanal sahibiyle Türkçe, kısa ve sade konuşulur.

## Bitirmeden önce

`npm run lint`, `npm run studio:test` ve panel için `cd panel && npm run build`
çalıştırılır. Çalıştırılmayan denetim "çalıştırıldı" diye raporlanmaz.

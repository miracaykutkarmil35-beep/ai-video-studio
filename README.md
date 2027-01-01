# AI Video Studio

Kodla üretilen, ajans kalitesinde hareketli grafik reklam filmleri için
[Remotion](https://www.remotion.dev) tabanlı, markadan bağımsız video üretim
altyapısı. Tipografi, ikonlar, ışık, parçacıklar, kamera, hareket bulanıklığı
ve müzik kodla üretilir; hiçbir ücretli API, abonelik veya görsel üretim
servisi kullanılmaz.

## Filmler

| Film                                                          | Kompozisyon        | Biçim                    |
| ------------------------------------------------------------- | ------------------ | ------------------------ |
| Geropital — _“Sağlığın adresi değişiyor.”_                    | `GeropitalReel`    | 1080×1920, 30 fps, 25 sn |
| Ya Şöyle Olsaydı? · Bölüm 01 — _200 yıl yaşayabilseydi?_      | `YaSoyleOlsaydi01` | 1080×1920, 60 fps, 35 sn |
| Ya Şöyle Olsaydı? · Bölüm 02 — _Dünya'nın halkaları olsaydı?_ | `StudioFilm`       | 1080×1920, 30 fps, 60 sn |
| Ya Şöyle Olsaydı? · Bölüm 02 — _Manyetik alan yok olsaydı?_   | `StudioFilm`       | 1080×1920, 30 fps, 60 sn |

> **Otonom stüdyo.** Bölüm 02, tek bir film planından 60 saniyelik film
> üreten, denetleyen ve incelemeye sunan yeni üretim hattının ilk filmidir:
> konu havuzu, zamanlanmış üretim, kalite kontrol ve mobil yönetim paneli
> dahil. Mimari, ücretsiz servis sınırları, kurulum ve **neyin test edildiği /
> neyin henüz çalışmadığı** için: [`docs/STUDIO.md`](docs/STUDIO.md).

**İlk film:** Geropital Evde Sağlık ve Bakım Merkezi — _“Sağlığın adresi
değişiyor.”_ Instagram Reels, 1080×1920, 30 fps, 25 sn, H.264 + AAC.

| Dosya                                                                  | Açıklama                                  |
| ---------------------------------------------------------------------- | ----------------------------------------- |
| [`renders/geropital-reel.mp4`](renders/geropital-reel.mp4)             | Nihai master (sesli)                      |
| [`renders/geropital-reel-cover.jpg`](renders/geropital-reel-cover.jpg) | Kapak karesi                              |
| [`renders/geropital-reel-qc.jpg`](renders/geropital-reel-qc.jpg)       | Güvenli alan işaretli kalite kontrol föyü |

**İkinci film:** “Ya Şöyle Olsaydı?” serisi, Bölüm 01 — _İnsanlar 200 yıl
yaşayabilseydi?_ Belgesel fragmanı tadında, varsayımsal bir senaryo.
Instagram Reels, 1080×1920, 60 fps, 35 sn, H.264 + AAC, Türkçe seslendirme ve
altyazı.

| Dosya                                                                                              | Açıklama                                  |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| [`renders/ya-soyle-olsaydi-01.mp4`](renders/ya-soyle-olsaydi-01.mp4)                               | Nihai master (seslendirme + müzik)        |
| [`renders/ya-soyle-olsaydi-01-seslendirmesiz.mp4`](renders/ya-soyle-olsaydi-01-seslendirmesiz.mp4) | Aynı görüntü, yalnızca müzik ve efektler  |
| [`renders/ya-soyle-olsaydi-01-kapak.png`](renders/ya-soyle-olsaydi-01-kapak.png)                   | Reels kapak görseli (ayrı kompozisyon)    |
| [`renders/ya-soyle-olsaydi-01-qc.jpg`](renders/ya-soyle-olsaydi-01-qc.jpg)                         | Güvenli alan işaretli kalite kontrol föyü |
| [`voiceover/ya-soyle-olsaydi-01.txt`](voiceover/ya-soyle-olsaydi-01.txt)                           | Seslendirme metni ve zamanları            |

**Üçüncü film:** “Ya Şöyle Olsaydı?” · Bölüm 02 — _Dünya'nın da Satürn gibi
halkaları olsaydı?_ Tek kesintisiz çekim, 60 sn, 1080×1920, 30 fps, H.264 +
AAC. Dört kare aralığı olarak render edilip yeniden kodlanmadan birleştirildi.
**İnceleme bekliyor** — onaylanana kadar günlük otomatik üretim kapalıdır.

| Dosya                                                                                                                          | Açıklama                                               |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| [`renders/ya-soyle-olsaydi-02.mp4`](renders/ya-soyle-olsaydi-02.mp4)                                                           | 60 sn'lik film (seslendirme + müzik)                   |
| [`studio/productions/ep-002-dunyanin-halkalari/kapak.jpg`](studio/productions/ep-002-dunyanin-halkalari/kapak.jpg)             | Reels kapak görseli                                    |
| [`studio/productions/ep-002-dunyanin-halkalari/kareler.jpg`](studio/productions/ep-002-dunyanin-halkalari/kareler.jpg)         | Filmden eşit aralıklı 24 kare                          |
| [`studio/productions/ep-002-dunyanin-halkalari/birlesimler.jpg`](studio/productions/ep-002-dunyanin-halkalari/birlesimler.jpg) | 15/30/45. saniye birleşimlerinin iki yanındaki kareler |
| [`studio/productions/ep-002-dunyanin-halkalari/`](studio/productions/ep-002-dunyanin-halkalari/)                               | Film planı, kaynaklar, süreklilik ve kalite raporları  |

**Dördüncü film:** “Ya Şöyle Olsaydı?” · Bölüm 02 — _Dünya'nın manyetik alanı
24 saatliğine yok olsaydı?_ Yeni kalite standardının (standart 2) test filmi:
gerçek NASA SDO Güneş görüntüsü, ışın izlemeli Dünya, derinlik haritalı iki
fotoğraf katmanı ve bilimsel görselleştirme tek zaman çizelgesinde. Önce
seslendirme kaydedildi, görüntü ölçülen sese yerleştirildi. **İnceleme
bekliyor.** (Not: iki film de kanal sahibinin verdiği “Bölüm 02” etiketini
taşıyor; numaralandırma kararı ona ait.)

| Dosya                                                                                                                    | Açıklama                                                   |
| ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| [`renders/ya-soyle-olsaydi-02-manyetik-kalkan.mp4`](renders/ya-soyle-olsaydi-02-manyetik-kalkan.mp4)                     | 60 sn'lik film (seslendirme + müzik)                       |
| [`studio/productions/ep-002-manyetik-kalkan/kapak.jpg`](studio/productions/ep-002-manyetik-kalkan/kapak.jpg)             | Reels kapak görseli                                        |
| [`studio/productions/ep-002-manyetik-kalkan/kareler.jpg`](studio/productions/ep-002-manyetik-kalkan/kareler.jpg)         | Filmden eşit aralıklı 24 kare                              |
| [`studio/productions/ep-002-manyetik-kalkan/birlesimler.jpg`](studio/productions/ep-002-manyetik-kalkan/birlesimler.jpg) | 15/30/45. saniye birleşimlerinin iki yanındaki kareler     |
| [`studio/productions/ep-002-manyetik-kalkan/TESLIM.md`](studio/productions/ep-002-manyetik-kalkan/TESLIM.md)             | Açıklama, etiketler, kaynaklar, metin, kalite raporu       |
| [`docs/ARASTIRMA.md`](docs/ARASTIRMA.md)                                                                                 | Seslendirme ve fotogerçekçi görüntü servisleri araştırması |

**Aynı filmin yeni seslendirmeli sürümü:** kanal sahibinin ElevenLabs'te
ürettiği anlatım kaydıyla (`ep-002-manyetik-kalkan-v2`). Görüntüler aynı;
sahne zamanları ve altyazılar yeni kayıttan ölçüldü. Kayıt olduğu gibi
kullanıldı (hız, perde ve tını değişmedi). İlk sürüm duruyor.

| Dosya                                                                                                              | Açıklama                                             |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| [`renders/ya-soyle-olsaydi-02-manyetik-kalkan-v2.mp4`](renders/ya-soyle-olsaydi-02-manyetik-kalkan-v2.mp4)         | 60 sn'lik film, yeni anlatıcı                        |
| [`studio/productions/ep-002-manyetik-kalkan-v2/TESLIM.md`](studio/productions/ep-002-manyetik-kalkan-v2/TESLIM.md) | Açıklama, etiketler, kaynaklar, metin, kalite raporu |

Kalıcı üretim kuralları: [`CLAUDE.md`](CLAUDE.md) ve
[`studio/config/standards.json`](studio/config/standards.json).

## Hızlı başlangıç

```bash
npm ci
npm run dev          # Remotion Studio: canlı ön izleme, props'u arayüzden düzenle
npm run render       # out/geropital-reel.mp4 (tam kalite)
npm run render:draft # yarı çözünürlük, bulanıklıksız hızlı taslak
npm run qc           # güvenli alan işaretli kontrol föyü → out/qc/
npm run soundtrack   # müziği yeniden sentezle → public/audio/
npm run lint         # eslint + tsc

# Ya Şöyle Olsaydı? · Bölüm 01
npm run render:what-if-200  # out/ya-soyle-olsaydi-01.mp4
npm run cover:what-if-200   # out/ya-soyle-olsaydi-01-kapak.png
npm run score:what-if-200   # müziği yeniden sentezle
```

Gereksinimler: Node 20+ (22 önerilir). FFmpeg ayrıca kurulmaz, Remotion kendi
FFmpeg'ini getirir; `npm run qc` föyü birleştirmek için sistemdeki `ffmpeg`'i
kullanır. İlk render'da Remotion kendi Chrome Headless Shell'ini indirir.

## Bulutta render (GitHub Actions, ücretsiz)

`.github/workflows/render.yml` videoyu GitHub'ın barındırdığı Linux
makinesinde üretir. Depo herkese açık olduğu için Actions dakikaları
ücretsizdir.

1. GitHub → **Actions** → **Render video** → **Run workflow**
   (GitHub mobil uygulamasından da çalışır).
2. `composition`: `GeropitalReel`. Başka marka için `props` alanına bir dosya
   yolu yazın, ör. `brands/example-brand.json`.
3. İş bitince MP4 iki yerde durur:
   - **Releases** sayfasında doğrudan indirme bağlantısı
     (iPhone'da Safari → dosyaya dokun → _İndir_ → Dosyalar → _Videoyu Kaydet_),
   - çalıştırmanın **Artifacts** bölümünde zip olarak (30 gün).

> İş akışı dosyası varsayılan dalda (`main`) olduğunda Actions sekmesinde
> görünür.

## Yeni marka / yeni film

Film, zod şemasıyla doğrulanan props'larla tamamen parametriktir
(`src/films/home-health-reel/schema.ts`): marka adı, slogan, adres, renk
paleti, kanca cümlesi, hizmet listesi (1–6 adet, her birine ikon ve vurgu
rengi), kapanış cümlesi, müzik ve hareket bulanıklığı ayarları.

```bash
# Aynı filmi başka bir marka için üret
npx remotion render GeropitalReel out/markaniz.mp4 --props=brands/example-brand.json
```

Kalıcı bir varyant için `src/Root.tsx` içine aynı bileşeni farklı
`defaultProps` ile yeni bir `<Composition>` olarak ekleyin. Tamamen yeni bir
film için `src/films/<film-adi>/` klasörü açıp `src/engine` parçalarını
kullanın.

```
src/
  engine/                     Markadan bağımsız, yeniden kullanılabilir çekirdek
    easing.ts                 Premium easing eğrileri (expo, quint, cine …)
    format.ts                 Reels ölçüleri ve güvenli alan
    fonts.tsx                 Yerel font yükleme (FontGate)
    color.ts                  Renk yardımcıları, yumuşak ışıma
    components/
      Reveal.tsx              MaskRise, BlurFade, CharCascade, TrackSlide, WeightBloom
      MotionBlur.tsx          Alt-kare örneklemeli gerçek hareket bulanıklığı
      Backdrop.tsx            Anahtar kareli animasyonlu gradyan ışık
      Dust.tsx                Prosedürel parçacıklar (seed'li, deterministik)
      Grain.tsx               Film greni + vinyet
      SafeAreaGuides.tsx      Kalite kontrol katmanı
      DepthParallax.tsx       Derinlik dilimli 2.5D paralaks + netlik kaydırma
      LightRays.tsx           Hacimsel ışık huzmeleri
      Captions.tsx            Kelime kelime vurgulanan altyazı
    transitions/              zoomThrough, softDissolve, tiltUp, irisOpen, pullBack
  films/home-health-reel/     “Evde sağlık” reklam filmi şablonu
    schema.ts                 Props şeması (zod)
    timeline.ts               Sahne süreleri, 120 BPM ızgarası
    pulse.ts / PulseLine.tsx  Nabız çizgisi → ev morfu (SVG path)
    scenes/                   Hook, PulseHome, Services, Comfort, Outro
    icons/                    Çizilerek beliren SVG ikonlar (stetoskop, serum, tüp, bant)
  films/what-if-200/          “Ya Şöyle Olsaydı? · Bölüm 01” belgesel fragmanı
    schema.ts, timeline.ts    Props şeması, saniye cinsinden kurgu
    scenes/                   Hook, Lifespan, Careers, Family, Questions, Finale
    Cover.tsx                 Reels kapağı (<Still>)
    *.generated.ts            Derinlik katmanları ve anlatım zamanları (betik çıktısı)
  Root.tsx                    Kompozisyon kayıtları ve varsayılan props
brands/                       Marka başına props dosyaları
scripts/
  generate-soundtrack.mjs     Özgün müzik/efekt sentezi (WAV)
  generate-what-if-200-score.mjs, lib/synth.mjs   İkinci filmin müziği
  build-depth-layers.py       Fotoğraf → derinlik dilimleri (WebP)
  generate-voiceover.py       Yerel Türkçe seslendirme + altyazı zamanları
  qc-frames.mjs               Kalite kontrol föyü
public/fonts, public/audio    Yerel varlıklar
.agents/skills, .claude/skills  Resmî Remotion Agent Skills
```

## Geropital filmi: yaratıcı kurgu

Tek fikir: **soğuk, klinik bir çizgi sıcak bir eve dönüşür.**

| Süre     | Sahne                                                                                                                                                            | Teknikler                                                            |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 0–4 sn   | “Sağlık sadece hastanede mi?” — kelimeler 120 BPM ritmiyle maskeden yükselir, kamera yavaşça yaklaşır, son kelimede yay vuruşu                                   | Kinetik tipografi, mask reveal, spring, kamera                       |
| 4–8 sn   | Nabız çizgisi ekrana girer, R tepesi çatıya dönüşür, ev sıcak ışıkla dolar: “Artık evinizde.”                                                                    | SVG path morph, kademeli overshoot, renk geçişi                      |
| 8–17 sn  | Kamera evin kapısından içeri uçar; dört hizmet tek bir tuval üzerinde, savrulan sanal kamerayla gezilir. Her hizmetin ikonu, rengi ve tipografi girişi farklıdır | Zoom-through geçiş, whip-pan, parallax, hareket bulanıklığı, stagger |
| 17–21 sn | “Kendi evinizde, kendi konforunuzda.” — pencere ışığı, yavaş ve sakin                                                                                            | Animasyonlu gradyan, blur-fade                                       |
| 21–25 sn | Geropital / Evinizdeki Hastane / geropital.com — ince çizgi bir kez “atar”                                                                                       | Tipografik kapanış                                                   |

Gerçek logo dosyası olmadığı için marka adı sade tipografiyle gösterilir;
logo uydurulmamıştır. Renk paleti bir varsayımdır ve props'tan değiştirilir.

## Ya Şöyle Olsaydı? · Bölüm 01: yaratıcı kurgu

Tek fikir: **bir sayı bir ömrün ölçeğini değiştirir.** Film bir tahmin değil,
bir düşünce deneyidir; ekranda baştan sona “VARSAYIMSAL SENARYO” etiketi
durur, sorunlar bölümünde etiket “OLASI SORULAR · KESİN DEĞİL” olur ve
grafikler bilerek ölçeksiz ve rakamsız çizilir.

| Süre     | Sahne                                                                                                                  | Hareket dili                                              |
| -------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 0–4 sn   | Yörüngeden Dünya. Bas vuruşuyla dev “200” iner, küçülüp cümledeki yerine oturur: “Ya insanlar 200 yıl yaşayabilseydi?” | Yörünge kayması, yay fiziği, sayıdan metne dönüşüm        |
| 4–9 sn   | Ömür bir çizgi. Kamera yıllar boyunca koşar, 80'de durur, geri çekilince 80'in 200'ün yarısı bile olmadığı görünür     | Sanal kamera (yatay koşu + geri çekilme), sayaç, parçacık |
| 9–15 sn  | Geleceğin şehri. Kamera yükselirken netlik terastan ufka kayar; bir ömür çubuğu beş kariyerle dolar                    | 2.5D paralaks, netlik kaydırma, çizilen SVG ikonlar       |
| 15–21 sn | Beş kuşak aynı odada. Fotoğraf netlikten çıkar, üstünde her kuşakta ikiye katlanan soy ağacı büyür                     | Yavaş geri çekilme, sıcak ışık, dallanan SVG ağaç         |
| 21–28 sn | Hava kararır, yeniden Dünya. Üç açık soru art arda düşer: nüfus ve konut, doğal kaynaklar, emeklilik                   | Yörüngede yavaş dönüş, üç farklı ölçeksiz grafik          |
| 28–35 sn | Uzun bir ömür görmüş bir yüz ve asıl soru; sonra siyah, izleyiciye soru ve seri imzası                                 | Dikey kayma, ağırlığı açılan tipografi, sade kapanış      |

Geçişlerin her biri farklıdır: yukarı eğilme, 200 noktasından açılan iris,
ışık sızıntılı yumuşak geçiş, geri çekilme, siyaha dalış.

**Görseller.** `assets/what-if-200/` içindeki beş fotoğraf proje sahibinin
sağladığı referans görsellerdir. `scripts/build-depth-layers.py` her birinden
derinlik haritası çıkarır (Depth Anything V2 Small, Apache-2.0), görüntüyü
yumuşak kenarlı derinlik dilimlerine ayırır, arkada kalan boşlukları doldurur
ve her dilimin önceden bulanıklaştırılmış bir kopyasını üretir. `DepthParallax`
bu dilimleri farklı hızlarda hareket ettirir ve netlik kaydırır; fotoğraflar
slayt gibi değil, içinde kamera gezen sahneler gibi durur.

**Seslendirme.** `scripts/generate-voiceover.py` metni açık kaynaklı
[Piper](https://github.com/OHF-Voice/piper1-gpl) ile yerelde seslendirir
(`tr_TR-fahrettin-medium`, CC0). Sentez rastgelelik içerdiği için her satır,
Whisper ile geri yazıya dökülüp metinle kelimesi kelimesine eşleşene kadar
yeniden denenir; altyazı zamanları da aynı çıktıdan üretilir
(`narration.generated.ts`). Ücretli servis kullanılmaz. Ses bir konuşma
sentezidir; insan anlatıcı tercih edilirse `voiceover/` altındaki metin ve
seslendirmesiz sürüm bunun için hazırdır.

**Müzik.** `scripts/generate-what-if-200-score.mjs` sahne sahne yazılmış
özgün bir film müziği sentezler (`scripts/lib/synth.mjs`); vuruşlar,
çanlar ve geçiş sesleri görüntüdeki olaylarla aynı saniyelere yazılmıştır.
Anlatıcı konuşurken müzik otomatik olarak kısılır.

```bash
# Python araçları (yalnızca görsel katmanlarını veya sesi yeniden üretmek için)
python -m venv .venv && .venv/bin/pip install -r scripts/requirements.txt
.venv/bin/python scripts/build-depth-layers.py what-if-200
.venv/bin/python scripts/generate-voiceover.py

# Seslendirmesiz ya da altyazısız sürüm
npx remotion render YaSoyleOlsaydi01 out/sessiz-anlatici.mp4 \
  --props='{"voiceover":{"enabled":false,"volume":0},"captions":false}'
```

## Kalite notları

- **Güvenli alan:** Tüm metinler Reels güvenli alanında kalır — üstten %14
  (270 px), alttan %35 (672 px), yanlardan 90 px. `--props='{"showSafeArea":true}'`
  ile katman açılır; `npm run qc` bunu otomatik yapar.
- **Hareket bulanıklığı:** `MotionBlur` her kareyi deklanşör aralığında 16
  alt-kareye böler ve ortalamasını alır (180° deklanşör). Deterministiktir,
  karanlık gradyanlarda bantlanma yapmaz. Render süresini örnek sayısı kadar
  artırır; taslakta kapatın (`render:draft`).
- **Türkçe:** Inter Variable yerel olarak gömülüdür (ğ, ü, ş, ı, ö, ç, İ tam);
  harf kademelendirmesi `Intl.Segmenter("tr")` ile yapılır.
- **Ses:** `scripts/generate-soundtrack.mjs` müziği ve efektleri sıfırdan
  sentezler (sinüs + seed'li gürültü + yankı). Örnek/sample içermez, özgündür,
  lisans gerektirmez. −15 LUFS, tepe −3,7 dBFS. Kapatmak için
  `--props='{"soundtrack":{"enabled":false,"volume":0}}'`.

## Sorun giderme

- **Tarayıcı indirilemiyor** (kısıtlı ağlar, ör. bulut oturumları
  `remotion.media` adresine erişemeyebilir): yerel bir Chrome Headless Shell
  gösterin: `BROWSER_EXECUTABLE=/yol/chrome-headless-shell npm run render`.
- **GPU'suz Linux:** `remotion.config.ts` ANGLE (yazılım GL) kullanacak şekilde
  ayarlıdır.

## Lisanslar

- **Remotion:** Bireyler ve en fazla 3 kişilik şirketler için ücretsizdir;
  daha büyük şirketler şirket lisansı almalıdır —
  [remotion.dev/license](https://www.remotion.dev/license).
- **Inter** yazı tipi: SIL Open Font License 1.1
  (`public/fonts/Inter-LICENSE.txt`).
- Müzik ve tüm grafikler bu depoda kodla üretilmiştir.
- **Ya Şöyle Olsaydı? · Bölüm 01:** fotoğraflar proje sahibinin sağladığı
  görsellerdir. Seslendirme sesi `tr_TR-fahrettin-medium` CC0'dır. Derinlik
  modeli Depth Anything V2 Small (Apache-2.0) ve Piper aracı (GPL-3.0)
  yalnızca üretim sırasında kullanılır; depoya ve videoya dahil değildir.

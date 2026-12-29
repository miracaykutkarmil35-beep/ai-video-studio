# AI Video Studio

Kodla üretilen, ajans kalitesinde hareketli grafik reklam filmleri için
[Remotion](https://www.remotion.dev) tabanlı, markadan bağımsız video üretim
altyapısı. Her şey — tipografi, ikonlar, ışık, parçacıklar, kamera, hareket
bulanıklığı ve müzik — kodla üretilir; hiçbir ücretli API, stok görsel veya
görsel üretim servisi kullanılmaz.

**İlk film:** Geropital Evde Sağlık ve Bakım Merkezi — _“Sağlığın adresi
değişiyor.”_ Instagram Reels, 1080×1920, 30 fps, 25 sn, H.264 + AAC.

| Dosya                                                                  | Açıklama                                  |
| ---------------------------------------------------------------------- | ----------------------------------------- |
| [`renders/geropital-reel.mp4`](renders/geropital-reel.mp4)             | Nihai master (sesli)                      |
| [`renders/geropital-reel-cover.jpg`](renders/geropital-reel-cover.jpg) | Kapak karesi                              |
| [`renders/geropital-reel-qc.jpg`](renders/geropital-reel-qc.jpg)       | Güvenli alan işaretli kalite kontrol föyü |

## Hızlı başlangıç

```bash
npm ci
npm run dev          # Remotion Studio: canlı ön izleme, props'u arayüzden düzenle
npm run render       # out/geropital-reel.mp4 (tam kalite)
npm run render:draft # yarı çözünürlük, bulanıklıksız hızlı taslak
npm run qc           # güvenli alan işaretli kontrol föyü → out/qc/
npm run soundtrack   # müziği yeniden sentezle → public/audio/
npm run lint         # eslint + tsc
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
    transitions/              zoomThrough, softDissolve (TransitionSeries sunumları)
  films/home-health-reel/     “Evde sağlık” reklam filmi şablonu
    schema.ts                 Props şeması (zod)
    timeline.ts               Sahne süreleri, 120 BPM ızgarası
    pulse.ts / PulseLine.tsx  Nabız çizgisi → ev morfu (SVG path)
    scenes/                   Hook, PulseHome, Services, Comfort, Outro
    icons/                    Çizilerek beliren SVG ikonlar (stetoskop, serum, tüp, bant)
  Root.tsx                    Kompozisyon kayıtları ve varsayılan props
brands/                       Marka başına props dosyaları
scripts/
  generate-soundtrack.mjs     Özgün müzik/efekt sentezi (WAV)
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

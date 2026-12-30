# Araştırma: seslendirme, fotogerçekçi görüntü, lisanslı kaynaklar

30 Aralık 2026 tarihli durum. Üretim hattının hedefi değişmedi: aylık maliyet
0 ₺, GitHub Actions'ın ücretsiz çalıştırıcısı (4 çekirdek, 16 GB, **GPU yok**),
ticari yayına uygun lisanslar.

**Doğrulama düzeyi.** Bu oturumun ağı birçok siteyi engelliyor (elevenlabs.io,
ai.google.dev, huggingface.co, nasa.gov alanları…). `[S]` işaretli bilgiler
sayfanın kendisinden değil arama sonucundaki alıntılardan gelir; `[?]` ise
doğrulanamadı demektir. Karar vermeden önce `[S]` ve `[?]` satırlarını ilgili
sayfadan kontrol edin. Hiçbir ses tarafımdan dinlenmedi: bir yapay zekâ
ses kalitesini duyarak değerlendiremez; doğallık kararı sizindir.

## 1. Türkçe seslendirme

| Seçenek | Türkçe | Ücretsiz kota | Ücretsiz katmanda ticari yayın | Gerekli | Hatta uygunluk |
| --- | --- | --- | --- | --- | --- |
| **Gemini API TTS** (`gemini-3.8-flash-tts`, `-lite-tts`, `3.1-flash-tts-preview`) `[S]` | Var; 30 ses (Charon, Algieba, Kore…); üslup doğal dille yönlendirilir, 60 sn tek parça üretilir | Ücretsiz; günlük sınır kaynaklara göre 10 ya da 100 istek, dakikada 3 `[S]` | Yasak bulunmadı, açık izin de bulunmadı `[?]`; ücretsiz katmandaki veriler Google ürünlerini geliştirmek için kullanılır | Ücretsiz API anahtarı | **0 ₺ için en iyi aday** (günde 4 istek yeter) |
| Google Cloud TTS (Chirp 3 HD) | Var | Ayda 1 milyon karakter (ihtiyacın 9 katı) | Evet `[?]` | Kart tanımlı faturalama hesabı | Kota sabit; kart gerektiği için onayınıza bağlı |
| ElevenLabs | En doğal olarak bilinir | Ayda 10.000 kredi ≈ 11 film `[S]` | **Hayır**: ticari kullanım yok, atıf zorunlu `[S]` | Anahtar | 0 ₺ ile olmaz; Creator 22 $/ay ihtiyacı karşılar |
| Azure Neural TTS | Ahmet, Emel, çok dilli sesler | Ayda 0,5 milyon karakter `[S]` | Tartışmalı: çıktı hakları "yalnızca ücretli katman" diye aktarılıyor `[S]` | Anahtar, kart `[?]` | Ücretsiz ticari kullanım için riskli |
| OpenAI `gpt-4o-mini-tts` | Var; aksan riski `[?]` | Yok | — | Ücretli anahtar | ≈ 1,8 $/ay |
| Piper (fahrettin, fettah) | Robotik; şimdiye kadarki ses | Yerel, sınırsız | CC0 | — | Yedek |
| Piper (dfki) | — | Yerel | **Hayır** (CC BY-NC-SA) | — | Kullanılmaz |
| FreyaTTS-small (Tem 2026) | Türkçe öncelikli, 183 M parametre, 48 kHz | Yerel, sınırsız | Apache-2.0 | Hugging Face erişimi | En iyi yerel aday; x86 hızı ölçülmedi |
| VoxCPM2 / Chatterbox Multilingual / Supertonic 3 | Türkçe var | Yerel | Apache / MIT / OpenRAIL-M `[?]` | Hugging Face erişimi | CPU hızı ölçülmedi |
| XTTS-v2, F5-TTS, MMS-TTS, Fish Speech | Var | Yerel | **Hayır** (ticari olmayan lisanslar) | — | Kullanılmaz |
| edge-tts (resmî olmayan) | İyi sesler | — | **Hayır**: Edge koşulları tarayıcı dışı kullanımı yasaklıyor `[S]` | — | Kullanılmaz |

**Sonuç.** Ücretsiz ve doğal ses için gerçekçi yol Gemini API'nin ücretsiz
katmanıdır; bir API anahtarı gerekir ve günlük sınırı AI Studio'da kendi
hesabınızdan görmelisiniz. Kota biterse hat ücretliye geçmez, durur. Anahtarsız
ve kotasız yedek olarak yerel açık modeller (önce FreyaTTS) Hugging Face erişimi
açılınca denenebilir. Kaliteyi belirgin yükseltecek en ucuz ücretli seçenekler:
ücretli Gemini TTS ≈ 3 $/ay, ElevenLabs Creator 22 $/ay.

Bu ortamda bugün gerçekten çalıştırılabilen sesler yalnızca Piper sesleridir
(GitHub'dan iniyor). sherpa-onnx sürümlerindeki Supertonic modeli denendi:
2. sürümdür, Türkçe içermiyor.

## 2. Fotogerçekçi görüntü üretimi

**GPU yok.** `nvidia-smi` bulunmuyor; tarayıcı WebGL'i yazılımla (SwiftShader)
çiziyor. GitHub'ın ücretsiz çalıştırıcılarında da GPU yok; GPU'lu
çalıştırıcılar açık depolarda bile ücretli (0,07 $/dk) `[S]`.

| Yöntem | Lisans | Donanım | Bu hatta |
| --- | --- | --- | --- |
| Wan 2.2 (açık Wan'ın son sürümü) | Apache-2.0 | 24–80 GB VRAM; 5 sn 720p ≈ 9 dk | **Çalışmaz** (GPU gerekir) |
| LTX-2.3 / 2.5 | Ağırlıklar 10 M $ ciro altına ücretsiz `[S]` | ≈ 16 GB VRAM | **Çalışmaz** |
| HunyuanVideo 1.5 | AB/BK/G. Kore'de lisanslı değil | 14 GB VRAM | **Çalışmaz**, lisansı da sorunlu |
| CogVideoX, Mochi | Apache / özel | 4–60 GB VRAM | **Çalışmaz** |
| FLUX.1 schnell, FLUX.2 klein 4B (görsel) | Apache-2.0 | CPU'da 512² ≈ 4,5 dk `[S]` | Çalışır ama yavaş; denenmedi |
| FLUX dev / Kontext, FLUX.2 dev | Ticari olmayan | — | Kullanılmaz |
| Barındırılan video üretimi (Veo, Runway, Kling, Luma, Pika) | — | — | API'de yinelenen ücretsiz kota yok `[S]` |
| Derinlik: Depth Anything V2-Small | Apache-2.0 (büyük modeller ticari olmayan) | CPU | **Çalışıyor** |
| Kare arası üretim: optik akış (OpenCV DIS), RIFE (MIT) | Açık | CPU | **Çalışıyor** (OpenCV) |
| Yazı silme: LaMa | Apache-2.0 | CPU | Çalışır |
| Gerçek zamanlı ışın izleme (bu deponun dünya sahnesi) | Kendi kodumuz + NASA dokuları | CPU | **Çalışıyor** |

En ucuz ücretli adımlar (film başına ≈ 50 sn görüntüden-video): kiralık
RTX 4090 üzerinde Wan 2.2 ≈ 35–60 $/ay (tahmin), LTX-2 Fast API ≈ 240 $/ay,
Veo 3.1 Lite ≈ 300–480 $/ay `[S]`.

**Sonuç.** Sıfır maliyetle ve GPU'suz, üretken video (metinden ya da
görselden video) mümkün değil. Mümkün olanlar: (1) **gerçek çekimler**
(NASA/NOAA kamu malı, ücretsiz stok), (2) gerçek uydu verisiyle ışın izlenen
3B sahneler, (3) fotoğraflardan derinlik haritasıyla 2,5B paralaks. Stüdyo bu
üçünü kullanır ve hangisinin kullanıldığını her filmde kayda geçirir; 2,5B
paralaks hiçbir yerde "gerçek video" olarak adlandırılmaz.

## 3. Lisanslı gerçek görüntü kaynakları

| Kaynak | Lisans | API | Bu ortamdan erişim |
| --- | --- | --- | --- |
| NASA SDO ham verisi (AWS açık veri kovası `gov-nasa-hdrl-data1`) | Kamu malı; "NASA/SDO" atfı | S3 listesi, anahtarsız | **Var**; 2. bölümdeki Güneş görüntüleri buradan |
| NOAA GOES (SUVI Güneş, ABI Dünya), AWS `noaa-goes16` | Kamu malı | S3, anahtarsız | Var |
| NASA SVS, Görüntü ve Video Kütüphanesi, Earth Observatory, ISS çekimleri | Telifsiz; NASA onayı ima edilemez, NASA amblemi kullanılamaz, tanınabilir kişiler için izin gerekebilir `[S]` | Var, anahtarsız | **Yok** (ağ izni gerekir) |
| Pixabay | Pixabay İçerik Lisansı: ticari kullanım serbest, kaynak gösterme zorunlu değil; içerik tek başına dağıtılamaz; kişi ve logolar için izin güvencesi yok `[S]` | Ücretsiz anahtar (depoda tutulmaz) | **Var** (Aralık 2026); 4. bölümün (maaş) görüntüleri buradan |
| Pexels / Mixkit / Coverr | Ticari kullanım serbest; kişi ve logolar temizlenmemiş `[S]` | Pexels: ücretsiz anahtar | Yok; Pexels ve Mixkit siteleri bu ortamdan gelen isteklere bot koruması gösteriyor (denendi), Coverr denenmedi |
| ESA | Yalnızca belirtilen içerikler CC BY-SA 3.0 IGO | — | Yok |

Kullanılabilecek NASA içerikleri bulundu ama dosya bağlantıları
doğrulanamadı (siteler engelli): SDO 4K Güneş filmleri (SVS 13057, 11168),
manyetosfer görselleştirmeleri (SVS 11003, 20192, 14892), ISS'ten kutup ışığı
(SVS 30179, 31375), "Istanbul at Night" (ISS032-E-17547), GNSS uydu filosu
(SVS 5627).

## 4. Bilimsel doğrulama: "manyetik alan 24 saatliğine yok olsaydı"

| İddia | Durum | Kaynak |
| --- | --- | --- |
| Manyetosfer Güneş'ten gelen maddenin çoğunu saptırır | Destekleniyor | NASA, "Earth's Magnetosphere: Protecting Our Planet from Harmful Space Energy" |
| Alan olmasa Güneş rüzgârı üst atmosferde (iyonosferde) karşılanırdı | Destekleniyor (Venüs ve Mars böyledir); ilk 24 saatin ayrıntısı çıkarım | ESA, "Terrestrial planet magnetospheres" |
| Güçlü bir fırtınada yörüngedeki radyasyon riski artardı | Destekleniyor | ABD Ulusal Akademileri, "Radiation and the International Space Station"; USGS Landsat, Güney Atlantik Anomalisi'nde arızalar |
| Uydu haberleşmesi ve konum belirleme aksayabilirdi | Koşullu söylenmeli; küresel kesinti ya da şebeke çöküşü **iddia edilmemeli** | NOAA SWPC; USGS (şebeke akımları alanın hızlı *değişiminden* doğar) |
| Atmosfer yeryüzünü korumayı sürdürürdü | Destekleniyor | NASA Goddard (kutup terslenmesi açıklaması); USGS SSS |
| Atmosfer bir günde yitmezdi | Destekleniyor; Mars saniyede ≈ 100 g yitiriyor, bu milyarlarca yıllık bir süreç. "Atmosferimizi manyetik alan tutuyor" denmemeli | NASA MAVEN; Gunell vd. 2018, A&A 614 L3 |
| Kutup ışıkları | Dikkat: düzenli kutup ovalleri ve parlak perdeler olmazdı; her enlemde görülebilecek soluk, dağınık bir ışıma savunulabilir (bilimsel görselleştirme olarak) | Mukhopadhyay vd. 2025, Science Advances; NASA (Mars kutup ışıkları) |
| Manyetik alanla yön bulan hayvanlar zorlanabilirdi | Destekleniyor; başka ipuçları da kullandıkları için "zorlanabilirdi" doğru ifade | Lohmann vd. 2022; Mouritsen 2018, Nature |
| Güneş rüzgârı ≠ Güneş patlaması ≠ taç küre kütle atımı | Patlamanın ışığı 8 dakikada gelir ve atmosferde durur; parçacıklar için "patlama" denmemeli | NASA SVS 11667 |

Sayılar: Güneş rüzgârı ≈ 400–800 km/sn; manyetopoz ≈ 10 Dünya yarıçapı;
ISS ≈ 400 km; Laschamps olayı ≈ 41.000 yıl önce, alan bugünkünün ≈ %5'i.
NASA'ya göre alanın tümüyle yok olduğuna dair bir bulgu yoktur: senaryo
varsayımsaldır.

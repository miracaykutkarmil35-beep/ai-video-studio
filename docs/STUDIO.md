# Otonom Sinematik Reels Stüdyosu

**YA ŞÖYLE OLSAYDI?** serisi için, tek bir film planından 60 saniyelik dikey
film üreten, denetleyen ve incelemeye sunan sistem. Bu belge mimariyi, alınan
kararların gerekçesini, ücretsiz servislerin sınırlarını, kurulum adımlarını
ve — en önemlisi — **neyin gerçekten çalışıp test edildiğini, neyin henüz
çalışmadığını** anlatır.

> Durum özeti: film üretim hattı, süreklilik motoru, kalite kontrol, konu
> havuzu, zamanlama kuralları ve yönetim paneli çalışır ve test edilmiştir.
> Günlük otomatik üretim **kapalıdır** ve ilk film sizin tarafınızdan
> onaylanmadan açılamaz. "Konudan film planı yazan yapay zekâ yönetmeni"
> **henüz yoktur**; bu yüzden sistem bugün yalnızca planı depoda hazır olan
> konuları kendi başına üretebilir. Ayrıntı: [Çalışmayanlar](#çalışmayanlar-ve-sizden-beklenenler).

## 1. Mimari

```
studio/topics/topics.json        200 konu, durumlarıyla
studio/config/*.json             otomasyon, marka, seslendirme ayarları
studio/productions/<id>/
  plan.json                      Master Film Plan (tek doğruluk kaynağı)
  narration.json                 ölçülmüş seslendirme zamanları
  continuity.json                süreklilik raporu
  qc.json                        kalite kontrol raporu
  record.json                    durum, geçmiş, ölçümler
studio/state/                    saat defteri, duraklatma, kota ölçümü

src/studio/plan/                 şema, zamanlama, süreklilik motoru
src/studio/world/                3B sahne: kamera, parçalar, gölgelendirici
src/studio/film/                 tek kompozisyon: StudioFilm
scripts/studio/                  üretim hattı (produce, narrate, score, mix, qc, run-slot)
panel/                           Next.js yönetim paneli
.github/workflows/studio.yml     zamanlanmış üretim
```

### Master Film Plan

Bir filmin her şeyi tek bir JSON belgesindedir (`src/studio/plan/schema.ts`):
konu, araştırma notları, kaynaklar, gerçekler ve varsayımsal çıkarımlar,
senaryo, anlatım satırları, görsel kimlik, sahneler, kamera, ışık ve renk
parçaları, yazı katmanları, müzik zaman çizelgesi, ses efektleri, süreklilik
kuralları, varlıklar ve lisansları, paylaşım metni. Seslendirme, müzik,
görüntü, altyazı ve denetim bu tek belgeyi okur; dört bölüm için ayrı senaryo
yoktur ve şema buna izin vermez.

### Global Timeline

Film, `(plan, kare numarası)` çiftinin saf bir fonksiyonudur. Sahne başına
saat, `<Sequence>` ya da yeniden başlayan animasyon yoktur: kamera, ışık,
renk, müzik ve altyazı aynı küresel zamandan okunur. Kamera, anahtar kareler
arasında tekdüze kübik (Fritsch–Carlson) eğrilerle ilerler; test filmi
baştan sona **tek kesintisiz çekimdir**. 0–15 / 15–30 / 30–45 / 45–60
saniye "parçaları" yalnızca aynı kompozisyonun kare aralıklarıdır
(0–449, 450–899, 900–1349, 1350–1799).

Parçalama burada bir zorunluluk değil, hız kazancıdır: görüntüyü tarayıcı
başına tek bir GPU süreci çizdiği için dört parça dört ayrı tarayıcıda aynı
anda render edilir ve dört çekirdek kullanılır. Parçalar yeniden kodlanmadan
birleştirilir; ses, birleşmiş görüntünün altına tek parça olarak yerleştirilir.

### Süreklilik motoru

`src/studio/plan/continuity.ts`, render'dan önce planı kare kare yürür:

- her sahnenin başlangıç ve bitiş durumunu kaydeder (kamera konumu, yükseklik,
  görüş açısı, dönüş ve ilerleme hızı, Güneş yüksekliği, pozlama, renk
  sıcaklığı, halka görünürlüğü, o anki anlatım satırı ve müzik bölümü);
- tek karede izin verilenden büyük kamera dönüşü, görüş açısı ya da pozlama
  sıçramasını hata sayar;
- 15, 30 ve 45. saniyelerin 0,4 sn yakınında sahne değişimi, kamera kesmesi,
  müzik bölümü başlangıcı ya da kararma olmasını **yasaklar** — yani
  parçalama filmin biçimini belirleyemez;
- her parça sınırının üzerinden bir hareketin ve en az bir ses köprüsünün
  geçtiğini denetler;
- her gerçeğin bir kaynağı, her varlığın bir lisansı, her anlatım satırının
  bir dayanağı olduğunu doğrular.

Bu denetim test filminde gerçek hatalar yakaladı (dalış sırasında karede
12,6°'lik kamera dönüşü; iki sahne değişiminin parça sınırına 0,2 ve 0,4 sn
uzaklıkta olması) ve plan buna göre düzeltildi.

### Görsel üretim (Fotogerçekçi Sinema Motoru, standart 2)

Bu ortamda **GPU yoktur**; metinden ya da görselden video üreten modeller
(Wan, LTX-Video, HunyuanVideo, Veo) çalışmaz ve çalışıyormuş gibi
gösterilmez. Karşılaştırma ve maliyetler: [ARASTIRMA.md](ARASTIRMA.md).
Motor, sıfır maliyetle gerçekten çalışan dört görüntü türünü tek zaman
çizelgesinde birleştirir (`scene.medium`):

| Tür | Ne | Ekrandaki etiket |
| --- | --- | --- |
| `footage` | Gerçek kayıt. `scripts/studio/assets/build-sdo-clip.py`, NASA SDO uydusunun gerçek pozlamalarını açık veri deposundan indirir, renklendirir ve optik akışla ara kare üreterek hızlandırılmış çekime çevirir. | GERÇEK GÖRÜNTÜ |
| `footage` (stok) | Gerçek kamera çekimi stok video (Pixabay). `scripts/studio/assets/build-clip.py` kaynağı indirir, 9:16 pencereyi keser, kısaltır; hız değiştirilmez. Klibin sayfası, yükleyeni ve lisansı `studio/assets/clips/<ad>.json` dosyasındadır. Kesilmiş klipler depoya eklenmez (lisans içeriğin tek başına dağıtılmasına izin vermez); ayar dosyasından yeniden üretilir. Yalnızca "film" türünde ve yapay zekâ üretimi olmayan klipler seçilir. | GERÇEK GÖRÜNTÜ · stok görüntü · temsilî |
| `render3d` | WebGL2 ışın izleme: NASA Blue/Black Marble dokulu Dünya, atmosfer saçılması, bulut, yıldız, kutup ışığı kabuğu. | — |
| `plate25d` | Derinlik haritasıyla hareket ettirilen fotoğraf (`build-plate.py`: LaMa ile yazı silme, Depth Anything V2 Small ile derinlik). Gökyüzü, ışık titreşimi ve kuşlar ayrıca çizilir. Kolaj panelinden kesme (`crop`) ve Real-ESRGAN ile dört kat büyütme (`upscale`) aynı betiktedir. Kamera ileri gidecekse `depthMode: "march"` (derinlik haritasında ışın yürütme) ve `nearFrom` ile iki katman kullanılır: yakındaki nesnelerin arkası doldurulur, kamera hareketi görüntüyü germek yerine arkayı açar. Pus, ışık hüzmesi, odak, kumaş ve su hareketi katmanın kendi ayarlarıdır. İnsanlar ve araçlar hareket etmez. **Video değildir.** | CANLANDIRMA Pixabay fotoğrafından yapılan katmanlar (`maas-*`) ve kaynakları depoya eklenmez (lisans içeriğin tek başına dağıtılmasına izin vermez); `pixabay-photo.py` kaynağı geri indirir, `build-plate.py` katmanı yeniden üretir. Pixabay'in API'si en çok 1280 piksellik kopya verir; yakın plan gerekiyorsa kamerayla yaklaşmak yerine yüz çevresi ayrı bir katman olarak kesilir (uzak kaydırma derinlik katmanlarını yırtar). |
| `visualisation` | Görünmeyenin görselleştirmesi: alan çizgileri, Güneş rüzgârı parçacıkları, uydu yörüngeleri. | BİLİMSEL GÖRSELLEŞTİRME |

Hangi kaynakların açık olduğu ve render kalitesi `studio/config/visual.json`
dosyasındadır (panel: Diğer → Görsel motoru). Kapalı bir kaynakla yapılmış
sahne kalite kontrolden geçmez.

**Sınır:** hazır setler gezegen ve uzay ölçeğindeki konuları çekebilir.
Havuzdaki 200 konunun 50'si bu setle çekilebilir olarak işaretlidir
(`kit: "world"`). İnsan, hayvan ya da şehir içi hareketli sahneler için gerçek
video (lisanslı stok ya da üretken model) gerekir; ikisi de şu an bağlı
değildir.

### Ses (Seslendirme Motoru, standart 2)

- **Ses kataloğu:** `studio/config/voices.json`. Seçili ses, hız ve üslup
  `studio/config/voice.json` içindedir (panel: Diğer → Seslendirme).
  `scripts/studio/voice-samples.py` aynı 20 saniyelik metni her sesle okur;
  örnekler `public/studio/voices/` altındadır ve panelde dinlenir. Örneği
  üretilemeyen ses, nedeni yazılarak listelenir; sahte örnek yoktur.
- **Sağlayıcılar:** Piper (yerel, CC0, anahtarsız) ve Gemini API
  (`GEMINI_API_KEY` gerekir; ücretsiz katman; **bu ortamda anahtar olmadığı
  için henüz denenmedi**).
- **Hazır kayıt (`supplied`):** kanal sahibinin verdiği anlatım dosyası
  (ör. ElevenLabs'te üretilmiş MP3) `studio/productions/<id>/anlatim.mp3`
  olarak konur ve planın `narration.recording` alanına yazılır. Kayıt
  süzülmez, hızı değişmez, cümle cümle seviyelenmez; paragraflar kayıttaki
  halleriyle, aralarındaki nefes ve duraklarla birlikte tek parça yerleşir.
  Altyazının kelime zamanları kayıt dinlenerek ölçülür. Kalite kontrol,
  filmdeki anlatımı dosyayla örnek örnek karşılaştırır (`voice.untouched`).
  Bu sesi stüdyo kendisi üretemez; otomatik üretimin anlatıcısı olamaz.
- **Önce ses:** `narrate.py` metni kaydeder. Tek parça okuyabilen ses filmi
  tek seferde okur ve kendi duraklarından satırlara bölünür; cümle cümle
  çalışan ses her satırı ayrı okur. Her çekim Whisper ile geri okunur;
  yazılanla eşleşmeyen çekim kullanılmaz.
- **Hızlandırma yok:** ses kayıttan sonra hızlandırılmaz. Metin filme
  sığmıyorsa üretim durur ve metin kısaltılır.
- **Görüntü sese uyar:** `conform.ts`, yazım planındaki (`plan.src.json`)
  ipuçlarını ölçülen zamanlarla değiştirip `plan.json` üretir. Ses değişirse
  görüntü yeniden yerleşir.
- **Müzik ve efektler:** plandaki akor ve ipucu listesinden kodla
  sentezlenir; kayıt ya da örnek kullanılmaz.
- **Miks:** müzik anlatıcının altında yan zincir sıkıştırmayla çekilir,
  toplam −14 LUFS'a getirilir, −1,5 dB'de sınırlanır; film için tek seferde.

### Kalite kontrol

`scripts/studio/qc.ts` teslim edilen MP4'ü denetler: biçim, kare sayısı,
süre, karanlık ve donmuş kareler, beklenmeyen sıçramalar, 15/30/45. saniyede
kareler arası farkın çevresiyle karşılaştırması, birleşim karelerinin
parçasız render'la eşdeğerliği (PSNR), ses yüksekliği, tepe, sessizlik,
sınırlarda ses sürekliliği, seslendirme–altyazı eşzamanı, plan sürekliliği,
kaynak ve lisans kayıtları. Standart 2 ile eklenenler: sesin
hızlandırılmadığı (aynı sesin örnek metindeki hızıyla karşılaştırma), metin
uzunluğu ve bitiş anı, her anlatım satırının kendi sahnesinin üzerinde
söylendiği, görüntü dosyalarının lisans kaydı, görüntü türü etiketleri, açık
görsel kaynakları ve standardın bütünü. Başarısız film incelemeye sunulmaz.

Rapor ayrıca yayın öncesi **on iki ölçütü** listeler (ses doğallığı, Türkçe
telaffuz, akıcılık, görsel gerçekçilik, fiziksel hareket, karakter
devamlılığı, kamera, geçişler, ses–görüntü uyumu, hikâye, bilimsel doğruluk,
lisans). Makinenin ölçtüğü kısım yazılır; ölçemediğine **puan verilmez**,
"sizde" olarak bırakılır. Onay, panelde "izledim" ve "kaynakları kontrol
ettim" kutuları işaretlenerek bir insan tarafından verilir.

Kalıcı kurallar: [`CLAUDE.md`](../CLAUDE.md) (plan yazan için) ve
`studio/config/standards.json` (üretim hattının okuduğu). `run-slot.ts` ve
`produce.ts`, standarda uymayan planı çizmeden durdurur.

### Veri: depo = veritabanı

Supabase yerine kayıtlar depodaki JSON dosyalarıdır, filmler GitHub
Releases'a yüklenir. Gerekçe: bu ölçekte (günde 4 kayıt) ilişkisel
veritabanı gerekmez; her değişiklik geçmişiyle birlikte bir commit olur;
ücretsiz Supabase projesi bir hafta kullanılmayınca duraklatılır ve 1 GB
depolama ~20 filmde dolar. Panel, kayıtları GitHub API üzerinden okur ve
yazar.

## 2. Ücretsiz servisler: sınırlar ve koşullar

Aralık 2026 itibarıyla derlenmiştir; koşullar değişebilir.

| Servis                             | Ücretsiz sınır                                                                                                     | Ticari kullanım                    | Bu projede                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------- | ------------------------------------------------------------ |
| GitHub Actions                     | Açık depoda standart çalıştırıcılar ücretsiz, dakika sınırı yok. Özel depoda 2.000 dk/ay. İş başına 6 saat.        | Serbest                            | Zamanlama ve render. Depo özelse otomasyon kendini durdurur. |
| GitHub zamanlaması                 | Yalnızca varsayılan dalda çalışır; yoğun saatlerde gecikebilir ya da atlanabilir; 60 gün etkinlik olmazsa kapanır. | —                                  | Saat başına iki tetik, 3 saat telafi penceresi.              |
| GitHub Releases                    | Dosya başına 2 GB; toplam sınır belirtilmemiş.                                                                     | Serbest                            | Film dosyaları.                                              |
| GitHub deposu                      | Önerilen üst sınır 1 GB, dosya başına 100 MB.                                                                      | Serbest                            | Yalnızca kayıtlar ve kod.                                    |
| Vercel Hobby                       | Yalnızca **kişisel, ticari olmayan** kullanım.                                                                     | **Hayır** — Pro gerekir (ücretli). | Panel. Aşağıdaki uyarıya bakın.                              |
| Remotion                           | Kişiler ve en çok 3 çalışanlı şirketler için ücretsiz; otomasyon dahil.                                            | Koşullu                            | Render motoru.                                               |
| Piper `fahrettin` sesi             | CC0                                                                                                                | Serbest                            | Anlatıcı.                                                    |
| NASA Blue Marble                   | Kamu malı (NASA görsel kullanım kuralları)                                                                         | Serbest                            | Dünya dokuları.                                              |
| Inter                              | SIL OFL 1.1                                                                                                        | Serbest                            | Yazı tipi.                                                   |
| GitHub Models                      | Dakikada 10–15, günde 50–150 istek; ~8.000 giriş / 4.000 çıkış belirteci.                                          | Deneme amaçlı                      | **Kullanılmıyor** (aday: yönetmen).                          |
| Gemini API ücretsiz katman         | Kotalar sık değişiyor; veriler eğitimde kullanılabiliyor.                                                          | Kısıtlı                            | Kullanılmıyor.                                               |
| Supabase ücretsiz                  | 500 MB veritabanı, 1 GB depolama; 1 hafta etkinlik yoksa duraklar.                                                 | Serbest                            | Kullanılmıyor (bkz. yukarı).                                 |
| Coqui XTTS-v2, F5-TTS, `dfki` sesi | —                                                                                                                  | **Hayır** (ticari olmayan lisans)  | Bilerek kullanılmadı.                                        |

**Vercel uyarısı.** Bu hesap gelir amacı taşıyorsa (sponsorlu içerik, ürün
tanıtımı, para kazanan bir Instagram hesabı) paneli Vercel Hobby'de
barındırmak Vercel'in koşullarına aykırıdır. Seçenekler: Vercel Pro (ücretli,
sizin onayınızla), ya da paneli kendi bilgisayarınızda çalıştırmak
(`npm run panel`, ücretsiz, depoyu doğrudan okur).

**Claude aboneliği** bu sistemde hiçbir yerde API olarak kullanılmaz ve
kullanılabileceği varsayılmamıştır.

**Ücretli servis yoktur.** `automation.json` içindeki `paidServices` kapalıdır;
bir ücretsiz sınır dolduğunda üretim durur, neden panelde gösterilir, ücretli
bir seçeneğe kendiliğinden geçilmez.

## 3. Otomasyon

`.github/workflows/studio.yml` günde sekiz kez (her saat için iki kez)
çalışır ve `scripts/studio/run-slot.ts`'e "şimdi bir film gerekiyor mu?" diye
sorar. Sırayla:

1. Otomasyon kapalıysa → hiçbir şey yapmaz (varsayılan durum budur).
2. Onaylanmış film yoksa → hiçbir şey yapmaz.
3. Üretim duraklatılmışsa → hiçbir şey yapmaz.
4. Vakti gelmiş, henüz üretilmemiş bir saat yoksa → hiçbir şey yapmaz.
5. Konu seçer: kullanılmamış, mevcut setle çekilebilir, en yüksek öncelikli,
   mümkünse bir önceki filmden farklı kategoride.
6. Konunun film planı yoksa → **duraklar** ve nedenini yazar.
7. Kotaları ölçer; engel varsa → duraklar.
8. Konuyu ve saati "üretimde" olarak işaretler, filmi üretir, denetler,
   Releases'a yükler, kayıtları commit eder. Film "inceleme bekliyor" olur.

Aynı anda tek üretim çalışır (`concurrency`), bir saat için en çok iki deneme
yapılır, 3 saatten fazla geciken saat atlanır. Bu kurallar
`npm run studio:test` ile sınanır (14 test).

## 4. Yönetim paneli

![Panel önizlemesi](panel-onizleme.jpg)

`panel/` — Next.js 15, mobil öncelikli, karanlık/aydınlık tema. Bölümler:
Özet, Konu havuzu, Üretim takvimi, Video kütüphanesi, Video detayı
(oynatıcı, MP4 ve kapak indirme, paylaşım metni ve etiketler, senaryo,
seslendirme metni, kaynaklar, kalite kontrol, üretim geçmişi, yeniden üret,
onayla, paylaşıldı olarak işaretle), Senaryo editörü, Görsel kütüphanesi,
Marka kimliği, Seslendirme ayarları, Otomasyon ayarları, Kota ve maliyet,
Kalite kontrol raporları.

**Güvenlik.** Her sayfa, işlem ve medya isteği oturum ister (ara katman +
her sunucu işleminde ikinci denetim). Parola ve imza anahtarı yalnızca sunucu
ortam değişkenlerindedir; tarayıcıya yalnızca imzalı, `HttpOnly` bir çerez
gider. Ortam değişkenleri tanımlı değilse panel açılmaz (kapalı varsayılan).
GitHub belirteci yalnızca sunucuda kullanılır, istemci paketine girmez. Beş
yanlış denemeden sonra 10 dakika bekletir. Arama motorlarına ve çerçeveye
kapalıdır. Instagram'a paylaşım kodu yoktur.

### Kurulum

Yerel (ücretsiz, hemen çalışır):

```bash
cd panel && npm install
cp .env.example .env.local      # PANEL_PASSWORD ve PANEL_SECRET doldurun
npm run dev                     # http://localhost:3100
```

Vercel:

1. Vercel'de depoyu içe aktarın; **Root Directory** olarak `panel` seçin.
2. GitHub'da yalnızca bu depo için ince ayarlı bir kişisel erişim belirteci
   oluşturun: _Contents: read and write_, _Actions: read and write_.
3. Vercel ortam değişkenleri: `PANEL_PASSWORD`, `PANEL_SECRET`
   (`openssl rand -hex 32`), `GITHUB_REPO` (`sahip/depo`), `GITHUB_BRANCH`
   (`main`), `GITHUB_TOKEN`.
4. Zamanlanmış üretim için bu dalın `main`'e birleştirilmesi gerekir:
   GitHub zamanlamaları yalnızca varsayılan dalda çalışır.

## 5. Komutlar

```bash
npm run studio:produce -- <id> [--keep-narration] [--rerender 3]   # film üret
npm run studio:voices                               # ses örneklerini üret (panelde dinlenir)
npm run studio:narrate -- <id> [--voice <ses>]      # yalnızca seslendirme
npm run studio:conform -- <id>                      # görüntüyü ölçülen sese yerleştir
python scripts/studio/assets/build-sdo-clip.py studio/assets/clips/<ad>.json   # gerçek Güneş çekimi
python scripts/studio/assets/build-clip.py studio/assets/clips/<ad>.json       # stok videodan dikey klip (tek ya da bölünmüş ekran)
PIXABAY_KEY=... python scripts/studio/assets/pixabay-photo.py studio/assets/plates/<ad>.json  # katmanın Pixabay kaynağını geri indir
python scripts/studio/assets/build-plate.py studio/assets/plates/<ad>.json     # fotoğraftan derinlikli katman
npx tsx scripts/studio/subtitles.ts <id>                                       # ölçülen altyazılardan altyazi.srt
npm run studio:continuity -- <id>                   # plan sürekliliği
npm run studio:qc -- <id>                           # teslim dosyasını denetle
npm run studio:frames -- <id> --count 24 --safe     # kare tablosu
npm run studio:slot -- --dry-run                    # zamanlanmış akış ne yapardı?
npm run studio:test                                 # zamanlama kuralı testleri
npm run panel                                       # yönetim paneli
```

Seslendirme için bir kez: `python -m venv .venv && .venv/bin/pip install -r scripts/studio/requirements.txt`
(modeller ilk çalıştırmada `.cache/` altına iner, ~560 MB).

## 6. Test edilenler

| Ne                                | Nasıl                                                                                                                                                                     | Sonuç                                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 60 sn'lik film, dört kare aralığı | `produce.ts` ile gerçek üretim                                                                                                                                            | 1800 kare, 60,000 sn, yeniden kodlamasız birleşim                                                                                                                  |
| Parça sınırlarında süreklilik     | Teslim dosyasında kare farkı + parçasız render'la karşılaştırma                                                                                                           | 15/30/45. sn'de sıçrama yok (rapor: `qc.json`)                                                                                                                     |
| Plan sürekliliği                  | `continuity.ts`                                                                                                                                                           | Geçti; geliştirme sırasında gerçek hatalar yakaladı                                                                                                                |
| Seslendirme doğruluğu             | Whisper ile geri okuma                                                                                                                                                    | 15/15 satır                                                                                                                                                        |
| Ses                               | EBU R128 ölçümü                                                                                                                                                           | −14,0 LUFS, tepe −2,6 dBFS, sessiz boşluk yok                                                                                                                      |
| Zamanlama kuralları               | `npm run studio:test`                                                                                                                                                     | 14/14                                                                                                                                                              |
| Zamanlanmış akışın kararları      | `run-slot.ts`, gerçek dosyalarla                                                                                                                                          | Kapalıyken, onay yokken, plan yokken ve duraklatılmışken doğru davranıyor                                                                                          |
| Panel                             | Playwright, iPhone görünümü, üretim derlemesi                                                                                                                             | 38/38: giriş, yetkisiz erişim ve sahte çerez reddi, 13 sayfa, video oynatma/sarma/indirme, yol kaçırma reddi, gerçek yazma işlemi, otomasyonun onaysız açılamaması |
| Parça düzeyinde yeniden render    | Kalite kontrol 47,1. sn'de tek karelik bir parlaklık sıçraması yakaladı (Güneş halka düzlemini geçerken); neden düzeltildi, yalnızca 3. ve 4. parça yeniden render edildi | Yeni film 24/24                                                                                                                                                    |
| Panelin GitHub bağlantısı         | Bu depoya karşı okuma ve listeleme                                                                                                                                        | Çalışıyor                                                                                                                                                          |

## 7. Ölçümler

4 çekirdek, 15 GB bellek, GPU'suz bir bulut makinesinde, test filmi için
ölçüldü (GitHub'ın açık depolara verdiği çalıştırıcılar da 4 çekirdeklidir;
orada ayrıca ölçülmedi).

| Adım                                            | Süre            |
| ----------------------------------------------- | --------------- |
| Seslendirme (15 satır, geri okuma dahil)        | 3 dk 45 sn      |
| Müzik ve miks                                   | 15 sn           |
| Render: 1800 kare, 4 parça 4 tarayıcıda paralel | 8 dk 42 sn      |
| Birleştirme, kapak                              | 6 sn            |
| Kalite kontrol                                  | 1 dk 39 sn      |
| **Toplam**                                      | **14 dk 42 sn** |

Aynı film tek tarayıcıda, dörtte bir boyutta bile 17 dk 54 sn sürdü: görüntüyü
tarayıcı başına tek süreç çizdiği için parçaları ayrı tarayıcılarda aynı anda
render etmek süreyi yarıdan fazla kısaltıyor.

| Kalem                                       | Değer                                                 |
| ------------------------------------------- | ----------------------------------------------------- |
| Film dosyası                                | 58,2 MB (7,8 Mbit/sn tavanlı H.264, AAC 256 kbit/sn)  |
| Depoya eklenen kayıt ve inceleme görselleri | film başına ~1 MB                                     |
| Günde 4 film                                | ~1 saat işlem                                         |
| Ayda 120 film                               | ~29 saat işlem, ~7 GB film (Releases), depoda ~120 MB |
| Aylık maliyet                               | **0 ₺** (açık depo, ücretli servis yok)               |

Depo şu an 122 MB. Ayda ~120 MB büyümeyle GitHub'ın önerdiği 1 GB sınırına
yaklaşık 7 ayda ulaşılır; o noktadan önce inceleme görsellerinin de Releases'a
taşınması gerekir. Üretim hattı 950 MB'ta kendini durdurur.

## Çalışmayanlar ve sizden beklenenler

Açık söylemek gerekirse sistem bugün **tam otonom değildir**. Eksikler:

1. **Yapay zekâ yönetmeni yok.** Bir konuyu Master Film Plan'a çeviren adım
   (araştırma, kaynak bulma, senaryo, kamera ve sahne tasarımı) bu filmde
   elle yapıldı. Bunu otomatikleştirmek için bir dil modeli API'sine erişim
   gerekir; bu oturumda öyle bir erişim yoktu, bu yüzden denenmemiş bir modül
   yazıp "çalışıyor" demek yerine yeri boş bırakıldı. Otomasyon açıldığında
   planı olmayan ilk konuda duraklar ve bunu panelde söyler. Aday: GitHub
   Models (ücretsiz katman, depo içinden `models: read` izniyle). Karar ve
   anahtar sizden; modelin uydurma kaynak üretme riski nedeniyle her filmde
   kaynak onayı zorunlu kalmalıdır.
2. **Tek görsel set var.** 200 konunun 50'si çekilebilir. İnsan, teknoloji,
   tarih gibi konular için yeni setler (ör. veri/harita, soyut insan figürü,
   şehir) yazılmalıdır.
3. **Zamanlanmış iş akışı GitHub'da hiç çalışmadı.** Betikleri burada
   çalıştırıldı ve sınandı, ancak iş akışı dosyası yalnızca varsayılan dalda
   tetiklenir; bu dal birleştirilmeden GitHub üzerinde denenemez. İlk
   çalıştırmada kurulum adımlarında düzeltme gerekebilir.
4. **Releases'a yükleme denenmedi** (`publish.ts`); herkese açık bir sürüm
   oluşturduğu için onayınız olmadan çalıştırılmadı. Test filmi bunun yerine
   `renders/` altına eklendi.
5. **Panelin GitHub üzerinden yazması ve "Yeniden üret" düğmesi** gerçek bir
   belirteçle denenmedi (okuma denendi). Yerel kipte yazma işlemleri denendi.
6. **Vercel'e dağıtım yapılmadı.** Hesap ve ortam değişkenleri sizde; ayrıca
   ticari kullanımda Hobby planı uygun değildir (bkz. Bölüm 2).
7. **Anlatıcı sesi hâlâ zayıf halka.** Bu ortamda çalışan lisanslı iki yerel
   ses (Piper Fahrettin, Fettah) doğal bir belgesel anlatıcısı değildir.
   İstenen kalite için en uygun ücretsiz seçenek Gemini API sesleridir; kod
   hazır ama anahtar olmadığı için **hiç çalıştırılmadı**. En az beş doğal
   sesle karşılaştırma bu yüzden yapılamadı: panelde üç yerel örnek var.
8. **Üretken video yok.** GPU olmadığı için gerçek hareketli sahneler yalnızca
   gerçek arşiv görüntüsünden (şimdilik NASA SDO) gelir. İnsanlı sahneler
   derinlik haritalı fotoğraftır; video değildir.
9. **Bölüm bazında yeniden üretim** yerelde çalışır (`--rerender`); GitHub
   Actions üzerinde çalışma dosyaları saklanmadığı için tüm film yeniden
   çizilir. Bu yol GitHub'da denenmedi.
10. **NASA görüntü arşivi ve stok video** için ağ izni/anahtar yok; ISS ve
    uzay yürüyüşü gibi gerçek çekimler bu yüzden kullanılamadı.
11. **Otomatik kalite kontrol** biçimi, sürekliliği ve eşleşmeyi ölçer; filmin
    iyi olup olmadığına karar veremez ve bu konuda puan üretmez.

Sizden beklenen ilk adım: test filmini izleyip onaylamak ya da düzeltme
istemek. Onaydan önce günlük üretim açılmaz.

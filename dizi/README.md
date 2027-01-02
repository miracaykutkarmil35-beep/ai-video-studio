# Dizi stüdyosu: 3D animasyon dizileri

Bu klasör, "YA ŞÖYLE OLSAYDI?" belgesel stüdyosundan **ayrı** bir modüldür.
Kısa, seri hâlinde ilerleyen özgün 3D animasyon dramaları üretir: her hikâye
on bölüm, her bölüm 45-60 saniye, dikey (1080×1920) Reels.

Belgesel stüdyosunun kuralları (`CLAUDE.md`) burada da geçerlidir; tek fark
görsel hedeftir. Belgesel serisi fotogerçekçi belgesel görüntüsü ister; dizi
stüdyosu kanal sahibinin isteğiyle **stilize, yarı gerçekçi 3D animasyon**
üretir. Bu yüzden dizi dosyaları belgesel hattına karışmaz: kendi klasörü,
kendi planı, kendi kalite kontrolü vardır.

## Bir bakışta

| | |
| --- | --- |
| Veri (diziler, konu havuzu, ayarlar) | `dizi/` |
| 3D motor ve bölüm kompozisyonu | `src/dizi/` |
| Üretim hattı | `scripts/dizi/` |
| Karakter üretim araçları (Blender) | `scripts/dizi/blender/` |
| Hazır karakter modelleri | `public/dizi/characters/` |
| Biten bölümler | `renders/dizi/<dizi>/` |
| Panel sayfaları | `panel/app/(app)/dizi/` |
| Bulut işçisi | `.github/workflows/dizi.yml` |
| Lisans kayıtları | `dizi/LISANSLAR.md` |

## Bir bölüm nasıl üretilir

1. **Hikâye.** Konu havuzundan (`dizi/konular.json`) bir fikir seçilir. On
   bölümün tamamı ve hikâye kitabı (`dizi/diziler/<dizi>/dizi.json`) ilk bölüm
   üretilmeden yazılır: karakterler, mekânlar, zaman çizelgesi, önemli
   nesneler, sırlar, her sırrın ipucunun ve açıklamasının hangi bölümde
   olduğu, final ve süreklilik kuralları.
2. **Çekim planı.** Her bölümün `bolum-NN.src.json` dosyası: seslendirme
   satırları, 8-15 çekim, kamera açıları, oyuncu hareketleri, telefon ekranı,
   ses ipuçları, kapak ve paylaşım metni. Görüntü değişimleri kelimelere
   bağlanır (`"@n05:kelime"`).
3. **Seslendirme (manuel mod).** Panelde bölümün sayfasından metni
   kopyalarsınız, ElevenLabs'te dizinin sesiyle (şu an Liam) okutursunuz, MP3'ü aynı sayfadan
   yüklersiniz. Kayıt `dizi/diziler/<dizi>/ses/bolum-NN.mp3` olarak saklanır.
4. **Ölçüm.** `scripts/dizi/sesle.py` kaydı dinler: her satırın ve her
   kelimenin söylendiği anı ölçer, kaydın plandaki metni söylediğini konuşma
   tanımayla denetler. Sese dokunmaz.
5. **Yerleştirme.** `scripts/dizi/conform.ts` çekimleri, altyazıyı ve ses
   efektlerini bu ölçümlere yerleştirir. Görüntü sese uyar; ses hızlandırılmaz
   ya da yavaşlatılmaz.
6. **Çizim ve miks.** `scripts/dizi/uret.ts`: müzik ve efekt yatağı
   (`ses.ts`, tamamı sentez), 3D çizim (Remotion + three.js), miks (anlatıcı
   konuşurken müzik geri çekilir), kapak, kalite kontrol (`kontrol.ts`).
7. **İnceleme.** Bölüm panelde `İncelemenizi bekliyor` durumuna gelir. Onayı
   yalnızca siz verirsiniz. Paylaşımı siz yaparsınız; panel Instagram'a hiçbir
   şey göndermez.

Seslendirme kaydı yoksa bölüm **tamamlanmış sayılmaz**. İsterseniz yalnızca
animasyonu görmek için seslendirmesiz bir *taslak* üretilir
(`uret.ts … --taslak`); taslak `Seslendirme bekliyor` durumunda kalır ve
onaylanamaz. Anlatıcının yerine başka bir ses konmaz.

## 3D motor

- Gerçek zamanlı 3D sahne: three.js, Remotion'ın içinde kare kare çizilir.
  Fotoğraf kaydırma ya da yakınlaştırma yoktur; kamera üç boyutlu mekânın
  içinde hareket eder.
- Karakterler MakeHuman'ın CC0 varlıklarından Blender ile bir kez kurulur
  (`scripts/dizi/blender/build_character.py`) ve `.glb` olarak saklanır. Aynı
  model her bölümde kullanılır; yüz, vücut, saç ve kıyafet değişmez.
- İskelet, ters kinematik (el, bakış), parmak kıvrımları, 59 yüz ifade birimi,
  göz kırpma, nefes.
- Mekânlar ve nesneler kodla kurulur (`src/dizi/engine/sets`, `props.ts`).
- Işık: yumuşak gölge, ortam yansıması, bloom, ACES ton eşleme.
- Her şey zamanın saf fonksiyonudur: aynı plan her çizimde aynı kareyi verir.

## Şu an çalışanlar (bu ortamda denendi)

- Karakter üretim hattı: tanım dosyasından model. Dizinin altı karakterinin
  (Emre, Halil, Nermin, Sevgi, Cevdet, Tolga) modeli üretildi ve motorda
  çizilip poz verdiği denetlendi (`public/dizi/characters/`). Yalnızca Emre
  bir bölümde oynadı. Bilinen kusurlar: Tolga'nın gömleğinde göğüste, Nermin'in
  yakasında küçük bir ten/iç yüzey taşması var; bu karakterler ilk kez
  göründükleri bölümden önce düzeltilmelidir.
- Ofis mekânı (gece, şehir manzarası, koridor, sensörlü ışık, çekmece,
  telefon, anahtar).
- 1. bölümün 13 çekimlik planı ve bu plandan gerçek MP4 üretimi.
- Altyazı (kelime kelime, beyaz + tek altın vurgu, Reels güvenli alanında).
- Müzik ve ses efekti sentezi, miks, kapak görseli.
- Otomatik kalite kontrol: çekim sayısı ve süreleri, ilk üç saniye, bitiş,
  süreklilik (telefon numarası, saat, etiket), altyazı taşması, biçim
  (1080×1920, 30 kare/sn, H.264 + AAC), süre, siyah kare, donma, ses seviyesi.
- Seslendirme ölçümü (`sesle.py`): 1. bölümün ElevenLabs kaydıyla çalıştı; on
  satırın tamamını buldu. Anlatıcı satır içinde (iki noktadan sonra) satır
  arasından daha uzun durakladığında kesim bir duraklama kayıyordu; betik
  artık duyduğu kelimelere bakıp kesimi doğru duraklamaya taşıyor.
- Panel: bütün dizi sayfaları derleniyor ve yerel depoya bağlı bir panelde,
  telefon boyutunda bir tarayıcıyla denendi: giriş, on altı sayfa, MP3 yükleme
  (MP3 olmayan dosya reddediliyor), metin düzenleme (görüntünün bağlı olduğu
  kelime silinirse reddediliyor), konu ekleme, ayarlar (onaylı bölüm yokken
  otomasyon açılamıyor), taslakta onay düğmesinin görünmemesi.

## Görüntü kalitesinin bugünkü sınırları

Bu ortamda ekran kartı yok; film işlemciyle çizilir. Sonuç stilize, yarı
gerçekçi bir 3D animasyondur, sinema filmi kalitesinde değildir:

- Saçlar düz bir başlık gibi durabiliyor; saç çizgisi yer yer sert.
- Eller sade; parmaklar nesneleri kabaca kavrıyor.
- Ten ve kumaş gölgelendirmesi basit (ışın izleme yok).
- Son çekimdeki ayağa kalkma iki poz arasında geçiştir.

Seri üretime geçmeden önce 1. bölümün taslağını izleyip bu düzeyin yeterli
olup olmadığına kanal sahibi karar verir.

## Henüz yapılmayanlar

- **2-10. bölümlerin çekim planları.** Özetleri, ilk cümleleri ve bitişleri
  yazıldı; çekim planları 1. bölümün animasyonu onaylandıktan sonra yazılacak.
- **Diğer mekânlar.** Yalnızca ofis kuruldu. Ev, depo, çay bahçesi, patron
  odası ve sokak planlandı, kurulmadı (`dizi/kutuphane/mekanlar.json`).
- **Çok karakterli sahneler.** Motor birden fazla oyuncuyu çizebilir, ama iki
  kişilik bir sahne henüz üretilip denetlenmedi.
- **Yürüme.** Karakter oturur, uzanır, döner, ayağa kalkar; adım adım yürüme
  animasyonu yok.
- **Dudak senkronu.** Bölümler anlatıcı sesiyle ilerler; karakterler
  konuşmaz. Ağız hareketini sese bağlayan bir düzenek yok.
- **Otomatik senaryo yazarı.** Aşağıya bakın.

## Denenmemiş yollar

- **ElevenLabs otomatik modunun işçideki hâli.** `scripts/dizi/seslendir.ts`
  bu ortamda kanal sahibinin anahtarıyla denendi: örnek okumalar ve
  1. bölümün tamamı (Liam) üretildi. Denenmeyen kısım, bölümü doğrudan kayıt
  olarak yerleştiren yol: anahtarda “Kullanıcı: Okuma” izni olmadığı için
  kalan kredi okunamadı ve betik bu durumda bölüm üretmeyi reddediyor.
  1. bölümün kaydı örnek yolundan üretilip elle yerleştirildi. Ücretsiz planda
  kütüphane sesleri (ör. Atakan) API üzerinden kullanılamıyor; yalnızca
  ElevenLabs'in standart sesleri çalışıyor.
- `.github/workflows/dizi.yml` GitHub üzerinde hiç çalıştırılmadı. İçindeki
  adımların her biri geliştirme ortamında elle çalıştırıldı, ama iş akışının
  kendisi (kurulum, sürüme yükleme, kayıtların işlenmesi) denenmedi.
- Panelden MP3 yükleme ve işçiyi başlatma, GitHub'a bağlı bir panelde
  denenmedi (panel henüz Vercel'e kurulmadı).
- `scripts/dizi/yayinla.ts` (filmi GitHub sürümüne yükleme) denenmedi.

## Günlük otomasyon

`dizi/ayarlar.json → otomasyon.acik` **kapalıdır** ve panelde ancak en az bir
bölüm onaylandıktan sonra açılabilir. Kapalıyken zamanlanmış görev
(12.30 ve 20.30, Türkiye saati) birkaç saniyede biter ve hiçbir şey üretmez.

Açıkken görev, aktif dizinin **seslendirmesi yüklenmiş** ilk bölümünü üretir.
Kaydı olmayan bölüm zamanlanmış görevle üretilmez. Yani günde iki bölüm için
iki kaydın önceden yüklenmiş olması gerekir; istenirse on bölümün kaydı bir
kerede yüklenebilir.

Bir bölümün çizimi dört çekirdekli, ekran kartsız bir makinede yaklaşık
40 dakika sürer. Bu iş Vercel'de değil, GitHub Actions işçisinde yapılır.

## Senaryo yazımı sohbetten bağımsız nasıl çalışır

Bugün senaryoyu bir Claude Code oturumu yazar (bu dizi öyle yazıldı). Panelde
"Hikâyesini iste" düğmesi isteği `dizi/istekler.json` dosyasına kaydeder;
istek kendi kendine hikâyeye dönüşmez ve panel bunu açıkça söyler.

Tam otomatik yazım için üç seçenek var. Hiçbiri etkin değildir; seçim sizin:

| Seçenek | Maliyet | Ne gerekir |
| --- | --- | --- |
| **Claude Code zamanlanmış görev** | Ek ücret yok; mevcut Claude aboneliğinizin kullanım hakkından düşer. | Bu oturumdan kurulabilir. Görev belirlediğiniz saatte bir bulut oturumu açar, bekleyen istekleri yazar ve depoya işler. Abonelik kotası dolarsa o gün yazmaz. |
| **Anthropic API** | **Ücretli**, kullanım başına. Claude aboneliği API kullanımını kapsamaz; ayrı faturalanır. | `ANTHROPIC_API_KEY` (GitHub gizli değişkeni) ve sizin onayınız. Tutar onaydan önce güncel fiyat listesinden hesaplanır. |
| **Google Gemini API (ücretsiz katman)** | Ücretsiz katman günlük istek sınırıyla çalışır; sınır dolunca üretim durur. | `GEMINI_API_KEY`. Türkçe dram yazımında kalite denenmedi. |

Öneri: ilk seçenek. Ek ücret getirmez ve hikâyeyi yazan model, ilk diziyi
yazanla aynıdır.

## Aylık tahmini maliyet

| Kalem | Tutar |
| --- | --- |
| GitHub Actions (herkese açık depo) | Ücretsiz. Günde iki bölüm yaklaşık 90 dakika işçi süresidir. Depo gizliye alınırsa ücretsiz dakika sınırı (ayda 2.000) yetmez. |
| GitHub sürümleri (video barındırma) | Ücretsiz. |
| Vercel (panel) | Hobby planı ücretsizdir, ama Vercel bu planı yalnızca kişisel, ticari olmayan kullanım için verir. Gelir amaçlı bir hesap için Pro gerekir (ücretli); ayrıntı `docs/STUDIO.md`. |
| ElevenLabs | Mevcut iş akışınız; stüdyo bir ücret eklemez. Günde iki bölüm yaklaşık 1.300 karakter, ayda yaklaşık 40.000 karakterdir. Planınızın bunu karşılayıp karşılamadığını ElevenLabs hesabınızdan görürsünüz. |
| 3D varlıklar, müzik, ses efektleri | Ücretsiz (CC0 ve özgün). |
| Senaryo yazımı | Yukarıdaki seçime bağlı; önerilen seçenekte ek ücret yok. |

Stüdyonun kendisi **ek bir ücretli servis kullanmaz**.

## Panelin kurulumu (Vercel)

`docs/STUDIO.md` içindeki adımlar aynen geçerlidir: depoyu içe aktarın, kök
dizin olarak `panel` seçin ve şu ortam değişkenlerini tanımlayın:

- `PANEL_PASSWORD`, `PANEL_SECRET` (en az 16 karakter): panel şifresi.
- `GITHUB_REPO`, `GITHUB_TOKEN`, `GITHUB_BRANCH`: panelin depoyu okuyup
  yazabilmesi ve işçiyi başlatabilmesi için. Jetonun bu depoda `Contents` ve
  `Actions` için okuma-yazma yetkisi olmalıdır.

Otomatik seslendirme için ayrıca GitHub deposunda `ELEVENLABS_API_KEY` adlı
bir gizli değişken gerekir (Settings → Secrets and variables → Actions). Ses
kimliği gizli değildir; panelde Dizi → Ayarlar sayfasından girilir.

Otomatik mod açıkken işçi, kaydı olmayan bölümü ElevenLabs hesabınıza
okutur. Önce hesabın kalan kredisine bakar; metin sığmıyorsa üretim durur ve
bölüm `Başarısız` olarak işaretlenir. Ek kredi satın alınmaz. Sizin
yüklediğiniz bir kayıt varsa o kullanılır; üzerine yazılmaz.

Anahtarlar yalnızca Vercel ve GitHub'ın gizli değişkenlerinde durur; depoya
ya da tarayıcıya gönderilen koda yazılmaz.

## Komutlar (geliştirici için)

```bash
npx tsx scripts/dizi/conform.ts yanlis-numara 1    # planı zamanla
npx tsx scripts/dizi/uret.ts yanlis-numara 1       # seslendirmeli üretim
npx tsx scripts/dizi/uret.ts yanlis-numara 1 --taslak   # seslendirmesiz taslak
npx tsx scripts/dizi/kontrol.ts yanlis-numara 1    # kalite kontrol
npx tsx scripts/dizi/seslendir.ts --hesap          # ElevenLabs planı, kredisi, sesleri
scripts/dizi/blender/fetch_assets.sh               # yeni karakter için araçlar
```

Kanal sahibinin bunların hiçbirini çalıştırması gerekmez; panel ve işçi aynı
komutları kullanır.

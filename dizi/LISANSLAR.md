# Dizi stüdyosu: kullanılan varlıklar ve lisansları

Bu dosya, 3D animasyon dizilerinde ekrana ya da sese giren her şeyin nereden
geldiğini kaydeder. Yeni bir varlık eklendiğinde buraya yazılır.

## Filmlerde görünen ve duyulan varlıklar

| Varlık | Kaynak | Lisans | Not |
| --- | --- | --- | --- |
| Karakter gövdeleri, iskelet, yüz ifadeleri | MakeHuman Community (makehumancommunity.org) | CC0 1.0 (kamu malı) | Gövde ağı, hedefler (targets), iskelet ve 59 yüz ifade birimi. |
| Ten, saç, göz, kaş, kirpik, diş dokuları ve ağları | MakeHuman “system assets” paketi — `https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip` | CC0 1.0 | Paket adındaki gibi tamamı CC0. İndirme tarihi: 2 Ocak 2027. |
| Kıyafet ağları (gömlek, pantolon, takım, ayakkabı) | Aynı paket | CC0 1.0 | Paketteki bazı kıyafet dokularında MakeHuman amblemi vardır. Bu amblem filmlerde **kullanılmaz**: kıyafetlerin üst parçaları `scripts/dizi/blender/fabric.py` ile düz kumaş olarak yeniden boyanır. |
| Mekânlar (ofis, masa, koltuk, monitör, telefon, anahtar…) | Bu depo — `src/dizi/engine/sets`, `src/dizi/engine/props.ts` | Özgün | Geometri kodla kurulur; dokular (`textures.ts`) kodla boyanır. İndirilen model ya da görsel yoktur. |
| Telefon ekranı (mesajlaşma arayüzü) | Bu depo — `src/dizi/engine/phone.ts` | Özgün | Gerçek bir uygulamanın arayüzü, adı ya da simgesi kullanılmaz. |
| Müzik ve ses efektleri | Bu depo — `scripts/dizi/ses.ts`, `scripts/lib/synth.mjs` | Özgün | Tamamı kodla sentezlenir; kayıt ya da örnek (sample) kullanılmaz. |
| Yazı tipi: Inter | rsms.me/inter | SIL Open Font License 1.1 | `public/fonts/InterVariable.woff2` |
| Anlatıcı sesi | ElevenLabs standart sesi “Liam” (model: eleven_multilingual_v2), kanal sahibinin hesabından üretildi | Kanal sahibinin ElevenLabs planına bağlı | Hesap 2 Ocak 2027'de **ücretsiz plandaydı**: ElevenLabs ücretsiz planda ticari kullanıma izin vermez ve atıf ister. Gelir amaçlı paylaşım için ücretli plan gerekir. Kayıt olduğu gibi kullanılır. |

## Yalnızca üretim aracı olarak kullanılanlar (filmle birlikte dağıtılmaz)

| Araç | Lisans | Kullanım |
| --- | --- | --- |
| Blender (`bpy`) | GPL-3.0 | Karakter modelini bir kez kurup `.glb` olarak dışa aktarır. Üretilen model dosyası Blender'ın lisansına tabi değildir. |
| MPFB2 (MakeHuman Plugin For Blender) | Kod GPL-3.0; varlıkları CC0 | Karakteri CC0 varlıklardan birleştirir. Kodu bu depoya kopyalanmaz. |
| three.js | MIT | Filmi çizen 3B kitaplık. |
| Remotion | Remotion Lisansı | Kareleri videoya çevirir. Üç kişiye kadar olan ekipler ve bireyler için ücretsizdir; daha büyük şirketler lisans almalıdır. |
| sherpa-onnx + Whisper small | Apache-2.0 / MIT | Seslendirme kaydını dinleyip kelime zamanlarını ölçer. Sese dokunmaz. |

## Kullanılmayanlar

- İnternetten indirilmiş hazır karakter, mekân ya da nesne modeli yok.
- Başka yapımcıların karakteri, senaryosu ya da tasarımı yok.
- Stok müzik ya da stok ses efekti yok.
- Gerçek marka, logo ya da uygulama arayüzü yok.
- Yapay zekâ ile üretilmiş görüntü ya da video yok.

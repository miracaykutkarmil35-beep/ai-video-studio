# M&Y Ucuzluk Pazarı — reklam filmi

Mağazanın kendi fotoğraflarından kurulmuş 32,5 saniyelik dikey (1080×1920,
30 fps) tanıtım filmi. "Ya Şöyle Olsaydı?" belgesel serisinden bağımsızdır;
serinin üretim hattını, planlarını ve önceki filmleri kullanmaz, değiştirmez.

Kompozisyon: `MYUcuzlukPazari` (film) ve `MYUcuzlukKapak` (Reels kapağı),
kaynak kodu `src/films/my-ucuzluk-pazari/`.

## Neyle yapıldı

- **Görüntü.** Yalnızca mağazanın verdiği fotoğraflar (`kaynak/`). Her çekim
  bu fotoğraflardan birinin içinden kesilmiş bir kadrajdır; küçük kadrajlar
  Real-ESRGAN ile büyütülmüş, Depth Anything V2 ile derinlik haritası
  çıkarılmış ve 2,5 boyutlu katman olarak hareket ettirilmiştir
  (`studio/assets/plates/my-*.json` → `public/studio/plates/my-*`). Bunlar
  **fotoğraftan canlandırmadır, video değildir.** Mağazaya ürün, tabela, insan
  ya da kampanya eklenmemiş; yapay zekâyla yeni görüntü üretilmemiştir.
  İnternetten görsel alınmamıştır.
- **Tabela / logo.** `tabela.png`, cepheden çekilmiş fotoğraftaki gerçek
  tabelanın düzleştirilmiş hâlidir. Logo yeniden çizilmemiştir.
- **Mağaza sahibi.** Kendi fotoğrafından yalnızca kişi kesilmiş (rembg,
  `u2net_human_seg`), Lanczos ile iki kat büyütülmüş ve gerçek cephe
  fotoğrafının önüne ayrı bir katman olarak konmuştur. Yüz, vücut, kıyafet
  değiştirilmemiş; yüz modeli, konuşturma ya da dudak senkronu
  kullanılmamıştır. Yalnızca gün ışığına uyması için parlaklık %7 artırılmıştır.
- **Seslendirme.** Mağazanın verdiği ElevenLabs kaydı olduğu gibi kullanılır:
  hız, perde, süzgeç yok; tüm dosyaya tek sabit kazanç. Kayıt 30,4 saniye
  sürdüğü ve hızlandırılmadığı için film 30 değil 32,5 saniyedir. Kaydın
  lisansı mağazanın ElevenLabs planına bağlıdır.
- **Müzik ve efektler.** `muzik.mjs` her örneği osilatör ve gürültüden
  hesaplar; kayıt, döngü ya da hazır örnek içermez, lisans gerektirmez.
  120 BPM, Re majör.
- **Yazı tipi.** Inter (SIL Open Font License).

## Zaman çizelgesi

Kesmeler ve yazılar, kayıttaki cümlelerin ölçülen başlangıçlarına bağlıdır
(`src/films/my-ucuzluk-pazari/timeline.ts`; ses filmde 0,6 sn'de başlar).

| sn | Görüntü | Yazı |
| --- | --- | --- |
| 0,0 | Tabela boyunca kayma, girişe doğru yaklaşma | Aradığın ne varsa! |
| 3,0 | Vitrin rafları: tabaklar, cam ürünler, tencere kutuları, saklama kapları | Mutfağınız için! |
| 7,5 | Üç dikey panel: kovalar, sepetler, temizlik | Eviniz için! |
| 11,0 | Deniz simitleri, toplar | Çocuklar için! |
| 14,25 | Dört reyon, kelimeyle birlikte aydınlanan ızgara | Züccaciye · Hediyelik · Plastik · Temizlik |
| 17,5 | Dış reyonlar | Bol çeşit. Uygun fiyat. |
| 19,25 | Karşıdan bütün mağaza, yana kayma | Hepsi tek çatı altında |
| 21,0 | Ürün duvarı | — |
| 23,75 | Sokaktan mağazaya yürüyüş | — |
| 26,25 | Mağaza sahibi, tabela, slogan, iletişim | Sizi de bekliyoruz! · Alışverişin hesaplı adresi! |

## Depoda olmayan özel dosyalar

Bu depo herkese açıktır. Mağaza sahibinin fotoğrafı, adı, telefonu, verilen
seslendirme kaydı ve bunlarla üretilen film depoya eklenmez
(`.gitignore`). Filmi yeniden üretmek için şunlar yerine konur:

- `ads/my-ucuzluk-pazari/ozel/magaza-sahibi.png` — mağaza sahibinin fotoğrafı
- `ads/my-ucuzluk-pazari/ozel/props.json` —
  `{"owner": "ads/my-ucuzluk-pazari/ozel/sahip.png", "contact": {"name": "…", "phone": "…"}}`
- `ads/my-ucuzluk-pazari/seslendirme.mp3` — anlatım kaydı

Bu dosyalar olmadan kompozisyon mağaza sahibi ve iletişim satırı olmadan
çizilir.

## Yeniden üretim

```bash
# 1. Derinlik katmanları (her biri 1-4 dakika, CPU)
for f in studio/assets/plates/my-*.json; do python scripts/studio/assets/build-plate.py "$f"; done
# 2. Tabela, sokak çekimindeki fiyat rakamı ve mağaza sahibi kesimi
python ads/my-ucuzluk-pazari/hazirla.py
# 3. Müzik + miks + film + kapak
bash ads/my-ucuzluk-pazari/uret.sh
# Denetim kareleri (güvenli alan çizgileriyle)
npx tsx ads/my-ucuzluk-pazari/kareler.ts kareler.jpg 1.6,4.3,9.0,12,16.9,18.8,22,27,31.5 --safe
```

## Bilinen sınırlar

- Kaynak fotoğraflar 1600 piksel genişliğinde cephe çekimleridir; ürün yakın
  planları bu fotoğrafların büyütülmüş parçalarıdır ve gerçek bir yakın çekim
  kadar keskin değildir. İç mekân çekimi yoktur, uydurulmamıştır.
- Tabeladaki ürün çizimleri logo kartında kadraj dışında bırakılmıştır.
- Fotoğraflardaki fiyatların güncelliği bilinmiyor: fiyat kartları kadraj
  dışında bırakılmıştır. Yalnızca sokak çekiminde bir kart kadrajda kalır;
  üzerindeki fiyat rakamı bulanıklaştırılmıştır (`hazirla.py fiyat`), kart ve
  ürün adı olduğu gibidir.
- Vitrindeki Samsunspor bayrakları olduğu gibi durur, öne çıkarılmamıştır.
- Ekrandaki "Cam ürünler" yazısı, anlatımda "bardaklar" denirken görünür:
  fotoğraflarda bardak yok, cam kavanozlar var.

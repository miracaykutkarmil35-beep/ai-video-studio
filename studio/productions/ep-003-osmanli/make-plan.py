#!/usr/bin/env python3
"""Writes the authoring plan (plan.src.json) of the Ottoman film.

    python3 studio/productions/ep-003-osmanli/make-plan.py

Order of work: make-plan.py -> narrate.py -> make-plan.py -> conform.ts ->
produce.ts. The narration is the owner's recording; its text below is what
the recording says. Picture times are cues into the measured narration, and
the music's bars are laid on the same measurements."""
import json, os, re, sys
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','..'))
PID='ep-003-osmanli'
DIR=f'{ROOT}/studio/productions/{PID}'

# ---------------------------------------------------------------- narration
# Paragraph starts on the film clock. The recording runs 53.97 s; the pauses
# between its paragraphs are opened by 3.5 s in all, so that the last word
# ends near 58.3 s. Nothing inside a paragraph is moved.
AT=[0.8,6.69,13.5,20.9,29.85,35.13,43.32,55.05]
def L(id,p,pages,emphasis,claim,basis,scene,spoken=None):
    d=dict(id=id,at=AT[p],scene=scene,pages=pages,emphasis=emphasis,claim=claim,basis=basis)
    if spoken: d['spoken']=spoken
    return d
# The lines follow the narrator's own pauses (the recording is cut only
# there), which is why some are one long sentence over several pages.
lines=[
 L("n01",0,["Osmanlı","hiç yıkılmasaydı,"],["yıkılmasaydı,"],"question",[],"s1-kopru"),
 L("n02",0,["İstanbul bugün","nasıl bir şehir olurdu?"],["İstanbul"],"question",[],"s1-kopru"),
 L("n03",1,["1 Kasım 1922'de","saltanat kaldırıldı."],["1922'de"],"fact",["f-1922"],"s2-son",
   spoken="Bir Kasım bin dokuz yüz yirmi ikide saltanat kaldırıldı."),
 L("n04",1,["Altı asırlık imparatorluk","tarihe karıştı."],["tarihe"],"fact",["f-1922","f-600"],"s2-son"),
 L("n05",2,["Peki, reformlar","başarıya ulaşsaydı","ve Osmanlı","varlığını sürdürebilseydi?"],["reformlar","sürdürebilseydi?"],"question",["f-reform"],"s3-gecis"),
 L("n06",2,["Hayal edelim."],["Hayal"],"hypothetical",["i-city"],"s3-gecis"),
 L("n07",3,["Yıl 2026.","Belki İstanbul'da","tarihî sarayların yanında","gökdelenler yükselir,"],["2026.","gökdelenler"],"hypothetical",["i-city"],"s4-sehir",
   spoken="Yıl iki bin yirmi altı. Belki İstanbul'da tarihi sarayların yanında gökdelenler yükselir,"),
 L("n08",3,["elektrikli araçlar","sessizce ilerlerdi."],["elektrikli"],"hypothetical",["i-city"],"s4-sehir"),
 L("n09",4,["Sirkeci Garı'ndan kalkan","hızlı trenler"],["trenler"],"hypothetical",["i-trains","f-sirkeci"],"s5-gar"),
 L("n10",4,["farklı coğrafyaları","birbirine bağlayabilirdi."],["bağlayabilirdi."],"hypothetical",["i-trains"],"s5-gar"),
 L("n11",5,["Padişah belki","sembolik bir hükümdar olurdu."],["sembolik"],"hypothetical",["i-monarchy"],"s6-meclis"),
 L("n12",5,["Üstelik Osmanlı'nın","ilk parlamentosu","1877'de toplanmıştı."],["1877'de"],"fact",["f-1877"],"s6-meclis",
   spoken="Üstelik Osmanlı'nın ilk parlamentosu bin sekiz yüz yetmiş yedide toplanmıştı."),
 L("n13",6,["Ancak imparatorluğun","varlığını sürdürmesi,","bütün sorunların çözüleceği","anlamına gelmezdi."],["Ancak","gelmezdi."],"hypothetical",["i-caution"],"s7-sorunlar"),
 L("n14",6,["Ekonomik krizler","ve farklı milletlerin","bağımsızlık talepleri,"],["krizler","bağımsızlık"],"hypothetical",["i-pressure","f-debt","f-berlin"],"s7-sorunlar"),
 L("n15",6,["devletin geleceğini","şekillendirebilirdi."],["şekillendirebilirdi."],"hypothetical",["i-pressure"],"s7-sorunlar"),
 L("n16",7,["Peki siz,"],["siz,"],"question",[],"s8-gunbatimi"),
 L("n17",7,["böyle bir İstanbul'da","yaşamak ister miydiniz?"],["İstanbul'da"],"question",[],"s8-gunbatimi"),
]
RECORDING=f"studio/productions/{PID}/anlatim.mp3"
narration=dict(language="tr",voice="elevenlabs-atakan",recording=RECORDING,
 direction="Kalıcı anlatıcı: ElevenLabs'teki Atakan sesi; kayıt kanal sahibinden gelir ve olduğu gibi kullanılır. Tok, doğal, güven veren belgesel anlatımı. Tarihsel gerçek cümleleri düz ve net, varsayım cümleleri kesinlik tonu olmadan okunur.",
 lines=lines)

NPATH=f'{DIR}/narration.json'
if not os.path.exists(NPATH):
    # Before the recording has been placed only the narration is written,
    # so that narrate.py can measure it. No picture time is estimated.
    json.dump(dict(version=1,standard=2,id=PID,format=dict(width=1080,height=1920,fps=30,durationSeconds=60,renderSegments=4),narration=narration),
              open(f'{DIR}/plan.src.json','w'),ensure_ascii=False,indent=2)
    print('narration only: run narrate.py, then this script again'); sys.exit(0)
timing=json.load(open(NPATH))
fold=lambda s: re.sub(r'[^\w]','',s.replace('İ','i').replace('I','ı').lower())
def T(cue):
    if not isinstance(cue,str): return cue
    m=re.match(r'^@([a-z0-9-]+?)(\.start|\.end)?(?::([^+\-\s]+))?([+-]\d+(?:\.\d+)?)?$',cue); lid,edge,word,shift=m.groups()
    ln=next(l for l in timing['lines'] if l['id']==lid); ms=ln['endMs'] if edge=='.end' else ln['startMs']
    if word:
        ws=[w for p in timing['pages'] if p['lineId']==lid for w in p['words']]
        f=next(w for w in ws if fold(w['text']).startswith(fold(word))); ms=f['endMs'] if edge=='.end' else f['startMs']
    return max(0,round(ms/1000+float(shift or 0),2))

# ------------------------------------------------------------------- research
S=lambda id,title,publisher,url,short: dict(id=id,title=title,publisher=publisher,url=url,accessed="2026-12-30",short=short)
sources=[
 S("tbmm-history","History of the Grand National Assembly of Türkiye","Türkiye Büyük Millet Meclisi","https://www.tbmm.gov.tr/history/","TBMM"),
 S("tdv-mebusan","Meclis-i Meb'ûsan","TDV İslâm Ansiklopedisi","https://islamansiklopedisi.org.tr/meclis-i-mebusan","TDV İslâm Ans."),
 S("tdv-ayan","Meclis-i A'yân","TDV İslâm Ansiklopedisi","https://islamansiklopedisi.org.tr/meclis-i-ayan","TDV İslâm Ans."),
 S("nzhistory-1922","The Birth of the Republic of Turkey, 1920-23","New Zealand History (Ministry for Culture and Heritage)","https://nzhistory.govt.nz/node/14433","NZHistory"),
 S("wiki-abolition","Abolition of the Ottoman sultanate","Wikipedia","https://en.wikipedia.org/wiki/Abolition_of_the_Ottoman_sultanate","Wikipedia"),
 S("ebsco-tanzimat","Tanzimat","EBSCO Research Starters (History)","https://ebsco.com/research-starters/history/tanzimat","EBSCO"),
 S("obm-debt","Redressing the Situation (Ottoman Bank Museum)","SALT / Osmanlı Bankası Müzesi, Google Arts & Culture","https://artsandculture.google.com/exhibit/QQl_9M51","Osmanlı Bankası Müzesi"),
 S("ke-sirkeci","Sirkeci Garı","Kültür Envanteri","https://kulturenvanteri.com/en/yer/sirkeci-gari/","Kültür Envanteri"),
 S("ebsco-berlin","Congress of Berlin","EBSCO Research Starters (History)","https://ebsco.com/research-starters/history/congress-berlin","EBSCO"),
 S("wiki-berlin","Treaty of Berlin (1878)","Wikipedia","https://en.wikipedia.org/wiki/Treaty_of_Berlin_(1878)","Wikipedia"),
 S("wiki-tanzimat","Tanzimat","Wikipedia","https://en.wikipedia.org/wiki/Tanzimat","Wikipedia"),
]
facts=[
 dict(id="f-1922",text="Türkiye Büyük Millet Meclisi 1 Kasım 1922'de saltanatı kaldırdı; son padişah VI. Mehmed (Vahdettin) 17 Kasım 1922'de İstanbul'dan ayrıldı. Halifelik bu kararla kaldırılmadı; 3 Mart 1924'e kadar sürdü.",sourceIds=["nzhistory-1922","wiki-abolition"]),
 dict(id="f-600",text="Osmanlı Devleti'nin kuruluşu için geleneksel olarak 1299 yılı verilir; 1922'ye kadar yaklaşık 623 yıl, yani altı yüzyılı aşkın bir süre.",sourceIds=["wiki-abolition"]),
 dict(id="f-reform",text="Tanzimat, 1839'da Gülhane Hatt-ı Hümâyunu ile başlayan ve 1876'da ilk anayasanın ilanına (Birinci Meşrutiyet) kadar süren Osmanlı reform dönemidir.",sourceIds=["ebsco-tanzimat","wiki-tanzimat","tbmm-history"]),
 dict(id="f-1877",text="İlk Osmanlı anayasası (Kanun-ı Esasi) 23 Aralık 1876'da ilan edildi. İlk parlamento (Meclis-i Umumi: Meclis-i Mebusan ve Meclis-i Ayan) 19 Mart 1877'de Dolmabahçe Sarayı'nın Muayede Salonu'ndaki törenle açıldı. II. Abdülhamid meclisi Şubat 1878'de süresiz tatil etti; anayasa 23 Temmuz 1908'de yeniden yürürlüğe kondu.",sourceIds=["tbmm-history","tdv-mebusan","tdv-ayan"]),
 dict(id="f-debt",text="Osmanlı hükümeti 1875'te dış borç ödemelerini durdurdu; 1881 Muharrem Kararnamesi ile kurulan Düyun-ı Umumiye İdaresi, bazı devlet gelirlerini alacaklılar adına toplamaya başladı.",sourceIds=["obm-debt"]),
 dict(id="f-berlin",text="1878 Berlin Kongresi'nde Sırbistan, Karadağ ve Romanya'nın bağımsızlığı tanındı; Bulgaristan padişaha bağlı özerk bir prenslik oldu, tam bağımsızlığını 1908'de ilan etti.",sourceIds=["ebsco-berlin","wiki-berlin"]),
 dict(id="f-sirkeci",text="Sirkeci Garı 3 Kasım 1890'da açıldı ve Avrupa'dan gelen Orient Express'in İstanbul'daki son durağı oldu.",sourceIds=["ke-sirkeci"]),
]
inferences=[
 dict(id="i-city",text="Reformlar başarıya ulaşsa ve devlet sürseydi, 2026 İstanbul'unda tarihî sarayların yanında gökdelenler ve elektrikli araçlar olabilirdi.",basis="Tümüyle varsayım; anlatımda 'hayal edelim' ve 'belki' denir. Görüntüler bugünkü İstanbul'un gerçek fotoğraflarıdır ve ekranda 'temsilî' diye etiketlenir."),
 dict(id="i-trains",text="Sirkeci'den kalkan hızlı trenler farklı coğrafyaları birbirine bağlayabilirdi.",basis="f-sirkeci; gar 1890'dan beri Avrupa hattının ucudur. Hızlı tren ağı varsayımdır ('bağlayabilirdi'). Hangi toprakların devlette kalacağı söylenmez."),
 dict(id="i-monarchy",text="Padişah sembolik bir hükümdar olabilirdi.",basis="f-1877; anayasa ve parlamento 1876-1877'de vardı, 1908'de yeniden kuruldu. Bunun bugüne kadar sürüp anayasal monarşiye dönüşmesi varsayımdır ('belki')."),
 dict(id="i-caution",text="Devletin sürmesi bütün sorunların çözüleceği anlamına gelmez.",basis="Bir değerlendirmedir, öngörü değildir."),
 dict(id="i-pressure",text="Ekonomik krizler ve farklı milletlerin bağımsızlık talepleri devletin geleceğini şekillendirebilirdi.",basis="f-debt ve f-berlin; borç krizi ve bağımsızlık hareketleri 19. yüzyılın belgelenmiş gerçekleridir. 2026'ya etkileri varsayımdır ('şekillendirebilirdi')."),
]

# ------------------------------------------------------------------- picture
P=lambda n: (f"studio/plates/{n}.jpg",f"studio/plates/{n}-depth.png")
CFG=lambda n: json.load(open(f'{ROOT}/studio/assets/plates/{n}.json'))
FADE=0.9
OLD=dict(hazeColor="#f0d9b0",contrast=1.04,saturation=0.94)
BW=dict(hazeColor="#d8d2c4",contrast=1.06,saturation=0.0,brightness=0.98)
NOW=dict(hazeColor="#e3e6ea",contrast=1.04,saturation=1.0)
GREY=dict(hazeColor="#b4bcc6",brightness=0.9,saturation=0.74,contrast=1.07)
# (plate, start cue, camera and air). Each plate fades in over the one before.
SHOTS=[
 dict(n="osmanli-kopru-1",at=0,fade=0.01,zoom=[1.05,1.2],dolly=[0.0,0.17],heading=[0.24,0.3],panX=[0.006,-0.006],panY=[0.012,0.0],parallax=0.045,handheld=0.6,
      rays=0.2,raysFrom=-0.5,haze=0.16,skyFlow=0.5,**OLD),
 dict(n="osmanli-kopru-2",at="@n02-0.35",zoom=[1.06,1.2],dolly=[0.0,0.15],heading=[0.62,0.3],panX=[-0.008,0.006],panY=[0.012,-0.004],parallax=0.045,handheld=0.5,
      haze=0.16,skyFlow=0.5,water=0.5,waterFrom=0.0,**OLD),
 dict(n="osmanli-sultan",at="@n03-0.5",fade=1.0,zoom=[1.08,1.16],dolly=[0.0,0.08],heading=[0.5,0.36],panX=[-0.008,0.006],panY=[0.01,-0.004],parallax=0.04,handheld=0.25,
      haze=0.06,blur=0.2,focus=[0.75,0.75],**BW),
 dict(n="osmanli-halic",at="@n04-0.4",fade=1.1,zoom=[1.16,1.09],dolly=[0.08,0.0],heading=[0.5,0.3],panX=[0.012,-0.012],panY=[-0.008,0.012],parallax=0.05,handheld=0.3,
      haze=0.3,skyFlow=0.8,water=0.7,waterFrom=0.28,hazeColor="#f1b98c",contrast=1.04,saturation=0.92),
 dict(n="osmanli-siluet-eski",at="@n05-0.5",fade=1.1,zoom=[1.08,1.15],dolly=[0.0,0.1],heading=[0.5,0.32],panX=[0.012,-0.008],panY=[0.016,0.0],parallax=0.05,handheld=0.3,
      haze=0.22,skyFlow=0.7,water=0.8,waterFrom=0.55,hazeColor="#f3c79a",contrast=1.04,saturation=0.94),
 dict(n="osmanli-siluet-yeni",at="@n07-0.7",fade=1.6,zoom=[1.14,1.2],dolly=[0.08,0.16],heading=[0.5,0.32],panX=[-0.008,0.004],panY=[0.004,-0.008],parallax=0.045,handheld=0.3,
      haze=0.14,skyFlow=0.6,water=0.8,waterFrom=0.56,**NOW),
 dict(n="osmanli-gokdelen",at="@n07:tarihî-0.4",zoom=[1.26,1.3],dolly=[0.0,0.07],heading=[0.5,0.5],panX=[0.012,-0.012],panY=[0.034,-0.022],parallax=0.045,handheld=0.3,
      haze=0.1,skyFlow=0.3,water=0.6,waterFrom=0.9,hazeColor="#e3e6ea",contrast=1.06,saturation=1.0,brightness=0.95),
 dict(n="osmanli-tramvay",at="@n08-0.4",zoom=[1.06,1.17],dolly=[0.0,0.13],heading=[0.42,0.45],panX=[-0.006,0.006],panY=[0.012,-0.004],parallax=0.045,handheld=0.4,
      haze=0.1,skyFlow=0.4,**NOW),
 dict(n="osmanli-sirkeci",at="@n09-0.5",zoom=[1.1,1.16],dolly=[0.0,0.1],heading=[0.4,0.42],panX=[0.014,-0.01],panY=[0.018,-0.008],parallax=0.045,handheld=0.3,
      haze=0.1,skyFlow=0.4,**NOW),
 dict(n="osmanli-tren",at="@n10-0.3",zoom=[1.16,1.1],dolly=[0.1,0.0],heading=[0.5,0.5],panX=[-0.016,0.016],panY=[0.006,-0.006],parallax=0.05,handheld=0.4,
      haze=0.08,**NOW),
 dict(n="osmanli-saray-cephe",at="@n11-0.5",zoom=[1.08,1.15],dolly=[0.0,0.09],heading=[0.5,0.55],panX=[0.006,-0.006],panY=[0.026,-0.012],parallax=0.04,handheld=0.25,
      haze=0.08,skyFlow=0.3,**NOW),
 dict(n="osmanli-meclis-2",at="@n12-0.4",fade=1.1,zoom=[1.1,1.17],dolly=[0.0,0.1],heading=[0.4,0.3],panX=[0.01,-0.008],panY=[0.014,-0.004],parallax=0.045,handheld=0.25,
      haze=0.06,**BW),
 dict(n="osmanli-meclis-1",at="@n12:1877-0.5",zoom=[1.14,1.08],dolly=[0.06,0.0],heading=[0.5,0.4],panX=[-0.012,0.01],panY=[0.006,0.0],parallax=0.045,handheld=0.25,
      haze=0.06,blur=0.15,focus=[0.8,0.8],**BW),
 dict(n="osmanli-bulut",at="@n13-0.5",fade=1.1,zoom=[1.16,1.1],dolly=[0.08,0.0],heading=[0.5,0.7],panX=[0.008,-0.008],panY=[-0.012,0.014],parallax=0.045,handheld=0.3,
      haze=0.22,skyFlow=0.3,**GREY),
 dict(n="osmanli-carsi",at="@n14-0.35",zoom=[1.08,1.16],dolly=[0.0,0.11],heading=[0.5,0.45],panX=[0.008,-0.008],panY=[0.01,-0.004],parallax=0.045,handheld=0.4,
      haze=0.16,**GREY),
 dict(n="osmanli-kopru-bugun",at="@n15-0.3",zoom=[1.14,1.09],dolly=[0.06,0.0],heading=[0.4,0.5],panX=[0.012,-0.01],panY=[0.012,-0.006],parallax=0.045,handheld=0.35,
      haze=0.2,skyFlow=0.3,**GREY),
 dict(n="osmanli-gunbatimi",at="@n15.end-0.3",fade=1.0,zoom=[1.15,1.09],dolly=[0.0,0.06],heading=[0.5,0.3],panX=[0.012,-0.012],panY=[0.02,-0.008],parallax=0.045,handheld=0.3,
      haze=0.2,hazeColor="#f6c48e",skyFlow=0.3,water=0.9,waterFrom=0.4,contrast=1.04,saturation=1.02),
 dict(n="osmanli-siluet-son",at="@n17.end-0.7",fade=1.1,zoom=[1.1,1.16],dolly=[0.0,0.05],heading=[0.5,0.3],panX=[-0.01,0.01],panY=[0.012,-0.006],parallax=0.035,handheld=0.25,
      haze=0.1,hazeColor="#f2a65e",skyFlow=0.3,contrast=1.03,saturation=1.0),
]
plates=[]
for i,s in enumerate(SHOTS):
    a=T(s['at']); fade=s.get('fade',FADE)
    # 15, 30 and 45 s are render boundaries: no dissolve runs across one.
    for edge_ in (15,30,45):
        if a<edge_+0.3 and a+fade>edge_-0.3:
            a=round(edge_-0.3-fade,2) if (a+fade/2)<edge_ else round(edge_+0.3,2)
    nxt=SHOTS[i+1] if i+1<len(SHOTS) else None
    b=(T(nxt['at'])+nxt.get('fade',FADE)+0.35) if nxt else 60
    s['_a'],s['_b'],s['_in']=a,b,a+fade
    def tr(v):
        if isinstance(v[0],list): return [[T(k),x] for k,x in v]
        return [[a,v[0]],[b,v[1]]]
    img,dep=P(s['n'])
    o=dict(type="plate",**{"from":a,"to":b},image=img,depth=dep,opacity=[[a,0],[round(a+fade,2),1]] if a>0 else [[0,1]],
      zoom=tr(s['zoom']),panX=tr(s['panX']),panY=tr(s['panY']),dolly=tr(s['dolly']),heading=s['heading'],parallax=s['parallax'],
      depthMode="march",handheld=s['handheld'],haze=[[a,s.get('haze',0)]],hazeColor=s.get('hazeColor',"#d9c9ae"),rays=[[a,s.get('rays',0)]],raysFrom=s.get('raysFrom',-0.6),
      flutter=s.get('flutter',0),blur=s.get('blur',0),focus=tr(s.get('focus',[0.5,0.5])),skyFlow=s.get('skyFlow',0),twinkle=s.get('twinkle',0),
      water=s.get('water',0),waterFrom=s.get('waterFrom',0),brightness=s.get('brightness',1.0),contrast=s.get('contrast',1.03),saturation=s.get('saturation',0.97))
    if CFG(s["n"]).get('nearFrom'): o['background']=f"studio/plates/{s['n']}-back.jpg"
    plates.append(o)
at=lambda n: next(s for s in SHOTS if s['n']==n)
edge=lambda n: round(at(n)['_a']+at(n).get('fade',FADE)/2,2)   # middle of the dissolve into plate n

SCENES=[("s1-kopru",0,"osmanli-sultan","hook","Tarihî Galata Köprüsü","İzleyiciyi 1890'ların İstanbul'una koymak ve soruyu sormak.","Galata Köprüsü'nün üstünde kalabalık ve at arabası; sonra Karaköy yakası, köprü ve Galata Kulesi.","Derinlik haritasıyla köprü boyunca ileri gidiş: yakındaki insanlar uzaktakilerden hızlı büyür. İnsanlar ve arabalar yürümez; fotoğraf katmanıdır.",dict(type="opening",motivation="Film köprünün üstünde başlar.")),
 ("s2-son","osmanli-sultan","osmanli-siluet-eski","premise","Osmanlı'nın son yılları","Kesin tarihi vermek: saltanat 1 Kasım 1922'de kaldırıldı.","Son padişah VI. Mehmed 1920'de İstanbul sokaklarında, saltanat arabasında; ardından akşam ışığında Haliç.","Padişaha doğru ağır yaklaşma; sonra Haliç'in üzerinde ağır geri çekilme, suda ışık.",dict(type="motivatedCamera",motivation="Kalabalıktan tek bir kişiye: 'saltanat' sözüyle son padişah görünür.",sound="bridge")),
 ("s3-gecis","osmanli-siluet-eski","osmanli-siluet-yeni","explanation","Soru: ya sürseydi?","Soruyu sormak ve varsayımı açmak.","1890'larda köprüden eski şehir ve Süleymaniye; önünde kayıklar.","Silüete doğru ağır ileri gidiş; gökyüzü ve su ayrıca canlandırılır.",dict(type="light",motivation="Akşam ışığı iki görüntüyü bağlar: Haliç'ten köprünün karşısındaki silüete.")),
 ("s4-sehir","osmanli-siluet-yeni","osmanli-sirkeci","consequences","2026 İstanbul'u (temsilî)","'Yıl 2026': aynı silüet, başka bir çağ; sarayların yanında yüksek binalar ve elektrikli araçlar.","Aynı yerden bugünkü Süleymaniye silüeti; Boğaz kıyısında Dolmabahçe Camii ve arkasında yüksek bir kule; cami önünden geçen elektrikli tramvay.","Eski fotoğraf ışıkla aynı silüetin bugünkü fotoğrafına çözülür, ileri gidiş kesilmez; kuleye doğru yükseliş; tramvay hattı boyunca ileri gidiş. Tramvay hareket etmez; hareket kameradandır.",dict(type="graphicMatch",motivation="Aynı silüet, 130 yıl arayla: Süleymaniye iki fotoğrafta da aynı yerde durur.")),
 ("s5-gar","osmanli-sirkeci","osmanli-saray-cephe","consequences","Gar ve hızlı tren (temsilî)","Sirkeci'den kalkan hızlı tren fikrini göstermek.","Sirkeci Garı'nın tuğla şeritli, yuvarlak pencereli cephesi; sonra demir çatılı bir garda hızlı tren (Milano; temsilî).","Cepheye doğru yükselerek yaklaşma; trenden ağır geri çekilme.",dict(type="continuous",motivation="Tramvay raylarından tren raylarına.")),
 ("s6-meclis","osmanli-saray-cephe","osmanli-bulut","consequences","Saray ve meclis","Sembolik hükümdar varsayımını ve 1877 gerçeğini yan yana koymak.","Dolmabahçe Sarayı'nın cephesi ve ziyaretçiler; sonra Meclis-i Mebusan'ın 1912 tarihli fotoğrafları.","Saray cephesinde ağır yükseliş; 'Üstelik' sözüyle renkli saray siyah-beyaz meclis fotoğrafına çözülür.",dict(type="continuous",motivation="Gardan saraya: aynı şehir, aynı gün ışığı.")),
 ("s7-sorunlar","osmanli-bulut","osmanli-gunbatimi","insight","Madalyonun öbür yüzü","Devletin sürmesinin sorunları çözmeyeceğini söylemek.","Ağır bulutların altında İstanbul; Kapalıçarşı'da kalabalık; kapalı havada Galata Köprüsü ve Yeni Cami.","Bulutlu şehirden ağır geri çekilme; çarşıda ileri gidiş; köprüde geri çekilme. Renkler soğuk.",dict(type="light",motivation="'Ancak' sözüyle ışık değişir: bulutlar ve soğuk renkler.",sound="bridge")),
 ("s8-gunbatimi","osmanli-gunbatimi",None,"question","Gün batımında İstanbul","Filmi sakin ve düşündüren bir görüntüyle kapatmak.","Galata Köprüsü'nden gün batımı, suda ışık ve vapur; sonra turuncu gökte Süleymaniye silüeti.","Suyun üzerinde ağır yükseliş; sudaki ışık ve gökyüzü ayrıca canlandırılır.",dict(type="light",motivation="Renk geri gelir: soğuk tonlardan gün batımına.",sound="bridge")),
]
scenes=[]
for sid,a,b,role,title,purpose,shot,motion,tin in SCENES:
    scenes.append(dict(id=sid,**{"from":0 if a==0 else edge(a),"to":60 if b is None else edge(b)},role=role,title=title,purpose=purpose,shot=shot,motion=motion,transitionIn=tin,medium="plate25d"))

# What the label under the series name says while each plate is on screen.
LABEL={"osmanli-kopru-1":"arşiv fotoğrafı, y. 1890","osmanli-kopru-2":"arşiv fotoğrafı, y. 1890","osmanli-sultan":"arşiv fotoğrafı, 1920","osmanli-halic":"arşiv fotoğrafı, y. 1890",
 "osmanli-siluet-eski":"arşiv fotoğrafı, y. 1890","osmanli-meclis-2":"arşiv fotoğrafı, 1912","osmanli-meclis-1":"arşiv fotoğrafı, 1912"}
REP="temsilî: bugünkü İstanbul"
labels=[]
for s in SHOTS:
    text=LABEL.get(s['n'],REP if s['n']!="osmanli-tren" else "temsilî: hızlı tren, Milano")
    mid=round(s['_a']+s.get('fade',FADE)/2,2)
    if labels and labels[-1]['text']==text: continue
    if labels: labels[-1]['to']=mid
    labels.append({"type":"provenance","from":max(mid,T("@n02-0.1")) if not labels else mid,"to":T("@n17.end+0.2"),"kind":"generated","text":text})
labels[0]['from']=0.9

n=lambda c: T(c)
overlays=plates+labels+[
 {"type":"motes","from":0,"to":edge("osmanli-sultan")+0.5,"count":60,"seed":"kopru","opacity":[[0,0],[0.8,0.7],[edge("osmanli-sultan")-0.4,0.7],[edge("osmanli-sultan")+0.5,0]],"color":"#ffe6ba","drift":[14,-6]},
 {"type":"motes","from":edge("osmanli-meclis-2")-0.4,"to":edge("osmanli-bulut")+0.5,"count":45,"seed":"salon","opacity":[[edge("osmanli-meclis-2")-0.4,0],[edge("osmanli-meclis-2")+0.6,0.6],[edge("osmanli-bulut")-0.4,0.6],[edge("osmanli-bulut")+0.5,0]],"color":"#efe9dc","drift":[5,-9]},
 {"type":"birds","from":n("@n04+0.2"),"to":n("@n05.end"),"count":10,"seed":"halic","y":0.2,"size":12,"tone":"dark","direction":"left","opacity":[[n("@n04+0.2"),0],[n("@n04+1.0"),0.8],[n("@n05.end")-0.8,0.8],[n("@n05.end"),0]]},
 {"type":"birds","from":n("@n16-0.2"),"to":59.6,"count":9,"seed":"gunbatimi","y":0.22,"size":12,"tone":"dark","direction":"right","opacity":[[n("@n16-0.2"),0],[n("@n16+0.8"),0.8],[58.6,0.8],[59.6,0]]},
 {"type":"veil","from":"@n07-0.8","to":"@n07+1.2","kind":"glare","peak":"@n07+0.1","strength":0.34},
 {"type":"veil","from":"@n16-0.8","to":"@n16+0.8","kind":"glare","peak":"@n16","strength":0.3},
 {"type":"hookTitle","from":0.25,"to":"@n02-0.3","lines":["Bölüm 03","Tarih"],"emphasis":"Tarih","y":392},
 {"type":"locationTag","from":"@n03+0.1","to":"@n03.end+0.4","title":"1 KASIM 1922","detail":"SALTANAT KALDIRILDI","y":452},
 {"type":"locationTag","from":"@n06","to":"@n07:Belki+0.6","title":"VARSAYIM","detail":"BURADAN SONRASI HAYAL GÜCÜ","y":452},
 {"type":"locationTag","from":"@n12:1877-0.2","to":"@n12.end+0.5","title":"19 MART 1877","detail":"İLK OSMANLI PARLAMENTOSU AÇILDI","y":452},
 {"type":"endCard","from":"@n17.end+0.3","to":60,"lines":["Siz ister","miydiniz?"],"emphasis":"miydiniz?","signatureAt":round(min(T("@n17.end")+1.0,59.0),2),"y":1010},
 {"type":"veil","from":59.7,"to":60,"kind":"black","peak":60,"strength":1},
]

# --------------------------------------------------------------------- music
# One tempo for the whole film: bars of 3 s at 80 BPM, twenty of them. The
# sections change on bar lines (never at 15, 30 or 45 s), so the davul never
# breaks step; the picture is cut to the narration, not to the bars.
D5=["D2","A2","D3","A3"];D=["D2","A2","D3","F#3"];Cm=["C2","G2","C3","D#3"];Gm=["G2","D3","G3","A#3"];Eb=["D#2","A#2","D#3","G3"]
BAR=3.0
def sec(name,a,b,chords,intensity,layers,melody=None):
    return dict(**{"from":a,"to":b},name=name,chords=chords,barSeconds=BAR,intensity=intensity,layers=layers,melody=melody or [])
music=dict(direction="Tek parça, kesintisiz, özgün müzik (bu depoda sentezlenir; kayıt ya da hazır müzik değildir). Mehter müziğinden esinlenir: Re üzerinde Hicaz dizisi, 80 BPM, düyek kalıbında hafif davul, kös vuruşları, ezgide ney ve yer yer yumuşak zurna; altında derin yaylılar. Köprüde ney ve kös ile sade açılır; 'Yıl 2026' ile davul girer; şehir ve gar bölümünde yürür; mecliste kornolarla ağırbaşlıdır; 'ancak' ile koyulaşır; gün batımında kontrollü bir yükselişle Re majörde biter. Perdeler eşit tamperamandır; makam komaları yoktur. Anlatıcı konuşurken geri çekilir.",sections=[
 sec("köprü",0,6,[D5,D5],0.4,["celli","kos","ney"],[[0,"A4",0.5],[0.5,"A#4",0.125],[0.625,"A4",0.125],[0.75,"G4",0.25],[1,"F#4",0.375],[1.375,"D#4",0.125],[1.5,"D4",0.5]]),
 sec("son yıllar",6,12,[Gm,D],0.4,["strings","celli","ney"],[[0,"D5",0.5],[0.5,"C5",0.25],[0.75,"A#4",0.25],[1,"A4",0.5],[1.5,"G4",0.25],[1.75,"A4",0.25]]),
 sec("soru",12,21,[D,Eb,D],0.5,["strings","celli","harp","ney"],[[0,"D4",0.25],[0.25,"F#4",0.25],[0.5,"G4",0.25],[0.75,"A4",0.25],[1,"A#4",0.375],[1.375,"A4",0.125],[1.5,"G4",0.25],[1.75,"A4",0.25],[2,"D5",0.75],[2.75,"C5",0.25]]),
 sec("payitaht",21,27,[D,Cm],0.7,["strings","celli","davul","kos","zil","ney","zurna"],[[0,"D5",0.25],[0.25,"D5",0.125],[0.375,"C5",0.125],[0.5,"A#4",0.25],[0.75,"A4",0.25],[1,"G4",0.25],[1.25,"A4",0.125],[1.375,"A#4",0.125],[1.5,"A4",0.5]]),
 sec("raylar",27,36,[D,Gm,D],0.7,["strings","celli","ostinato","davul","ney"],[[0,"A4",0.5],[0.5,"D5",0.5],[1,"C5",0.25],[1.25,"A#4",0.25],[1.5,"A4",0.5],[2,"G4",0.25],[2.25,"F#4",0.25],[2.5,"G4",0.25],[2.75,"A4",0.25]]),
 sec("meclis",36,42,[D,Gm],0.6,["strings","celli","horns","kos"],[[0,"D4",0.5],[0.5,"F#4",0.5],[1,"A4",0.75],[1.75,"G4",0.25]]),
 sec("gölge",42,54,[Gm,Eb,Cm,D],0.45,["strings","celli","davul","ney"],[[0,"A4",0.75],[0.75,"A#4",0.25],[1,"A4",0.5],[1.5,"G4",0.5],[2,"F#4",0.5],[2.5,"D#4",0.5],[3,"D4",1]]),
 sec("gün batımı",54,60,[Eb,D],0.95,["strings","celli","horns","davul","kos","zil","ney","zurna"],[[0,"D5",0.5],[0.5,"C5",0.125],[0.625,"A#4",0.125],[0.75,"A4",0.25],[1,"D5",1]]),
])
sfx=[
 dict(at=0.05,type="impact",gain=0.3,note="Açılış vuruşu: ilk kareyle birlikte."),
 dict(at=0.3,type="crowd",gain=0.9,duration=6.0,note="Köprüdeki kalabalık."),
 dict(at=1.2,type="hooves",gain=0.7,duration=4.2,note="Köprüdeki at arabası."),
 dict(at="@n02-0.2",type="ferry",gain=0.8,duration=1.6,note="Karaköy yakasındaki vapurlar."),
 dict(at="@n04-0.4",type="water",gain=0.9,duration=7.5,note="Haliç ve köprünün altındaki su; 15. saniyenin üzerinden sürer (ses köprüsü)."),
 dict(at="@n07-1.5",type="riser",gain=0.36,duration=1.7,note="2026'ya geçiş hazırlanır."),
 dict(at="@n07+0.1",type="shimmer",gain=0.34,duration=2.2,note="'Yıl 2026': eski silüet bugünküne çözülür."),
 dict(at="@n07:Belki+0.4",type="ferry",gain=0.55,duration=1.5,note="Saray önünde Boğaz vapuru."),
 dict(at="@n08-0.1",type="trambell",gain=0.9,note="Tramvay görüntüye girerken çanı."),
 dict(at="@n09-0.6",type="whoosh",gain=0.26,duration=1.4,note="Gara geçiş."),
 dict(at="@n10-0.4",type="train",gain=0.8,duration=4.2,note="Hızlı tren; 30. saniyenin yakınında başlayıp süren ses."),
 dict(at="@n11+0.2",type="shimmer",gain=0.22,duration=2.2,note="Saray salonu."),
 dict(at="@n13-0.9",type="rumble",gain=0.32,duration=2.8,note="'Ancak': renkler soğur; 45. saniyenin üzerinden sürer (ses köprüsü)."),
 dict(at="@n13+0.6",type="crowd",gain=0.8,duration=9.5,note="Çarşı ve sokak kalabalığı."),
 dict(at="@n16-0.7",type="water",gain=0.8,duration=5.0,note="Boğaz."),
 dict(at="@n16+0.9",type="ferry",gain=0.6,duration=1.8,note="Gün batımında vapur düdüğü."),
 dict(at="@n17.end+0.3",type="impact",gain=0.28,note="Kapanış sorusu."),
]

ALL=[s["id"] for s in scenes]
def used(nm):
    a=at(nm)['_a']; return [sc['id'] for sc in scenes if sc['from']-0.8<=a<sc['to']][-1:]
assets=[]
for s in SHOTS:
    c=CFG(s['n']); files=[f"public/studio/plates/{s['n']}.jpg",f"public/studio/plates/{s['n']}-depth.png",f"studio/assets/plates/{s['n']}.json"]
    modern=s['n'] not in LABEL
    assets.append(dict(id=f"a-{s['n']}",kind="photo",title=c['title'],files=files,
      origin=f"{c['origin']} ({c['reference']}). Dikey kadraj kesildi, Depth Anything V2 Small ile derinlik haritası çıkarıldı. Derinlik haritasıyla hareket ettirilen bir fotoğraftır; video değildir."+(" Bugünkü gerçek bir fotoğraftır; filmde varsayımsal 2026'yı temsilen kullanılır ve ekranda 'temsilî' diye etiketlenir." if modern else ""),
      licence=c["licence"]+". Depth Anything V2 Small: Apache-2.0."+(" Real-ESRGAN: BSD-3-Clause." if c.get("upscale") else ""),url=c["url"],depictsHypothetical=modern,usedIn=used(s['n'])))
assets+=[
 dict(id="a-air",kind="procedural",title="Pus, ışık hüzmeleri, toz, kuş sürüsü ve su hareketi",files=["src/studio/film/overlays/media.tsx"],origin="Bu depoda yazılan canlandırma katmanları. Fotoğraflardaki insanlar ve araçlar hareket etmez.",licence="Özgün; üçüncü taraf içerik yok.",usedIn=ALL),
 dict(id="a-font",kind="font",title="Inter Variable",files=["public/fonts/InterVariable.woff2"],origin="rsms/inter",licence="SIL Open Font License 1.1",url="https://github.com/rsms/inter",usedIn=ALL),
 dict(id="a-voice",kind="voice",title="Anlatım kaydı: Atakan (ElevenLabs)",files=[RECORDING],origin="Kanal sahibinin ElevenLabs hesabında ürettiği ve bu film için verdiği tek parça kayıt. Stüdyoda üretilmez. Olduğu gibi kullanılır: süzgeç, hız değişikliği ya da cümle bazında seviye ayarı yoktur; yalnızca paragraf aralarındaki sessizliklerden bölünür.",licence="ElevenLabs ses kütüphanesi sesi. Yayın hakkı kanal sahibinin ElevenLabs planına bağlıdır (ücretsiz planda ticari kullanım yoktur); bu depoda doğrulanmadı, kanal sahibinin beyanına dayanır.",url="https://elevenlabs.io/terms-of-use",usedIn=ALL),
 dict(id="a-score",kind="music",title="Mehter esinli özgün film müziği ve çevre sesleri",files=["scripts/studio/score.ts","scripts/lib/synth.mjs"],origin="Bu depoda sentezlenir (ney, zurna, davul, kös, zil, yaylılar ve kornolar toplamalı sentezle; vapur düdüğü, su, nal sesi, kalabalık, tramvay çanı ve tren de sentezdir). Kayıt, örnek ses, hazır müzik ya da var olan bir marşın ezgisi kullanılmaz.",licence="Özgün; üçüncü taraf içerik yok. Sosyal medyada kullanım için ayrı lisans gerekmez.",usedIn=ALL),
]

old=json.load(open(f'{ROOT}/studio/productions/ep-002-roma/plan.json'))
vb=dict(old['visualBible'])
vb.update(
 realism="Bütün görüntüler gerçek fotoğraftır: 1890-1920 arası arşiv fotoğrafları (Library of Congress) ve bugünün serbest lisanslı (CC BY 2.0) fotoğrafları; küçük kaynaklar Real-ESRGAN ile büyütülmüştür. Yapay zekâ ile üretilmiş görüntü yoktur. Bugünkü fotoğraflar varsayımsal 2026'yı temsilen kullanılır ve ekranda 'temsilî' diye etiketlenir; arşiv fotoğrafları tarihleriyle etiketlenir.",
 cinematography="Her görüntü derinlik haritasıyla hareket ettirilen bir fotoğraftır: kamera ileri gider, yana kayar, yükselir; yakın nesneler uzaktakilerden farklı hareket eder. Yalnızca yakınlaştırma kullanılmaz. Geçişler yavaş çözülmedir ve bir nedene bağlıdır (silüet eşleşmesi, ışık değişimi, raydan raya).",
 lens="Köprüde ve meclis salonunda hafif alan derinliği; manzaralarda her şey net.",
 lighting="Fotokromların sıcak akşam ışığı; siyah-beyaz arşiv fotoğrafları olduğu gibi; 'ancak' bölümünde soğuk tonlar; kapanışta gün batımı.",
 grade="Fotokrom sarısı, Boğaz mavisi, kiremit ve altın. Siyah-beyaz fotoğraflar renklendirilmez. Vurgu rengi serinin amber tonudur. Bütün katmanlar aynı gren ve vinyetten geçer.",
 atmosphere="Ağırbaşlı ve tarihsel; kapanışta düşündüren bir durgunluk.",
 motionLanguage="İleri gidiş = içine girmek; yükseliş = büyük resim; yana kayış = gözlem; geri çekilme = mesafe almak. İnsanlar ve araçlar hareket etmez: hareket kameradan, derinlikten, gökyüzünden, pustan, tozdan ve sudan gelir.",
 characters=[dict(id="crowd",design="Kalabalıklar uzaktan görünür. Tanınan tek kişi, 1920 tarihli arşiv fotoğrafındaki VI. Mehmed'dir.")],
 locations=[dict(id="istanbul-old",name="Osmanlı İstanbul'u (1890-1920)",properties="Galata Köprüsü, Haliç, Süleymaniye silüeti, Meclis-i Mebusan salonu. Arşiv fotoğrafları."),
            dict(id="istanbul-now",name="Bugünkü İstanbul (2026'yı temsilen)",properties="Süleymaniye silüeti, Dolmabahçe, tramvay, Sirkeci Garı, Kapalıçarşı, Galata Köprüsü. Gerçek fotoğraflar; alternatif tarihin kendisi değil, temsili. Hızlı tren fotoğrafı Milano'da çekilmiştir ve ekranda öyle etiketlenir.")],
 rules=["Arşiv fotoğrafları tarihleriyle, bugünkü fotoğraflar 'temsilî' diye etiketlenir; hiçbiri alternatif bir dünyanın belgesi gibi sunulmaz.",
        "Tarihsel gerçek (1 Kasım 1922, 19 Mart 1877) ile varsayım ekranda ayrı etiketlenir.",
        "Tarihî fotoğrafların mimarisi ve içeriği değiştirilmez; yalnızca dikey kadraj kesilir. Siyah-beyaz fotoğraflar renklendirilmez.",
        "İnsanların ya da araçların yürüdüğü, ilerlediği izlenimi veren sahte hareket eklenmez.",
        "Vurgu rengi yalnızca anlam taşıyan öğelerde kullanılır."],
 consistency="Görüntüler farklı yüzyıllardan ve farklı fotoğrafçılardan gelir. Ortak pus, gren, vinyet ve yazı düzeni bunları tek filmde tutar; renkli-siyah-beyaz geçişleri anlatımdaki gerçek/varsayım ayrımını izler. Üretken video ya da görsel modeli kullanılmadı.",
)
credits=sorted({CFG(s['n'])['credit'].replace(' (CC BY 2.0)','') for s in SHOTS if CFG(s['n']).get('credit')},key=str.lower)
caption=("Osmanlı hiç yıkılmasaydı, İstanbul bugün nasıl bir şehir olurdu? 🕌\n\n"
"Tarihsel gerçek: Saltanat 1 Kasım 1922'de kaldırıldı. İlk Osmanlı parlamentosu ise 19 Mart 1877'de toplanmıştı. Gerisi bir düşünce deneyi: belki sarayların yanında gökdelenler yükselir, Sirkeci'den hızlı trenler kalkar, padişah sembolik bir hükümdar olurdu.\n\n"
"Ama devletin sürmesi, bütün sorunların çözüleceği anlamına gelmezdi: borç krizleri ve bağımsızlık talepleri 19. yüzyılın gerçekleriydi.\n\n"
"Siz böyle bir İstanbul'da yaşamak ister miydiniz? Yorumlara yazın. 👇\n\n"
"Eski görüntüler arşiv fotoğrafıdır (Library of Congress). Bugünkü fotoğraflar temsilîdir, alternatif bir dünyanın görüntüsü değildir; hızlı tren fotoğrafı Milano'da çekilmiştir.\n"
+("Bugünkü fotoğraflar (Flickr, CC BY 2.0): "+", ".join(credits)+".\n" if credits else "")+
"Kaynaklar: TBMM, TDV İslâm Ansiklopedisi, Osmanlı Bankası Müzesi, EBSCO Research Starters.")
plan=dict(version=1,standard=2,id=PID,series=dict(name="YA ŞÖYLE OLSAYDI?",episode=3),
 topic=dict(id="ozel-osmanli",category="Tarih",question="Osmanlı hiç yıkılmasaydı?"),
 format=dict(width=1080,height=1920,fps=30,durationSeconds=60,renderSegments=4),
 research=dict(notes=[
  "Kesin olan iki tarih: saltanat 1 Kasım 1922'de kaldırıldı; ilk parlamento 19 Mart 1877'de açıldı. İkisi de ekranda 'TARİHSEL GERÇEK' etiketiyle ve tarihiyle görünür.",
  "'Altı asırlık imparatorluk': kuruluş için geleneksel tarih 1299'dur; 1922'ye kadar yaklaşık 623 yıl.",
  "Saltanatın kaldırılmasıyla halifelik kaldırılmadı (1924). Film yalnızca saltanattan söz eder.",
  "Bunların dışındaki her şey varsayımdır ve anlatımda 'hayal edelim', 'belki', '-ebilirdi' ile söylenir; ekranda 'VARSAYIMSAL SENARYO' etiketi görünür.",
  "Film, devletin eski topraklarının tamamını koruyacağını varsaymaz: sınırlardan hiç söz edilmez; hızlı trenlerin 'farklı coğrafyaları' bağlaması bir olasılık olarak söylenir.",
  "Borç krizi (1875 iflası, 1881 Düyun-ı Umumiye) ve bağımsızlık hareketleri (1878 Berlin Kongresi) belgelenmiş gerçeklerdir; 2026'ya etkileri varsayımdır.",
  "Meclis fotoğrafları 1877'ye değil 1912'ye aittir (Bain News Service); ekranda 'arşiv fotoğrafı, 1912' diye etiketlenir. 1877 açılışı Dolmabahçe Sarayı'nın Muayede Salonu'nda yapıldı; sarayın bugünkü cephesi bu yüzden kullanılır.",
  "Kaynaklar arama sonuçları üzerinden doğrulandı (30 Aralık 2026); sayfaların tamamı bu ortamdan açılıp okunamadı. Wikipedia maddeleri yalnızca ikincil kaynak olarak, başka bir kaynakla birlikte kullanıldı.",
  "Seslendirme metni, kanal sahibinin ElevenLabs'te kaydettiği ve bu film için verdiği kayıtta söylenen metindir (önerilen metinden farklıdır); kayıt yazıya dökülerek satır satır karşılaştırıldı. Ses hızlandırılmadı, yavaşlatılmadı.",
 ],sources=sources,facts=facts,inferences=inferences),
 script=dict(logline="Osmanlı hiç yıkılmasaydı? İki kesin tarih, sonra bir düşünce deneyi: 2026'nın İstanbul'u nasıl görünürdü - ve bu, sorunların biteceği anlamına gelir miydi?",
  arc="Sekiz sahne, tek zaman çizelgesi. 1) Galata Köprüsü ve soru. 2) Tarihsel gerçek: 1 Kasım 1922. 3) 'Hayal edelim': eski silüet bugünküne çözülür. 4) Sarayların yanında gökdelenler, elektrikli araçlar. 5) Sirkeci ve hızlı trenler. 6) Sembolik hükümdar ve 1877 parlamentosu. 7) Madalyonun öbür yüzü: krizler ve bağımsızlık talepleri. 8) Gün batımı ve izleyiciye soru."),
 narration=narration,visualBible=vb,
 world=old['world'],
 scenes=scenes,overlays=overlays,music=music,sfx=sfx,assets=assets,
 continuity=dict(rules=old['continuity']['rules'],limits=old['continuity']['limits']),
 publish=dict(coverAt=round(at("osmanli-siluet-eski")['_in']+1.6,2),coverTitle=["Osmanlı","hiç","yıkılmasaydı?"],coverAccent=2,caption=caption,
  hashtags=["#yaşöyleolsaydı","#tarih","#osmanlı","#osmanlıimparatorluğu","#alternatiftarih","#istanbul","#meşrutiyet","#belgesel","#merakedilenler","#bilgi","#keşfet"]),
)
json.dump(plan,open(f'{DIR}/plan.src.json','w'),ensure_ascii=False,indent=2)
print('ok; shots:',[(s['n'].replace('osmanli-',''),s['_a']) for s in SHOTS])

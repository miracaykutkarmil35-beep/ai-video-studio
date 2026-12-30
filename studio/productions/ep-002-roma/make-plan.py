#!/usr/bin/env python3
"""Writes the authoring plan (plan.src.json) of the Rome film.

    python3 studio/productions/ep-002-roma/make-plan.py [--estimate]

Order of work once the narration recording is there:
make-plan.py -> narrate.py -> make-plan.py -> conform.ts -> produce.ts
(--estimate writes an estimated narration.json for previews; never commit it).

Picture times are cues into the narration; the music's bar lengths are
worked out here from the narration timing (the measured one when the
recording has been placed, an estimate before that)."""
import json, os, re, sys
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','..'))
PID='ep-002-roma'
DIR=f'{ROOT}/studio/productions/{PID}'
os.makedirs(DIR,exist_ok=True)
ESTIMATE='--estimate' in sys.argv

# ---------------------------------------------------------------- narration
# Paragraph starts on the film clock. With the recording these are set from
# its own timing; the values here are the estimate used before it arrives.
AT=[0.5,8.6,17.6,25.4,31.9,41.3,50.6]
def L(id,p,pages,emphasis,claim,basis,scene,spoken=None):
    d=dict(id=id,at=AT[p],scene=scene,pages=pages,emphasis=emphasis,claim=claim,basis=basis)
    if spoken: d['spoken']=spoken
    return d
lines=[
 L("n01",0,["Antik Roma sokaklarında","yürüdüğünü düşün."],["Roma"],"hypothetical",["i-walk"],"s1-sokak"),
 L("n02",0,["Çevrende togalar, lejyonerler,","mermer sütunlar."],["togalar,","lejyonerler,"],"hypothetical",["i-walk"],"s1-sokak"),
 L("n03",0,["Ya bu imparatorluk","hiç yıkılmasaydı?"],["yıkılmasaydı?"],"question",[],"s1-sokak"),
 L("n04",1,["Tarihsel gerçek şu:","Batı Roma'nın sonu,","476 yılı kabul edilir."],["476"],"fact",["f-476"],"s2-antik",
   spoken="Tarihsel gerçek şu: Batı Roma'nın sonu, dört yüz yetmiş altı yılı kabul edilir."),
 L("n05",1,["Doğu Roma ise 1453'te,","İstanbul'un fethiyle sona erdi."],["1453'te,"],"fact",["f-1453"],"s2-antik",
   spoken="Doğu Roma ise bin dört yüz elli üçte, İstanbul'un fethiyle sona erdi."),
 L("n06",2,["Buradan sonrası varsayım."],["varsayım."],"hypothetical",["i-city"],"s3-modern"),
 L("n07",2,["İmparatorluk ayakta kalsaydı,","Kolezyum'un çevresinde","belki geniş caddeler","ve cam kuleler yükselirdi."],["caddeler","kuleler"],"hypothetical",["i-city"],"s3-modern"),
 L("n08",3,["Ünlü Roma yolları,","hızlı tren hatlarına dönüşebilirdi."],["tren"],"hypothetical",["i-roads","f-roads"],"s4-tren"),
 L("n09",3,["Trenler, mermer kemerlerin","arasından geçerdi."],["kemerlerin"],"hypothetical",["i-roads"],"s4-tren"),
 L("n10",4,["Senato belki hâlâ toplanırdı."],["Senato"],"hypothetical",["i-senate","f-senate"],"s5-senato"),
 L("n11",4,["Latince, yaşayan bir dünya dili","olabilirdi."],["Latince,"],"hypothetical",["i-latin","f-romance"],"s5-senato"),
 L("n12",4,["Fransızca, İspanyolca ve İtalyanca","belki hiç doğmazdı."],["doğmazdı."],"hypothetical",["i-latin","f-romance"],"s5-senato"),
 L("n13",5,["Ama süren bir imparatorluk,","daha gelişmiş ya da daha özgür","bir dünya demek değildir."],["özgür"],"hypothetical",["i-caution","f-slavery"],"s6-golge"),
 L("n14",5,["Roma, aynı zamanda","köleliğin ve fetihlerin","imparatorluğuydu."],["köleliğin","fetihlerin"],"fact",["f-slavery"],"s6-golge"),
 L("n15",6,["Tarih tek bir yoldan yürüdü."],["Tarih"],"fact",["f-476","f-1453"],"s7-gunbatimi"),
 L("n16",6,["Diğer yolları hayal etmek ise","bugünü anlamamıza yardım eder."],["bugünü"],"hypothetical",["i-reflect"],"s7-gunbatimi"),
]
RECORDING=f"studio/productions/{PID}/anlatim.mp3"
narration=dict(language="tr",voice="elevenlabs-atakan",
 direction="Kalıcı anlatıcı: ElevenLabs'teki Atakan sesi; kayıt kanal sahibinden gelir ve olduğu gibi kullanılır. Tok, doğal, güven veren belgesel anlatımı. Tarihsel gerçek cümleleri düz ve net, varsayım cümleleri kesinlik tonu olmadan okunur.",
 lines=lines)
if os.path.exists(f'{ROOT}/{RECORDING}'): narration['recording']=RECORDING

# ------------------------------------------------- narration timing for music
V='aeıioöuüâîû'
def syll(w): return max(1,sum(c in V for c in w.lower().replace('İ','i').replace('I','ı')))
NUM={'476':'dört yüz yetmiş altı',"1453'te,":'bin dört yüz elli üçte,'}
def estimate():
    pages=[];lns=[];cur=0.0;rate=6.43
    for l in lines:
        st=max(l['at'],cur);t=st
        for pg in l['pages']:
            ws=[];p0=t
            for w in pg.split():
                d=sum(syll(x) for x in NUM.get(w,w).split())/rate
                ws.append(dict(text=w,startMs=round(t*1000),endMs=round((t+d)*1000)));t+=d
            pages.append(dict(lineId=l['id'],text=pg,startMs=round(p0*1000),endMs=round(t*1000),words=ws))
            t+=0.2 if re.search(r'[,;:]$',pg) else 0.04
        lns.append(dict(id=l['id'],startMs=round(st*1000),endMs=round(t*1000),verified=False,heard=""))
        cur=t+0.38
    return dict(voice="estimate",durationSeconds=60,lines=lns,pages=pages)
NPATH=f'{DIR}/narration.json'
if ESTIMATE or not os.path.exists(NPATH):
    timing=estimate()
    if ESTIMATE: json.dump(timing,open(NPATH,'w'),ensure_ascii=False,indent=1)
else:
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
 S("ebsco-476","Last Roman Emperor Is Deposed","EBSCO Research Starters (History)","https://www.ebsco.com/research-starters/history/last-roman-emperor-deposed","EBSCO"),
 S("whe-1453","1453: The Fall of Constantinople","World History Encyclopedia","https://www.worldhistory.org/article/1180/1453-the-fall-of-constantinople/","World History Enc."),
 S("ebsco-1453","Fall of Constantinople","EBSCO Research Starters (History)","https://www.ebsco.com/research-starters/history/fall-constantinople","EBSCO"),
 S("whe-roads","Roman Roads","World History Encyclopedia","https://www.worldhistory.org/article/758/roman-roads/","World History Enc."),
 S("uga-romance","What are Romance Languages?","University of Georgia, Department of Romance Languages","https://rom.uga.edu/what-are-romance-languages","Univ. of Georgia"),
 S("scheidel-2005","Human Mobility in Roman Italy, II: The Slave Population","Journal of Roman Studies 95 (W. Scheidel), Cambridge University Press","https://www.cambridge.org/core/journals/journal-of-roman-studies/article/human-mobility-in-roman-italy-ii-the-slave-population/72D80C5839817A1F4C456A33C9F62E7A","J. Roman Studies 2005"),
 S("wiki-senate","Roman Senate","Wikipedia","https://en.wikipedia.org/wiki/Roman_Senate","Wikipedia"),
]
facts=[
 dict(id="f-476",text="Batı Roma'nın son imparatoru sayılan Romulus Augustulus, 4 Eylül 476'da Germen komutan Odoacer tarafından tahttan indirildi. Odoacer yerine bir imparator ilan etmedi; bu yüzden 476, Batı Roma İmparatorluğu'nun geleneksel bitiş tarihi kabul edilir. İmparatorluk o tarihte zaten yıllardır fiilen dağılmıştı ve bazı tarihçiler son meşru imparator olarak Julius Nepos'u sayar.",sourceIds=["ebsco-476"]),
 dict(id="f-1453",text="Doğu Roma (Bizans) İmparatorluğu, başkenti Konstantinopolis'in 29 Mayıs 1453'te II. Mehmed komutasındaki Osmanlı ordusu tarafından alınmasıyla sona erdi.",sourceIds=["whe-1453","ebsco-1453"]),
 dict(id="f-roads",text="Romalılar imparatorluğu birbirine bağlayan geniş bir taş yol ağı kurdu; ilk büyük yol olan Via Appia'nın yapımına MÖ 312'de başlandı.",sourceIds=["whe-roads"]),
 dict(id="f-romance",text="Fransızca, İspanyolca, İtalyanca, Portekizce ve Rumence gibi Roman dilleri, Roma eyaletlerinde konuşulan halk Latincesinden zamanla ayrışarak doğdu.",sourceIds=["uga-romance"]),
 dict(id="f-slavery",text="Roma toplumu ve ekonomisi büyük ölçüde köle emeğine dayanıyordu ve imparatorluk fetihlerle büyüdü. Scheidel, Roma İtalyası'ndaki köle sayısının bir buçuk milyonu aşmadığını, bunun için MÖ son iki yüzyılda iki ila dört milyon kölenin getirildiğini hesaplar.",sourceIds=["scheidel-2005"]),
 dict(id="f-senate",text="Roma Senatosu, 476'dan sonra da Odoacer ve Ostrogot yönetimi altında toplanmayı sürdürdü; bilinen son resmî işlemi 603 yılına aittir.",sourceIds=["wiki-senate"]),
]
inferences=[
 dict(id="i-walk",text="Açılış, izleyiciyi antik bir Roma sokağında hayal ettirir. Görüntü yapay zekâ üretimi bir canlandırmadır; belirli bir yılı ya da sokağı belgelemez.",basis="Kurgu; tarihsel iddia içermez."),
 dict(id="i-city",text="İmparatorluk bugüne kadar sürseydi başkentinde antik yapıların çevresinde modern caddeler ve yüksek binalar olabilirdi.",basis="Tümüyle varsayım. Hiçbir kaynak bunu öngöremez; anlatımda 'belki' denir."),
 dict(id="i-roads",text="Roma yol ağı, modern bir ulaşım ağının (hızlı tren hatları) temeli olabilirdi.",basis="f-roads; yol ağı gerçektir, modern trene dönüşmesi varsayımdır. 'Dönüşebilirdi' denir."),
 dict(id="i-senate",text="Senato bugün de toplanıyor olabilirdi.",basis="f-senate; kurum 476'dan sonra da bir süre yaşadı. Bugüne kadar sürmesi varsayımdır; yönetim biçimi hakkında kesin bir şey söylenmez."),
 dict(id="i-latin",text="Latince yaşayan bir dünya dili olarak kalabilir, Roman dilleri ayrı diller olarak ortaya çıkmayabilirdi.",basis="f-romance; Roman dilleri imparatorluğun batıda dağılmasından sonraki yüzyıllarda ayrıştı. Diller tek bir devlet içinde de değişir; bu yüzden 'belki' denir."),
 dict(id="i-caution",text="İmparatorluğun sürmesi kendiliğinden daha gelişmiş ya da daha özgür bir dünya anlamına gelmez.",basis="f-slavery; Roma köleliğe ve fethe dayanan bir imparatorluktu. Bu bir değerlendirmedir, öngörü değildir."),
 dict(id="i-reflect",text="Alternatif tarih düşünmek, bugünün neden böyle olduğunu anlamaya yardım eder.",basis="Kapanış düşüncesi; tarihsel iddia içermez."),
]

# ------------------------------------------------------------------- picture
P=lambda n: (f"studio/plates/{n}.jpg",f"studio/plates/{n}-depth.png")
FADE=0.9
# (plate, start cue, camera and air). Each plate fades in over the one before.
SHOTS=[
 dict(n="roma-sokak-1",at=0,fade=0.01,zoom=[1.06,1.2],dolly=[0.0,0.15],heading=[0.56,0.36],panX=[0.004,-0.004],panY=[0.012,0.0],parallax=0.045,handheld=0.7,
      rays=0.32,raysFrom=0.55,haze=0.14,hazeColor="#f1dcb8",flutter=0.7,blur=0.18,focus=[0.6,0.35],skyFlow=0.6),
 dict(n="roma-sokak-2",at="@n02-0.35",zoom=[1.06,1.24],dolly=[0.0,0.16],heading=[0.62,0.33],panX=[-0.006,0.004],panY=[0.01,-0.004],parallax=0.045,handheld=0.6,
      rays=0.28,raysFrom=-0.5,haze=0.14,hazeColor="#f1dcb8",flutter=0.8,blur=0.3,focus=[[0,0.8],["@n03-0.2",0.8],["@n03+1.0",0.12]],skyFlow=0.6),
 dict(n="roma-hava-1",at="@n04-0.45",zoom=[1.17,1.12],dolly=[0.0,0.06],heading=[0.5,0.3],panX=[-0.022,0.02],panY=[0.016,-0.004],parallax=0.055,handheld=0.3,
      haze=0.34,hazeColor="#e9dcc6",skyFlow=0.7),
 dict(n="roma-hava-2",at="@n05-0.4",zoom=[1.12,1.17],dolly=[0.0,0.14],heading=[0.5,0.32],panX=[0.014,-0.012],panY=[-0.016,0.014],parallax=0.05,handheld=0.3,
      haze=0.3,hazeColor="#e9dcc6",skyFlow=0.7),
 dict(n="roma-modern-1",at="@n06-0.35",fade=1.3,zoom=[1.18,1.12],dolly=[0.0,0.08],heading=[0.5,0.3],panX=[0.014,-0.012],panY=[0.03,-0.008],parallax=0.05,handheld=0.3,
      haze=0.2,hazeColor="#dfe3ea",flutter=0.7,skyFlow=0.6),
 dict(n="roma-modern-2",at="@n07:Kolezyum'un-0.5",zoom=[1.12,1.17],dolly=[0.0,0.12],heading=[0.72,0.5],panX=[-0.014,0.008],panY=[0.008,-0.006],parallax=0.05,handheld=0.3,
      haze=0.22,hazeColor="#e6e0d6",flutter=0.6,skyFlow=0.7),
 dict(n="roma-tren-1",at="@n08-0.45",zoom=[1.16,1.16],dolly=[0.04,0.12],heading=[0.4,0.6],panX=[0.03,-0.03],panY=[0.004,-0.004],parallax=0.065,handheld=0.4,
      haze=0.14,hazeColor="#efe2c8",flutter=0.6,skyFlow=0.5,blur=0.15,focus=[0.7,0.7]),
 dict(n="roma-tren-3",at="@n09-0.3",zoom=[1.12,1.16],dolly=[0.0,0.1],heading=[0.3,0.5],panX=[-0.008,0.012],panY=[0.034,-0.02],parallax=0.055,handheld=0.4,
      haze=0.16,hazeColor="#efe2c8",flutter=0.5,skyFlow=0.5),
 dict(n="roma-senato-1",at="@n10-0.45",zoom=[1.1,1.14],dolly=[0.0,0.12],heading=[0.5,0.38],panX=[0.005,-0.005],panY=[0.012,-0.004],parallax=0.05,handheld=0.25,
      rays=0.3,raysFrom=0.1,haze=0.1,hazeColor="#f3e3c4",blur=0.3,focus=[0.28,0.28]),
 dict(n="roma-senato-2",at="@n12-0.35",zoom=[1.16,1.16],dolly=[0.03,0.1],heading=[0.5,0.42],panX=[-0.026,0.024],panY=[0.004,0.0],parallax=0.065,handheld=0.25,
      rays=0.22,raysFrom=-0.2,haze=0.1,hazeColor="#f3e3c4",blur=0.3,focus=[0.3,0.3]),
 dict(n="roma-gri-1",at="@n13-0.45",fade=1.1,zoom=[1.17,1.1],dolly=[0.1,0.0],heading=[0.6,0.45],panX=[0.006,-0.008],panY=[-0.006,0.01],parallax=0.05,handheld=0.3,
      haze=0.3,hazeColor="#b4bcc6",skyFlow=0.9,brightness=0.93,saturation=0.82,contrast=1.06),
 dict(n="roma-gri-2",at="@n14-0.3",zoom=[1.12,1.17],dolly=[0.0,0.11],heading=[0.3,0.45],panX=[0.018,-0.012],panY=[0.006,0.0],parallax=0.055,handheld=0.4,
      haze=0.24,hazeColor="#b4bcc6",flutter=0.5,blur=0.3,focus=[0.85,0.85],brightness=0.9,saturation=0.78,contrast=1.07),
 dict(n="roma-gunbatimi-1",at="@n15-0.5",fade=1.2,zoom=[1.18,1.12],dolly=[0.0,0.05],heading=[0.5,0.3],panX=[0.012,-0.01],panY=[0.032,-0.012],parallax=0.055,handheld=0.3,
      haze=0.3,hazeColor="#f2b377",skyFlow=1.0,twinkle=0.4,water=0.6,waterFrom=0.55),
 dict(n="roma-gunbatimi-2",at="@n16:bugünü-0.4",fade=1.1,zoom=[1.14,1.18],dolly=[0.0,0.1],heading=[0.5,0.3],panX=[-0.014,0.012],panY=[0.01,-0.004],parallax=0.05,handheld=0.3,
      haze=0.26,hazeColor="#f2b377",skyFlow=1.0,twinkle=0.5,water=0.8,waterFrom=0.5),
]
plates=[]
for i,s in enumerate(SHOTS):
    a=T(s['at']); fade=s.get('fade',FADE)
    # 15, 30 and 45 s are render boundaries: no dissolve runs across one.
    for edge_ in (15,30,45):
        if a<edge_+0.3 and a+fade>edge_-0.3:
            a=round(edge_-0.3-fade,2) if (a+fade/2)<edge_ else round(edge_+0.3,2)
    nxt=SHOTS[i+1] if i+1<len(SHOTS) else None
    b=(T(nxt['at'])+nxt.get('fade',FADE)+0.05) if nxt else 60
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
    if json.load(open(f'{ROOT}/studio/assets/plates/{s["n"]}.json')).get('nearFrom'): o['background']=f"studio/plates/{s['n']}-back.jpg"
    plates.append(o)
at=lambda n: next(s for s in SHOTS if s['n']==n)
edge=lambda n: round(at(n)['_a']+at(n).get('fade',FADE)/2,2)   # middle of the dissolve into plate n

SCENES=[("s1-sokak",0,"roma-hava-1","hook","Antik Roma sokakları","İzleyiciyi kalabalığın içine koymak ve soruyu sormak.","Kalabalık bir Roma sokağı: lejyonerler, togalılar, kırmızı sancaklar; uzakta tapınak ve Kolezyum.","Derinlik haritasıyla ileri doğru kamera gidişi: yakındaki insanlar uzaktakilerden hızlı büyür. Soru sorulurken odak yakından uzağa, Kolezyum'a kayar. İnsanlar yürümez; fotoğraf katmanıdır.",dict(type="opening",motivation="Film sokakta başlar.")),
 ("s2-antik","roma-hava-1","roma-modern-1","premise","Tarihsel gerçek","İki kesin tarihi vermek: 476 ve 1453.","Antik Roma'nın havadan görünümü; Kolezyum ve forum.","Havadan yana kayış ve ağır alçalma; pus ve kuş sürüsü ayrıca canlandırılır.",dict(type="motivatedCamera",motivation="Sokaktan yukarı: 'Tarihsel gerçek şu' derken şehir bütünüyle görünür.",sound="bridge")),
 ("s3-modern","roma-modern-1","roma-tren-1","explanation","Alternatif modern Roma","Varsayımın başladığını göstermek: aynı şehir, bugünün araçlarıyla.","Kolezyum'un çevresinde tramvay, geniş caddeler ve cam kuleler.","Antik Kolezyum'dan modern Kolezyum'a ışıkla eşleşen yavaş geçiş; sonra cadde boyunca ileri gidiş.",dict(type="graphicMatch",motivation="Kolezyum iki görüntüde de kadrajda: 'Buradan sonrası varsayım' sözüyle aynı yapı başka bir çağda görünür.",sound="bridge")),
 ("s4-tren","roma-tren-1","roma-senato-1","consequences","Ulaşım","Roma yollarının bir tren ağına dönüşmüş halini hayal ettirmek.","Sütunlu yolların ve kemerlerin yanından geçen hızlı trenler.","Trenin yönünün tersine yana kayış ve kemerlerden kubbeye yükseliş. Tren hareket etmez; hareket kameradandır.",dict(type="continuous",motivation="Caddeden raylara: aynı şehir, aynı ışık.")),
 ("s5-senato","roma-senato-1","roma-gri-1","consequences","Senato ve dil","Yönetim ve dil üzerine varsayımları göstermek.","Mermer salonda takım elbiseli senatörler; kartal, defne çelengi ve heykeller.","Kürsüye doğru ağır ileri gidiş, sonra sıraların arkasından yana kayış; ön sıra yumuşak, kürsü net.",dict(type="continuous",motivation="Dışarıdan içeri: sancaklar iki görüntüyü bağlar.")),
 ("s6-golge","roma-gri-1","roma-gunbatimi-1","insight","Madalyonun öbür yüzü","Süren bir imparatorluğun daha iyi bir dünya demek olmadığını söylemek.","Kapalı bir gökyüzü altında Kolezyum ve cadde; ıslak sokakta nöbet tutan lejyonerler.","Ağır geri çekilme, sonra askerlere doğru alçak bir yaklaşma. Renkler soğur.",dict(type="light",motivation="'Ama' sözüyle ışık değişir: güneşli salondan kapalı gökyüzüne.",sound="bridge")),
 ("s7-gunbatimi","roma-gunbatimi-1",None,"question","Gün batımı","Filmi sakin ve düşündüren bir görüntüyle kapatmak.","Gün batımında alternatif Roma: kubbeler, Tiber ve köprüler.","Şehrin üzerinde ağır yükseliş; suyun üzerindeki ışık ve gökyüzü ayrıca canlandırılır.",dict(type="light",motivation="Bulutlar açılır: gri gökyüzünden gün batımına.",sound="bridge")),
]
scenes=[]
for sid,a,b,role,title,purpose,shot,motion,tin in SCENES:
    scenes.append(dict(id=sid,**{"from":0 if a==0 else edge(a),"to":60 if b is None else edge(b)},role=role,title=title,purpose=purpose,shot=shot,motion=motion,transitionIn=tin,medium="plate25d"))

n=lambda c: T(c)
overlays=plates+[
 {"type":"motes","from":0,"to":edge("roma-hava-1")+0.5,"count":70,"seed":"sokak","opacity":[[0,0],[0.8,0.8],[edge("roma-hava-1")-0.4,0.8],[edge("roma-hava-1")+0.5,0]],"color":"#ffe6ba","drift":[16,-7]},
 {"type":"motes","from":edge("roma-senato-1")-0.4,"to":edge("roma-gri-1")+0.5,"count":55,"seed":"senato","opacity":[[edge("roma-senato-1")-0.4,0],[edge("roma-senato-1")+0.6,0.7],[edge("roma-gri-1")-0.4,0.7],[edge("roma-gri-1")+0.5,0]],"color":"#ffe9c4","drift":[6,-10]},
 {"type":"birds","from":n("@n04+0.6"),"to":n("@n05.end"),"count":11,"seed":"antik","y":0.2,"size":13,"tone":"dark","direction":"left","opacity":[[n("@n04+0.6"),0],[n("@n04+1.4"),0.85],[n("@n05.end")-0.8,0.85],[n("@n05.end"),0]]},
 {"type":"birds","from":n("@n15-0.2"),"to":59.6,"count":9,"seed":"gunbatimi","y":0.24,"size":12,"tone":"dark","direction":"right","opacity":[[n("@n15-0.2"),0],[n("@n15+0.8"),0.8],[58.6,0.8],[59.6,0]]},
 {"type":"veil","from":"@n06-0.55","to":"@n06+1.2","kind":"glare","peak":"@n06+0.2","strength":0.36},
 {"type":"veil","from":"@n15-0.7","to":"@n15+0.9","kind":"glare","peak":"@n15+0.05","strength":0.35},
 {"type":"hookTitle","from":0.3,"to":"@n02-0.5","lines":["Ya Roma","İmparatorluğu","hiç yıkılmasaydı?"],"emphasis":"İmparatorluğu","y":392},
 {"type":"provenance","from":"@n02-0.1","to":"@n16.end+0.2","kind":"generated","text":"yapay zekâ görseli"},
 {"type":"locationTag","from":"@n04:476-0.15","to":"@n04.end+0.15","title":"476","detail":"BATI ROMA'NIN GELENEKSEL BİTİŞ TARİHİ","y":452},
 {"type":"locationTag","from":"@n05:1453-0.15","to":"@n05.end+0.2","title":"1453","detail":"İSTANBUL'UN FETHİ · DOĞU ROMA'NIN SONU","y":452},
 {"type":"locationTag","from":"@n06+0.1","to":"@n07:Kolezyum'un-0.2","title":"VARSAYIM","detail":"BURADAN SONRASI HAYAL GÜCÜ","y":452},
 {"type":"endCard","from":"@n16.end+0.35","to":60,"lines":["Ya tarih","başka bir yoldan","yürüseydi?"],"emphasis":"başka","signatureAt":round(max(T("@n16.end")+2.3,57.6),2),"y":1010},
 {"type":"veil","from":59.7,"to":60,"kind":"black","peak":60,"strength":1},
]

# --------------------------------------------------------------------- music
Dm=["D2","A2","D3","F3"];Bb=["A#1","F2","A#2","D3"];F=["F2","C3","F3","A3"];C=["C2","G2","C3","E3"];Gm=["G1","D2","A#2","D3"];A=["A1","E2","A2","C#3"];D=["D2","A2","D3","F#3"];G=["G1","D2","B2","D3"]
def sec(name,a,b,chords,bars,intensity,layers,melody=None):
    a,b=round(a,2),round(b,2)
    return dict(**{"from":a,"to":b},name=name,chords=chords,barSeconds=round((b-a)/bars,4),intensity=intensity,layers=layers,melody=melody or [])
m=[0,edge("roma-hava-1"),T("@n06-0.3"),edge("roma-tren-1"),edge("roma-senato-1"),T("@n13-0.4"),T("@n15-0.5"),round(max(T("@n16.end")+0.35,55.0),2),60]
music=dict(direction="Tek parça, kesintisiz, özgün orkestral müzik (bu depoda sentezlenir; kayıt ya da hazır müzik değildir). Re minör. Sokakta arp ve çellolarla sade açılır; tarihsel gerçekte yaylılar ve kornolar ağırbaşlıdır; 'varsayım' sözüyle timpani ve yaylı ostinatosu girer, kornolar ezgiyi taşır; senatoda hafifler; 'ama' ile koyulaşır; gün batımında Re majöre açılır. Bölüm sınırlarında yeniden başlamaz; anlatıcı konuşurken geri çekilir.",sections=[
 sec("sokak",m[0],m[1],[Dm,Bb,F,C],4,0.42,["celli","harp","air"]),
 sec("tarih",m[1],m[2],[Dm,Gm,Bb,A],4,0.5,["strings","celli","horns"]),
 sec("varsayım",m[2],m[3],[Dm,Bb,F,C],4,0.8,["strings","celli","ostinato","horns","timpani"],[[0,"D4",1],[1,"F4",1],[2,"A4",1],[3,"G4",0.5],[3.5,"E4",0.5]]),
 sec("raylar",m[3],m[4],[Dm,F,C,Gm],4,0.72,["strings","celli","ostinato","harp"]),
 sec("senato",m[4],m[5],[Bb,C,Dm,Dm],4,0.5,["strings","celli","harp"]),
 sec("gölge",m[5],m[6],[Gm,Dm,Gm,A],4,0.48,["celli","strings","timpani"]),
 sec("gün batımı",m[6],m[7],[Bb,C,D],3,0.7,["strings","celli","horns","harp"],[[0,"D4",1],[1,"E4",1],[2,"F#4",1]]),
 sec("imza",m[7],m[8],[D],1,0.55,["strings","celli","horns","timpani"]),
])
sfx=[
 dict(at=0.05,type="impact",gain=0.4,note="Açılış vuruşu: ilk kareyle birlikte."),
 dict(at="@n03-0.3",type="shimmer",gain=0.3,duration=2.0,note="Odak Kolezyum'a kayar; soru sorulur."),
 dict(at="@n04-0.7",type="whoosh",gain=0.3,duration=1.6,note="Sokaktan havaya yükseliş."),
 dict(at=14.2,type="shimmer",gain=0.22,duration=2.4,note="Ses köprüsü: 15. saniyenin üzerinden sürer."),
 dict(at=44.3,type="rumble",gain=0.24,duration=2.6,note="Ses köprüsü: 45. saniyenin üzerinden sürer."),
 dict(at="@n06-1.5",type="riser",gain=0.4,duration=1.8,note="Varsayıma geçiş hazırlanır."),
 dict(at="@n06+0.1",type="impact",gain=0.35,note="'Buradan sonrası varsayım': antik Kolezyum modern şehre dönüşür."),
 dict(at="@n08-0.6",type="whoosh",gain=0.34,duration=1.5,note="Raylara geçiş."),
 dict(at="@n09-0.4",type="whoosh",gain=0.24,duration=1.3,note="Kemerlerin altından geçen tren için hava sesi."),
 dict(at="@n13-0.9",type="rumble",gain=0.35,duration=2.6,note="'Ama': ışık kapanır."),
 dict(at="@n15-0.8",type="shimmer",gain=0.4,duration=2.6,note="Gün batımına açılış."),
 dict(at="@n16.end+0.35",type="impact",gain=0.32,note="Kapanış başlığı."),
]

ALL=[s["id"] for s in scenes]
TITLES={c['id']:c['title'] for c in [json.load(open(f'{ROOT}/studio/assets/plates/{s["n"]}.json')) for s in SHOTS]}
def used(nm):
    a=at(nm)['_a']; return [sc['id'] for sc in scenes if sc['from']-0.6<=a<sc['to']][-1:]
assets=[dict(id=f"a-{s['n']}",kind="generated",title=TITLES[s['n']],files=[f"public/studio/plates/{s['n']}.jpg",f"public/studio/plates/{s['n']}-depth.png",f"studio/assets/plates/{s['n']}.json"],
   origin="Kanal sahibinin yüklediği yapay zekâ üretimi kolajın tek paneli; kolajın tamamı filmde görünmez. Panel kesildi, Real-ESRGAN x4plus ile dört kat büyütüldü (ayrıntı yeniden üretilmiştir), Depth Anything V2 Small ile derinlik haritası çıkarıldı. Fotoğraf değildir; derinlik haritasıyla hareket ettirilen bir görseldir, video değildir.",
   licence="Görsel kanal sahibinden gelir; kullanım hakkı onun beyanına dayanır. Real-ESRGAN: BSD-3-Clause. Depth Anything V2 Small: Apache-2.0.",depictsHypothetical=True,usedIn=used(s['n'])) for s in SHOTS]+[
 dict(id="a-air",kind="procedural",title="Pus, ışık hüzmeleri, toz, kuş sürüsü, kumaş ve su hareketi",files=["src/studio/film/overlays/media.tsx"],origin="Bu depoda yazılan canlandırma katmanları. Görsellerdeki insanlar ve araçlar hareket etmez.",licence="Özgün; üçüncü taraf içerik yok.",usedIn=ALL),
 dict(id="a-font",kind="font",title="Inter Variable",files=["public/fonts/InterVariable.woff2"],origin="rsms/inter",licence="SIL Open Font License 1.1",url="https://github.com/rsms/inter",usedIn=ALL),
 dict(id="a-voice",kind="voice",title="Anlatım kaydı: Atakan (ElevenLabs)",files=[RECORDING],origin="Kanal sahibinin ElevenLabs hesabında ürettiği ve bu film için verdiği tek parça kayıt. Stüdyoda üretilmez. Olduğu gibi kullanılır: süzgeç, hız değişikliği ya da cümle bazında seviye ayarı yoktur; yalnızca paragraf aralarındaki sessizliklerden bölünür.",licence="ElevenLabs ses kütüphanesi sesi. Yayın hakkı kanal sahibinin ElevenLabs planına bağlıdır (ücretsiz planda ticari kullanım yoktur); bu depoda doğrulanmadı, kanal sahibinin beyanına dayanır.",url="https://elevenlabs.io/terms-of-use",usedIn=ALL),
 dict(id="a-score",kind="music",title="Özgün orkestral film müziği ve ses efektleri",files=["scripts/studio/score.ts","scripts/lib/synth.mjs"],origin="Bu depoda sentezlenir (yaylılar, kornolar, timpani ve arp toplamalı sentezle üretilir); kayıt, örnek ses ya da hazır müzik kullanılmaz.",licence="Özgün; üçüncü taraf içerik yok.",usedIn=ALL),
]

old=json.load(open(f'{ROOT}/studio/productions/ep-002-manyetik-kalkan-v2/plan.json'))
vb=dict(old['visualBible'])
vb.update(
 realism="Fotogerçekçi sinematik belgesel görünümü. Bütün sahneler kanal sahibinin verdiği yapay zekâ üretimi görsellerden gelir ve ekranda 'CANLANDIRMA · yapay zekâ görseli' diye etiketlenir. Çizgi film, ikon, vektör grafik yoktur.",
 cinematography="Her görüntü derinlik haritasıyla hareket ettirilen bir katmandır: kamera ileri gider, yana kayar, yükselir; yakın nesneler uzaktakilerden farklı hareket eder. Yalnızca yakınlaştırma kullanılmaz. Geçişler yavaş çözülmedir ve bir nedene bağlıdır (yükseliş, Kolezyum eşleşmesi, ışık değişimi).",
 lens="Sokakta ve salonda sığ alan derinliği (ön ya da arka yumuşak); havadan görüntülerde her şey net.",
 lighting="Sıcak Akdeniz güneşi; 'ama' bölümünde kapalı gökyüzü, kapanışta gün batımı. Işık hüzmeleri ve pus derinliğe göre çizilir.",
 grade="Mermer beyazı, kiremit, koyu kırmızı sancaklar ve altın. Vurgu rengi serinin amber tonudur. Bütün katmanlar aynı gren ve vinyetten geçer.",
 atmosphere="Görkemli ama sakin; kapanışta düşündüren bir durgunluk.",
 motionLanguage="İleri gidiş = içine girmek; yükseliş = büyük resim; yana kayış = gözlem; geri çekilme = mesafe almak. İnsanlar ve araçlar hareket etmez: hareket kameradan, derinlikten, gökyüzünden, pustan, tozdan, kumaştan ve sudan gelir.",
 characters=[dict(id="crowd",design="Kalabalıklar arkadan ya da uzaktan görünür; tanınabilir kişi yoktur.")],
 locations=[dict(id="rome-ancient",name="Antik Roma",properties="Mermer sütunlar, kırmızı sancaklar, kiremit çatılar, Kolezyum."),
            dict(id="rome-alt",name="Alternatif modern Roma",properties="Aynı yapılar; çevrelerinde tramvay, tren, geniş caddeler ve cam kuleler. Varsayımsaldır.")],
 rules=["Yapay zekâ görselleri ekranda etiketlenir; gerçek fotoğraf ya da belgesel görüntüsü gibi sunulmaz.",
        "Tarihsel gerçek (476, 1453) ile varsayım ekranda ayrı etiketlenir.",
        "Kolajların tamamı ekrana gelmez; her panel ayrı kullanılır.",
        "İnsanların ya da araçların yürüdüğü, ilerlediği izlenimi veren sahte hareket eklenmez.",
        "Vurgu rengi yalnızca anlam taşıyan öğelerde kullanılır."],
 consistency="Görseller farklı yapay zekâ üretimlerinden geldiği için aynı yapı sahneden sahneye birebir aynı değildir (örneğin Kolezyum'un çevresi). Ortak ışık, renk düzeni, pus, gren ve yazı düzeni bunları tek filmde tutar. Üretken video modeli kullanılmadı.",
)
caption=("Roma İmparatorluğu hiç yıkılmasaydı, bugün nasıl bir dünyada yaşardık? 🏛️\n\n"
"Tarihsel gerçek: Batı Roma'nın sonu 476 kabul edilir; Doğu Roma 1453'te İstanbul'un fethiyle sona erdi. Gerisi bir düşünce deneyi: belki Kolezyum'un çevresinde cam kuleler yükselir, Roma yolları tren hatlarına dönüşür, Latince yaşayan bir dünya dili olurdu.\n\n"
"Ama süren bir imparatorluk, daha özgür bir dünya demek değil. Roma aynı zamanda köleliğin ve fetihlerin imparatorluğuydu.\n\n"
"Sence en çok ne değişirdi? Yorumlara yaz. 👇\n\n"
"Görüntüler yapay zekâ ile üretilmiş canlandırmalardır; gerçek fotoğraf değildir.\n"
"Kaynaklar: EBSCO Research Starters, World History Encyclopedia, University of Georgia, Scheidel (Journal of Roman Studies, 2005).")
plan=dict(version=1,standard=2,id=PID,series=dict(name="YA ŞÖYLE OLSAYDI?",episode=2),
 topic=dict(id="t-132",category="Tarih",question="Roma İmparatorluğu hiç yıkılmasaydı?"),
 format=dict(width=1080,height=1920,fps=30,durationSeconds=60,renderSegments=4),
 research=dict(notes=[
  "476 bir 'yıkılış günü' değil, geleneksel bir tarihtir: Batı'da imparatorluk on yıllardır çözülüyordu. Bu yüzden anlatımda 'kabul edilir' denir.",
  "Doğu Roma'ya bugün çoğunlukla Bizans denir; kendilerini Romalı sayarlardı. 1453, Konstantinopolis'in (İstanbul) fethidir.",
  "476 ve 1453 dışındaki her şey varsayımdır ve anlatımda 'belki', '-ebilirdi' ile söylenir; ekranda 'VARSAYIMSAL SENARYO' etiketi görünür.",
  "Roman dilleri Latinceden doğdu (gerçek); imparatorluk sürseydi doğmayacakları ise varsayımdır: diller tek bir devlet içinde de değişir.",
  "Kölelik ve fetih Roma tarihinin belgelenmiş parçasıdır; film bunu imparatorluğu yüceltmemek için söyler.",
  "Kaynaklar arama sonuçları üzerinden doğrulandı (30 Aralık 2026). Wikipedia yalnızca Senato'nun 476'dan sonraki varlığı için, ikincil kaynak olarak kullanıldı.",
  "Seslendirme metni kanal sahibinin ElevenLabs'te kaydettiği metindir; ses hızlandırılmaz, yavaşlatılmaz.",
 ],sources=sources,facts=facts,inferences=inferences),
 script=dict(logline="Roma hiç yıkılmasaydı? İki kesin tarih, sonra bir düşünce deneyi: modern bir Roma nasıl görünürdü - ve bu gerçekten daha iyi bir dünya olur muydu?",
  arc="Yedi sahne, tek zaman çizelgesi. 1) Sokak: kalabalığın içinde yürüyüş ve soru. 2) Tarihsel gerçek: 476 ve 1453. 3) Varsayım başlar: antik Kolezyum modern şehre dönüşür. 4) Ulaşım: Roma yollarından tren hatlarına. 5) Senato ve Latince. 6) Madalyonun öbür yüzü: kölelik ve fetih. 7) Gün batımı ve kapanış sorusu."),
 narration=narration,visualBible=vb,
 world=dict(stage="none",ringSeed="roma",camera=dict(takes=[dict(frame="earth",keys=[dict(t=0,lat=41.9,lon=12.5,alt=3,look={"lat":0,"lon":0,"alt":0},fov=40)])]),tracks=dict(
  sunLat=[[0,10]],sunLon=[[0,40]],ringInner=[[0,1.25]],ringOuter=[[0,2.35]],ringOpacity=[[0,0]],skin=[[0,0]],air=[[0,1]],scaleHeight=[[0,0.003]],exposure=[[0,0.6]],nightLights=[[0,1]],clouds=[[0,1]],
  stars=[[0,1]],warmth=[[0,0]],contrast=[[0,1]],saturation=[[0,1]],moonLat=[[0,0]],moonLon=[[0,0]],moonDistance=[[0,60]],moonRadius=[[0,0]])),
 scenes=scenes,overlays=overlays,music=music,sfx=sfx,assets=assets,
 continuity=dict(rules=[
  "15, 30 ve 45. saniyeler render parçası sınırıdır; bu anlarda açılış, kapanış, logo, kararma ya da görüntü değişimi yoktur.",
  "Müzik, anlatım ve altyazı tek zaman çizelgesindedir; hiçbiri parça başında yeniden başlamaz.",
  "Bir görüntüden ötekine yalnızca yavaş çözülmeyle geçilir; iki görüntünün kamera hareketi aynı yönde sürer.",
  "Renk düzeni, gren ve yazı konumları film boyunca aynıdır.",
  "Görüntü, seslendirmenin ölçülen zamanlarına göre yerleştirilir; ses görüntüye uydurulmaz."],
  limits=old['continuity']['limits']),
 publish=dict(coverAt=round(at("roma-modern-2")['_in']+1.6,2),coverTitle=["Roma","İmparatorluğu","hiç","yıkılmasaydı?"],coverAccent=3,caption=caption,
  hashtags=["#yaşöyleolsaydı","#tarih","#roma","#romaimparatorluğu","#alternatiftarih","#bizans","#istanbul","#belgesel","#merakedilenler","#bilgi","#keşfet"]),
)
json.dump(plan,open(f'{DIR}/plan.src.json','w'),ensure_ascii=False,indent=2)
print('ok; shots:',[(s['n'].replace('roma-',''),s['_a']) for s in SHOTS]); print('music',m)

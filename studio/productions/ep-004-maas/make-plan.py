#!/usr/bin/env python3
"""Writes the authoring plan (plan.src.json) of the equal-salary film.

    python3 studio/productions/ep-004-maas/make-plan.py

Order of work: make-plan.py -> narrate.py -> make-plan.py -> conform.ts ->
produce.ts. The narration is the owner's recording; its text below is what
the recording says. Picture times are cues into the measured narration."""
import json, os, re, sys
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','..'))
PID='ep-004-maas'
DIR=f'{ROOT}/studio/productions/{PID}'

# ---------------------------------------------------------------- narration
# Paragraph starts on the film clock. The recording runs 56.35 s; the pauses
# between its paragraphs are opened by 0.7 s in all, so that the last word
# ends near 57.5 s. Nothing inside a paragraph is moved.
# Where each paragraph of the recording starts in the film. The fifth starts a
# quarter second later than its neighbours' spacing would suggest, so that the
# 45 s render boundary falls inside a word and not on the pause after it.
AT=[0.5,7.66,14.56,24.92,32.9,40.72,50.78]
def L(id,p,pages,emphasis,claim,basis,scene,spoken=None):
    d=dict(id=id,at=AT[p],scene=scene,pages=pages,emphasis=emphasis,claim=claim,basis=basis)
    if spoken: d['spoken']=spoken
    return d
# The lines follow the narrator's own pauses: the recording is cut only there.
lines=[
 L("n01",0,["Bir cerrah,","bir inşaat işçisi","ve bir şirket yöneticisi."],["cerrah,","işçisi","yöneticisi."],"question",[],"s1-acilis"),
 L("n02",0,["Üçü de aynı maaşı","alsaydı ne olurdu?"],["aynı"],"question",[],"s1-acilis"),
 L("n03",1,["Ay sonunu zor getiren","aileler belki","nefes alırdı."],["nefes"],"hypothetical",["i-relief"],"s2-esitlik"),
 L("n04",1,["Ama fiyatlar da","değişir miydi?"],["fiyatlar"],"question",["i-prices"],"s2-esitlik"),
 L("n05",1,["Bunu kimse bilemez."],["bilemez."],"hypothetical",["i-prices"],"s2-esitlik"),
 L("n06",2,["Bir hekim altı yıl okur,","yıllarca nöbet tutar."],["altı"],"fact",["f-med"],"s3-egitim"),
 L("n07",2,["Maaş aynı olsa","bu yolu daha az kişi mi","seçerdi?"],["az"],"question",["i-talent","f-kibbutz"],"s3-egitim"),
 L("n08",2,["Belki.","Ama insan mesleğini","yalnız para için seçmez."],["Belki.","yalnız"],"hypothesis",["i-talent","i-motive","f-motive"],"s3-egitim"),
 L("n09",3,["Peki ağır ve tehlikeli","işleri kim yapardı?"],["kim"],"question",["f-smith"],"s4-zor"),
 L("n10",3,["Belki para yerine","koşullar değişirdi:"],["koşullar"],"hypothetical",["i-conditions"],"s4-zor"),
 L("n11",3,["daha kısa mesai,","daha güvenli iş."],["kısa","güvenli"],"hypothetical",["i-conditions"],"s4-zor"),
 L("n12",4,["Risk alıp iş kuranlar,","yıllarını bir buluşa","verenler ne yapardı?"],["Risk","buluşa"],"question",["i-risk"],"s5-girisim"),
 L("n13",4,["Kimi vazgeçerdi."],["vazgeçerdi."],"hypothetical",["i-risk"],"s5-girisim"),
 L("n14",4,["Kimi merakı için","sürdürürdü."],["merakı"],"hypothetical",["i-risk","f-motive"],"s5-girisim"),
 L("n15",5,["Üstelik maaş,","servet değildir."],["servet"],"fact",["f-wealth"],"s6-servet"),
 L("n16",5,["Biri kendi evinde oturur,","öbürü kira öder."],["kira"],"hypothetical",["i-wealth"],"s6-servet"),
 L("n17",5,["Birine miras kalır,","öbürüne kalmaz."],["miras"],"hypothetical",["i-wealth"],"s6-servet"),
 L("n18",5,["Maaşı eşitlemek","bu farkı silmez."],["silmez."],"hypothesis",["i-wealth","f-wealth"],"s6-servet"),
 L("n19",6,["Adalet, herkesin","aynı parayı","kazanması mı?"],["Adalet,","aynı"],"question",[],"s7-final"),
 L("n20",6,["Yoksa herkesin","emeğinin ve sorumluluğunun","karşılığını alması mı?"],["karşılığını"],"question",[],"s7-final"),
]
RECORDING=f"studio/productions/{PID}/anlatim.mp3"
narration=dict(language="tr",voice="elevenlabs-atakan",recording=RECORDING,
 direction="Kalıcı anlatıcı: ElevenLabs'teki Atakan sesi; kayıt kanal sahibinden gelir ve olduğu gibi kullanılır. Tok, doğal, güven veren belgesel anlatımı. Sorular gerçekten soru gibi, varsayım cümleleri kesinlik tonu olmadan okunur; hiçbir görüş savunulmaz.",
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
 S("oecd-sag2024","Society at a Glance 2024: Income and wealth inequalities","OECD","https://www.oecd.org/en/publications/2024/06/society-at-a-glance-2024_08001b73/full-report/income-and-wealth-inequalities_7ac4178f.html","OECD"),
 S("abramitzky-2008","The Limits of Equality: Insights from the Israeli Kibbutz (Quarterly Journal of Economics 123(3), 1111-1159)","Ran Abramitzky; Oxford University Press","https://econpapers.repec.org/RePEc:oup:qjecon:v:123:y:2008:i:3:p:1111-1159.","Abramitzky 2008"),
 S("smith-wn","An Inquiry into the Nature and Causes of the Wealth of Nations, Book I, Chapter 10","Adam Smith (1776); Econlib","https://www.econlib.org/library/Smith/smWN.html?chapter_num=13","Adam Smith"),
 S("rg-tip","Tıp fakültesi eğitim-öğretim ve sınav yönetmelikleri","T.C. Resmî Gazete","https://www.resmigazete.gov.tr/eskiler/2020/09/20200912-5.htm","Resmî Gazete"),
 S("goel-2018","What motivates medical students to select medical studies: a systematic literature review (BMC Medical Education 18:16)","Goel, Angeli, Dhirar, Singla, Ruwaard","https://pmc.ncbi.nlm.nih.gov/articles/PMC5772649","Goel ve ark. 2018"),
]
facts=[
 dict(id="f-med",text="Türkiye'de tıp doktorluğu eğitimi altı yıldır (üniversite yönetmeliklerinde normal süre altı, azami süre dokuz yıl). Uzmanlık eğitimi bunun üzerine gelir; dallara göre süresi bu çalışmada doğrulanmadı, bu yüzden filmde yalnızca 'altı yıl' ve 'yıllarca nöbet' denir.",sourceIds=["rg-tip"]),
 dict(id="f-wealth",text="Servet, gelirden daha eşitsiz dağılır: OECD ülkeleri ortalamasında servet dağılımının en üst yüzde 10'undaki haneler toplam hane servetinin yüzde 52'sine sahiptir. Maaş bir gelir akımıdır; servet ise birikmiş varlıktır (konut, miras, birikim).",sourceIds=["oecd-sag2024"]),
 dict(id="f-kibbutz",text="Gelirin eşit paylaşıldığı İsrail kibbutzlarında ayrılma olasılığı en yüksek olanlar en üretken üyelerdi ('beyin göçü'); topluluğun serveti ayrılmayı azaltan bir etkendi.",sourceIds=["abramitzky-2008"]),
 dict(id="f-smith",text="Adam Smith'e göre ücretler işin kolaylığına ya da zorluğuna, temizliğine ya da kirliliğine göre değişir: zor, kirli ve riskli iş, çalışan bulabilmek için daha fazla ödemek zorundadır (bugünkü adıyla telafi edici ücret farkı).",sourceIds=["smith-wn"]),
 dict(id="f-motive",text="Tıp öğrencilerinin meslek seçimi üzerine sistematik derleme üç grup neden bulur: bilimsel (bilime ve tıbba ilgi), toplumsal (saygınlık, iş ve gelir güvencesi) ve insani (başkalarına yardım). Ağırlıkları ülkenin gelir düzeyine göre değişir.",sourceIds=["goel-2018"]),
]
inferences=[
 dict(id="i-relief",text="Herkes aynı maaşı alsa, ay sonunu zor getiren ailelerin geliri artabilir ve ücret eşitsizliği azalabilirdi.",basis="Tanım gereği ücret farkı kapanır; ailelerin 'nefes alması' varsayımdır ('belki')."),
 dict(id="i-prices",text="Fiyatların ve yaşam maliyetinin nasıl değişeceği bilinemez.",basis="Film bir öngörüde bulunmaz; soruyu sorar ve cevabın belirsiz olduğunu söyler."),
 dict(id="i-talent",text="Uzun eğitim ve ağır sorumluluk isteyen meslekleri daha az kişi seçebilirdi.",basis="f-kibbutz: eşit paylaşımda en üretken üyelerin ayrılma eğilimi belgelenmiştir. Bir ülkenin tamamına genellemek varsayımdır; anlatımda soru olarak sorulur ve 'belki' denir."),
 dict(id="i-motive",text="İnsanlar mesleklerini yalnızca para için seçmez.",basis="f-motive: bilim merakı ve başkalarına yardım, gelir güvencesiyle birlikte sayılan nedenlerdir."),
 dict(id="i-conditions",text="Ağır ve tehlikeli işler için ücret yerine koşullar değişebilirdi: daha kısa mesai, daha güvenli iş, ek haklar.",basis="f-smith: zor işin bir karşılığı olması gerekir. Karşılığın ücret dışı olabileceği bir olasılıktır ('belki')."),
 dict(id="i-risk",text="Risk alan girişimcilerin ve araştırmacıların bir kısmı vazgeçebilir, bir kısmı merakı için sürdürebilirdi.",basis="Varsayım. Girişimcinin geliri maaş değil kâr ya da zarardır; bu ayrım ekranda yazılır. f-motive merak ve fayda gibi para dışı nedenleri destekler."),
 dict(id="i-wealth",text="Maaşları eşitlemek servet, mülkiyet ve miras farklarını kendiliğinden ortadan kaldırmaz.",basis="f-wealth: maaş gelirdir, servet birikmiş varlıktır ve gelirden daha eşitsiz dağılır. Ev sahibi/kiracı ve miras örnekleri temsilîdir."),
]

# ------------------------------------------------------------------- picture
CFG=lambda n: json.load(open(f'{ROOT}/studio/assets/clips/maas-{n}.json'))
FLAT=dict(contrast=1.16,saturation=1.28,brightness=1.03)
# (clip, cut-in cue, slow push or drift). Hard cuts, each on a word.
SHOTS=[
 dict(n="cerrah",at=0,scale=[1.0,1.05]),
 dict(n="ekip",at="@n01:inşaat-0.23",scale=[1.04,1.0]),
 dict(n="yonetici",at="@n01:ve-0.07",scale=[1.0,1.05]),
 dict(n="uclu",at="@n02-0.26"),
 dict(n="kasa",at="@n03-0.3",scale=[1.0,1.04]),
 dict(n="baba",at="@n03:aileler-0.08",scale=[1.04,1.0]),
 dict(n="market",at="@n04-0.2"),
 dict(n="sofra",at="@n05-0.19",scale=[1.02,1.07]),
 dict(n="ogrenciler",at="@n06-0.3",scale=[1.0,1.05]),
 dict(n="saat",at="@n06:yıllarca-0.2"),
 dict(n="not",at="@n07-0.25",scale=[1.0,1.06]),
 dict(n="hekim",at="@n08-0.2",scale=[1.0,1.07]),
 dict(n="vinc",at="@n09-0.3",scale=[1.06,1.0]),
 dict(n="kesim",at="@n09:işleri-0.16"),
 dict(n="dikis",at="@n10-0.19",scale=[1.0,1.06]),
 dict(n="supurge",at="@n11+0.15"),
 dict(n="baret",at="@n11:güvenli-0.35",scale=[1.0,1.04]),
 dict(n="terzi",at="@n12-0.3",scale=[1.0,1.04]),
 dict(n="lab",at="@n12:yıllarını-0.14",scale=[1.0,1.05]),
 dict(n="klavye",at="@n13-0.25",**FLAT),
 dict(n="mikroskop",at="@n14-0.2",scale=[1.0,1.06]),
 dict(n="para",at="@n15-0.3",scale=[1.0,1.05]),
 dict(n="ev",at="@n16-0.25",scale=[1.0,1.08],y=[-14,10]),
 dict(n="bloklar",at="@n16:öbürü-0.2"),
 dict(n="anahtar",at="@n17-0.1",scale=[1.0,1.05]),
 dict(n="odeme",at="@n17:öbürüne-0.14"),
 dict(n="ikili",at="@n18-0.2"),
 dict(n="yuz-isci",at="@n19-0.26",scale=[1.0,1.04]),
 dict(n="yuz-yonetici",at="@n19:aynı-0.11",scale=[1.0,1.04]),
 dict(n="yuz-ogrenci",at="@n20-0.15",scale=[1.0,1.04]),
 dict(n="yuz-isci-kadin",at="@n20:emeğinin-0.07",scale=[1.0,1.04]),
 dict(n="yuz-cerrah",at="@n20:karşılığını-0.06",scale=[1.0,1.05]),
 dict(n="gecit",at="@n20.end+0.15",scale=[1.03,1.0]),
]
clips=[]
for i,s in enumerate(SHOTS):
    a=T(s['at']); b=T(SHOTS[i+1]['at']) if i+1<len(SHOTS) else 60
    for edge_ in (15,30,45):
        assert abs(a-edge_)>=0.3, f"{s['n']} cuts in at {a}, on a render boundary"
    have=CFG(s['n'])['duration']
    assert b-a<=have+0.001, f"clip maas-{s['n']} is {have} s but is on screen for {b-a:.2f} s"
    s['_a'],s['_b']=a,b
    o=dict(type="clip",**{"from":a,"to":b},file=f"studio/clips/maas-{s['n']}.mp4",startAt=0,opacity=[[a,1]],
      scale=[[a,s.get('scale',[1,1])[0]],[b,s.get('scale',[1,1])[1]]],x=[[a,0]],y=[[a,s.get('y',[0,0])[0]],[b,s.get('y',[0,0])[1]]],
      brightness=s.get('brightness',1.0),contrast=s.get('contrast',1.04),saturation=s.get('saturation',1.0))
    clips.append(o)
at=lambda n: next(s for s in SHOTS if s['n']==n)['_a']

SCENES=[("s1-acilis","cerrah","kasa","hook","Üç meslek, tek maaş","Soruyu üç insanla sormak: cerrah, inşaat işçisi, yönetici; sonra üçüne de aynı bildirim.","Ameliyatta bir cerrah; yüksek bir döşemede beton döken ekip; ofisinde takım elbiseli bir yönetici. Sonra ekran üç şeride bölünür ve üç şeride aynı anda aynı maaş bildirimi düşer.","Üç hızlı kesme, her biri anlatıcının saydığı mesleğin üzerinde; ardından üçlü bölünmüş ekran. Bildirim kartları filmin çizdiği katmandır.",dict(type="opening",motivation="Film logosuz, doğrudan ameliyathanede başlar.")),
 ("s2-esitlik","kasa","ogrenciler","premise","Eşitliğin olumlu yanı","Dar gelirli bir aile için ne değişebileceğini ve neyin belirsiz kaldığını göstermek.","Kasada kartla ödeme; küçük çocuğunu besleyen bir baba; market arabasının içinden reyonlar; tepeden bir kahvaltı sofrası.","Makro yakın plan (kart ve tuşlar), göz hizasında omuz çekimi, arabadan birinci kişi bakışı, tepeden sofra.",dict(type="cut",motivation="Bildirimden paraya: maaş hesaba düşer, kasada harcanır.",sound="lCut")),
 ("s3-egitim","ogrenciler","vinc","explanation","Eğitim ve sorumluluk","Uzun eğitimin ve sorumluluğun karşılığını sorgulamak; para dışı nedenleri de söylemek.","Yan yana ders çalışan öğrenciler; duvar saati; kâğıda not alan bir el; hasta dosyasına yazan maskeli bir hekim.","Öğrencilere yavaş yaklaşma; saatte sabit yakın plan; yazan elde makro; hekimde omuz hizası.",dict(type="matchCut",motivation="Sofradan masaya: tepeden görülen sofranın ardından ders masası.",sound="bridge")),
 ("s4-zor","vinc","terzi","consequences","Zor işleri kim yapar?","Ağır ve tehlikeli işlerin karşılığını ve ücret dışı seçenekleri göstermek.","Tepeden bir şantiye ve kule vinç; çelik kesiminde kıvılcımlar; dikiş makinesinde çalışan bir fabrika işçisi; sokağı süpüren bir adam; baretli işçiler.","Tepeden kuş bakışı; kıvılcımlarda çok yakın plan; makinede yakın plan; sokakta uzun odak; işçilerde üst açı.",dict(type="cut",motivation="'Peki' sözüyle hastaneden şantiyeye.",sound="jCut")),
 ("s5-girisim","terzi","para","consequences","Girişim ve merak","Risk alanların ve araştırmacıların motivasyonunu iki yönüyle göstermek.","Atölyesinde kalıp çizen bir terzi; laboratuvarda cam düzeneğin başında bir teknisyen; kod yazan eller; mikroskop altında bir numune.","Terzide geniş plan; laboratuvarda omuz hizası; klavyede yakın plan; mikroskopta makro.",dict(type="cut",motivation="Fabrikadan atölyeye: başkasının işinden kendi işine.")),
 ("s6-servet","para","yuz-isci","insight","Maaş servet değildir","Maaş eşitliğinin servet ve mülkiyet farkını silmediğini göstermek.","Para sayan eller; müstakil bir ev; toplu konut blokları; el değiştiren bir anahtar; el değiştiren para. Sonra ekran ikiye bölünür: üstte ev, altta bloklar; ikisine de aynı bildirim.","Paralel kurgu: 'biri' ve 'öbürü' sözlerinde karşılıklı kesmeler, sonunda ikili bölünmüş ekran.",dict(type="cut",motivation="'Üstelik' sözüyle laboratuvardan paraya.",sound="bridge")),
 ("s7-final","yuz-isci",None,"question","Adalet hangisi?","Baştaki insanlara dönmek ve soruyu izleyiciye bırakmak.","İşçiler, yönetici, öğrenci, fabrika işçisi ve cerrah yakın planda; sonra bir yaya geçidinde kalabalık.","Beş yakın plan, her biri sorunun bir sözünde; müzik çekilir. Son görüntüde kalabalığa yukarıdan bakış.",dict(type="cut",motivation="Soruyla birlikte nesnelerden yüzlere.",sound="lCut")),
]
scenes=[]
for sid,a,b,role,title,purpose,shot,motion,tin in SCENES:
    scenes.append(dict(id=sid,**{"from":at(a),"to":60 if b is None else at(b)},role=role,title=title,purpose=purpose,shot=shot,motion=motion,transitionIn=tin,medium="footage"))

BANK=dict(app="Banka · varsayım",title="Maaş ödemesi",body="Hesabınıza 50.000 TL yatırıldı.",when="şimdi",x=90,width=900,size=0.8)
n=lambda c: T(c)
overlays=clips+[
 {"type":"provenance","from":0.9,"to":at("gecit"),"kind":"real","text":"stok görüntü · temsilî"},
 {"type":"hookTitle","from":0.25,"to":n("@n01:ve+0.2"),"lines":["Bölüm 04","Ekonomi"],"emphasis":"Ekonomi","y":392},
 {"type":"notice","from":n("@n02:aynı-0.05"),"to":at("kasa"),"y":385,**BANK},
 {"type":"notice","from":n("@n02:aynı-0.05"),"to":at("kasa"),"y":615,**BANK},
 {"type":"notice","from":n("@n02:aynı-0.05"),"to":at("kasa"),"y":942,**BANK},
 {"type":"locationTag","from":"@n06+0.1","to":"@n06:yıllarca-0.25","title":"TIP FAKÜLTESİ","detail":"ALTI YIL","detailSize":34,"backing":True,"y":452},
 {"type":"locationTag","from":"@n11+0.25","to":"@n11.end+0.2","title":"PARA YERİNE KOŞULLAR","detail":"KISA MESAİ · GÜVENLİ İŞ · EK HAKLAR","detailSize":36,"backing":True,"y":452},
 {"type":"locationTag","from":"@n12:yıllarını","to":"@n12.end+0.1","title":"GİRİŞİM GELİRİ MAAŞ DEĞİLDİR","detail":"KÂR DA OLABİLİR, ZARAR DA","detailSize":36,"backing":True,"y":452},
 {"type":"locationTag","from":"@n15+0.25","to":"@n16-0.3","title":"OECD ORTALAMASI","detail":"EN ZENGİN %10: SERVETİN %52'Sİ","detailSize":36,"backing":True,"y":452},
 {"type":"notice","from":n("@n18+0.15"),"to":at("yuz-isci"),"y":385,**BANK},
 {"type":"notice","from":n("@n18+0.15"),"to":at("yuz-isci"),"y":905,**BANK},
 {"type":"endCard","from":round(at("gecit")+0.1,2),"to":60,"lines":["Sizce","hangisi adil?"],"emphasis":"adil?","signatureAt":round(at("gecit")+1.2,2),"y":1010},
 {"type":"veil","from":59.7,"to":60,"kind":"black","peak":60,"strength":1},
]

# --------------------------------------------------------------------- music
# One tempo for the whole film: bars of 2.4 s (100 BPM), twenty-five of them.
# Sections change on bar lines; none of them falls on 15, 30 or 45 s.
Am=["A1","E2","A2","C3"];F=["F1","C2","F2","A2"];C=["C2","G2","C3","E3"];G=["G1","D2","G2","B2"];Dm=["D2","A2","D3","F3"];Em=["E2","B2","E3","G3"];E=["E2","B2","E3","G#3"]
BAR=2.4
def sec(name,a,b,chords,intensity,layers,melody=None):
    return dict(**{"from":a,"to":b},name=name,chords=chords,barSeconds=BAR,intensity=intensity,layers=layers,melody=melody or [])
music=dict(direction="Tek parça, kesintisiz, özgün müzik (bu depoda sentezlenir; kayıt ya da hazır müzik değildir). Modern, hafif gerilimli belgesel müziği: La minör, 100 BPM, nabız gibi atan bir bas ve altında yaylılar. Açılışta nabız ve hava; aile sahnesinde ısınır; eğitimde arp ve çellolar; zor işlerde ostinato ile gerilir; servet bölümünde koyulaşır. Son soruda yalnızca ince bir zemin kalır: müzik çekilir, anlatıcı öne çıkar ve soru sessizliğe bırakılır.",sections=[
 sec("açılış",0,7.2,[Am,Am,F],0.55,["pulse","bass","air"]),
 sec("ay sonu",7.2,14.4,[C,G,Am],0.45,["pad","arp","strings"]),
 sec("eğitim",14.4,24.0,[F,C,Dm,Am],0.45,["pad","harp","celli"]),
 sec("zor işler",24.0,31.2,[Am,Em,F],0.65,["pulse","bass","ostinato","celli"]),
 sec("girişim",31.2,40.8,[Dm,Am,F,G],0.6,["arp","pulse","strings"]),
 sec("servet",40.8,50.4,[Am,F,Dm,E],0.6,["strings","celli","bass","pulse"]),
 sec("soru",50.4,60,[Am,F,Am,Am],0.2,["pad","air"]),
])
sfx=[
 dict(at=0.05,type="impact",gain=0.26,note="Açılış vuruşu: ilk kareyle birlikte."),
 dict(at=0.15,type="monitor",gain=1.0,duration=1.5,note="Ameliyathane: hasta monitörü."),
 dict(at=at("ekip"),type="machine",gain=0.55,duration=1.5,note="Şantiye."),
 dict(at="@n02:aynı-0.05",type="notify",gain=1.0,note="Üç telefona aynı anda maaş bildirimi."),
 dict(at="@n02:aynı+0.04",type="notify",gain=0.6,note="İkinci telefon."),
 dict(at="@n02:aynı+0.1",type="notify",gain=0.5,note="Üçüncü telefon."),
 dict(at=at("kasa"),type="crowd",gain=0.6,duration=5.2,note="Market uğultusu."),
 dict(at=round(at("sofra")-0.2,2),type="crowd",gain=0.4,duration=3.6,note="Sofradan çalışma salonuna; 15. saniyenin üzerinden sürer (ses köprüsü)."),
 dict(at=round(at("saat")+0.1,2),type="tick",gain=0.8,note="Duvar saati."),
 dict(at=round(at("saat")+1.1,2),type="tick",gain=0.8,note="Duvar saati."),
 dict(at=round(at("hekim")+0.2,2),type="monitor",gain=0.55,duration=3.4,note="Hastane servisi."),
 dict(at=round(at("vinc")-0.25,2),type="whoosh",gain=0.22,duration=0.9,note="Şantiyeye geçiş."),
 dict(at=at("kesim"),type="machine",gain=1.4,duration=round(at("supurge")-at("kesim")+0.9,2),note="Kesim ve fabrika; 30. saniyenin üzerinden sürer (ses köprüsü)."),
 dict(at=at("supurge"),type="crowd",gain=0.5,duration=2.2,note="Sokak."),
 dict(at=round(at("lab")+0.1,2),type="shimmer",gain=0.2,duration=2.0,note="Laboratuvar."),
 dict(at=round(at("bloklar")-0.1,2),type="crowd",gain=0.7,duration=3.6,note="Site ve şehir uğultusu; 45. saniyenin üzerinden sürer (ses köprüsü)."),
 dict(at="@n18+0.15",type="notify",gain=0.9,note="Aynı bildirim, iki ayrı eve."),
 dict(at=round(at("yuz-isci")+0.05,2),type="impact",gain=0.2,note="Son soru."),
 dict(at=round(at("gecit")-0.1,2),type="crowd",gain=0.7,duration=2.0,note="Yaya geçidindeki kalabalık."),
]

ALL=[s["id"] for s in scenes]
def used(nm):
    a=at(nm); return [sc['id'] for sc in scenes if sc['from']<=a<sc['to']][-1:]
assets=[]
credits=set()
for s in SHOTS:
    c=CFG(s['n']); panes=c.get('panes') or [c]
    for p in panes: credits.add(p['credit'])
    who=", ".join(dict.fromkeys(p['credit'] for p in panes)); ids=", ".join(str(p['pixabayId']) for p in panes)
    assets.append(dict(id=f"a-{s['n']}",kind="video",title=c['title'],files=[f"public/studio/clips/maas-{s['n']}.mp4",f"studio/assets/clips/maas-{s['n']}.json"],
      origin=f"Pixabay stok videosu (no. {ids}; yükleyen: {who}). Gerçek kamera çekimidir; Pixabay'in 'film' türünde ve yapay zekâ üretimi değil diye işaretlediği kliplerden seçildi. Dikey kadraj kesildi ve kısaltıldı; hız değiştirilmedi. Filmde anlatılan durumu temsilen kullanılır: görünen kişilerin gerçek gelirleri ya da görüşleriyle ilgisi yoktur.",
      licence=c["licence"],url=panes[0]['url'],depictsHypothetical=True,usedIn=used(s['n'])))
assets+=[
 dict(id="a-notice",kind="procedural",title="Telefon bildirimi kartı",files=["src/studio/film/overlays/text.tsx"],origin="Bu depoda çizilen katman. Gerçek bir bankanın adı, logosu ya da arayüzü kullanılmaz; 50.000 TL varsayımsal bir örnektir ve kartın üzerinde 'varsayım' yazar.",licence="Özgün; üçüncü taraf içerik yok.",usedIn=["s1-acilis","s6-servet"]),
 dict(id="a-font",kind="font",title="Inter Variable",files=["public/fonts/InterVariable.woff2"],origin="rsms/inter",licence="SIL Open Font License 1.1",url="https://github.com/rsms/inter",usedIn=ALL),
 dict(id="a-voice",kind="voice",title="Anlatım kaydı: Atakan (ElevenLabs)",files=[RECORDING],origin="Kanal sahibinin ElevenLabs hesabında ürettiği ve bu film için verdiği tek parça kayıt. Stüdyoda üretilmez. Olduğu gibi kullanılır: süzgeç, hız değişikliği ya da cümle bazında seviye ayarı yoktur; yalnızca paragraf aralarındaki sessizliklerden bölünür.",licence="ElevenLabs ses kütüphanesi sesi. Yayın hakkı kanal sahibinin ElevenLabs planına bağlıdır (ücretsiz planda ticari kullanım yoktur); bu depoda doğrulanmadı, kanal sahibinin beyanına dayanır.",url="https://elevenlabs.io/terms-of-use",usedIn=ALL),
 dict(id="a-score",kind="music",title="Özgün film müziği ve çevre sesleri",files=["scripts/studio/score.ts","scripts/lib/synth.mjs"],origin="Bu depoda sentezlenir (nabız, bas, yaylılar, arp; bildirim sesi, hasta monitörü, makine, kalabalık ve saat de sentezdir). Kayıt, örnek ses ya da hazır müzik kullanılmaz; kliplerin kendi sesi kullanılmaz.",licence="Özgün; üçüncü taraf içerik yok. Sosyal medyada kullanım için ayrı lisans gerekmez.",usedIn=ALL),
]

old=json.load(open(f'{ROOT}/studio/productions/ep-002-roma/plan.json'))
vb=dict(old['visualBible'])
vb.update(
 realism="Bütün görüntüler gerçek kamera çekimi stok videodur (Pixabay İçerik Lisansı). Yapay zekâ ile üretilmiş görüntü, fotoğraftan canlandırma ya da 3B sahne yoktur. Klipler anlatılan durumu temsil eder ve ekranda 'stok görüntü · temsilî' diye etiketlenir; görünen kişiler anlatılan kişiler değildir.",
 cinematography="Her çekim başka bir ölçek ve açıdır: çok yakın plan, makro, omuz hizası, tepeden bakış, birinci kişi bakışı, bölünmüş ekran. Kesmeler anlatıcının sözlerine oturur. Hareket kliplerin kendisindedir; film yalnızca çok hafif bir yaklaşma ekler.",
 lens="Yakın planlarda sığ alan derinliği; tepeden çekimlerde her şey net.",
 lighting="Kliplerin kendi ışığı: ameliyathanenin soğuk ışığı, şantiyenin gün ışığı, evin sıcak ışığı. Ortak kontrast ve gren hepsini bir filmde tutar.",
 grade="Doğal renkler, hafif kontrast. Düz (log) çekilmiş klipler diğerlerine yaklaştırılır. Vurgu rengi serinin amber tonudur. Bütün katmanlar aynı gren ve vinyetten geçer.",
 atmosphere="Meraklı, dengeli ve sakin; taraf tutmayan bir soru.",
 motionLanguage="Kesme = yeni bir meslek ya da yeni bir düşünce. Bölünmüş ekran = aynı para, farklı hayatlar. Yakın plan = soru izleyiciye dönüyor.",
 characters=[dict(id="people",design="Stok kliplerdeki gerçek insanlar: cerrah, inşaat işçileri, yönetici, öğrenciler, hekim, fabrika işçisi, terzi, teknisyen. Kimse adıyla anılmaz; kimse yoksul, zengin, haklı ya da haksız diye gösterilmez.")],
 locations=[dict(id="work",name="İş yerleri",properties="Ameliyathane, şantiye, ofis, fabrika, atölye, laboratuvar."),dict(id="home",name="Ev ve sokak",properties="Market, sofra, müstakil ev, toplu konut, yaya geçidi. Klipler farklı ülkelerde çekilmiştir; film bir ülkeyi göstermeyi amaçlamaz.")],
 rules=["Stok görüntüler 'stok görüntü · temsilî' diye etiketlenir; belgesel kanıtı gibi sunulmaz.",
        "Telefon bildirimi gerçek bir bankayı taklit etmez; 50.000 TL'nin varsayım olduğu kartta yazar.",
        "Ekonomik sonuçlar kesinlik diliyle söylenmez: sorular soru olarak, olasılıklar 'belki' ile verilir.",
        "Hiçbir görüş savunulmaz; her sahnede iki yön birlikte gösterilir.",
        "Kliplerin hızı değiştirilmez; insanlara sahte hareket eklenmez."],
 consistency="Klipler farklı kameralardan ve ülkelerden gelir. Ortak kontrast, gren, vinyet, yazı düzeni ve tek parça müzik bunları tek filmde tutar. Üretken video ya da görsel modeli kullanılmadı.",
)
caption=("Bir cerrah, bir inşaat işçisi ve bir şirket yöneticisi aynı maaşı alsaydı ne olurdu? 💭\n\n"
"Ay sonunu zor getirenler belki nefes alırdı. Ama fiyatlar ne olurdu? Uzun eğitimi, ağır ve tehlikeli işleri, risk almayı kim seçerdi? Belki para yerine koşullar değişirdi.\n\n"
"Bir de şu var: maaş, servet değildir. OECD ortalamasında en zengin yüzde 10, servetin yarısından fazlasına sahip. Maaşı eşitlemek evi, mirası, birikimi eşitlemez.\n\n"
"Sizce adalet hangisi: herkesin aynı parayı kazanması mı, herkesin emeğinin ve sorumluluğunun karşılığını alması mı? Yorumlara yazın. 👇\n\n"
"Bu bir düşünce deneyidir; öngörü ya da öneri değildir. 50.000 TL varsayımsal bir örnektir. Görüntüler temsilî stok videodur (Pixabay).\n"
"Kaynaklar: OECD Society at a Glance 2024; Abramitzky (2008), Quarterly Journal of Economics; Adam Smith, Milletlerin Zenginliği; Goel ve ark. (2018), BMC Medical Education.")
plan=dict(version=1,standard=2,id=PID,series=dict(name="YA ŞÖYLE OLSAYDI?",episode=4),
 topic=dict(id="ozel-maas",category="Ekonomi",question="Herkes aynı maaşı alsaydı?"),
 format=dict(width=1080,height=1920,fps=30,durationSeconds=60,renderSegments=4),
 research=dict(notes=[
  "Film bir düşünce deneyidir. Ekonomik sonuçların hiçbiri kesin diye söylenmez: sorular soru olarak, olasılıklar 'belki' ile verilir; her sahnede karşı yön de söylenir.",
  "50.000 TL varsayımsal bir örnektir; gerçek bir ücret verisi değildir ve bildirim kartında 'varsayım' yazar.",
  "Kesin olarak söylenen iki şey vardır: tıp eğitimi altı yıldır (Resmî Gazete'deki üniversite yönetmelikleri) ve maaş servet değildir (OECD: servet gelirden daha eşitsiz dağılır; en üst yüzde 10 servetin yüzde 52'sine sahip).",
  "Abramitzky'nin kibbutz çalışması eşit paylaşımda en üretken üyelerin ayrılma eğilimini belgeler; bu, bir ülkenin tamamı için kanıt değildir ve filmde yalnızca sorunun dayanağıdır.",
  "Uzmanlık eğitiminin dallara göre süresi doğrulanmadı; bu yüzden söylenmez.",
  "Kaynaklar arama sonuçları üzerinden doğrulandı (30 Aralık 2026); sayfaların tamamı bu ortamdan açılıp okunamadı.",
  "Görüntüler Pixabay'den alınan gerçek stok videolardır ve farklı ülkelerde çekilmiştir (parada ABD doları, markette Türkçe tabelalar, yaya geçidinde Tokyo). Hiçbiri anlatılan kişileri ya da Türkiye'yi belgelemez; ekranda 'temsilî' yazar.",
  "Pixabay'de amfide ders, hastane koridoru, gece nöbeti, vinç kabininden bakış ve sofrada aile klibi bulunamadı; yerlerine ders çalışan öğrenciler, dosyaya yazan hekim, tepeden şantiye, çocuğunu besleyen baba ve tepeden sofra kullanıldı.",
  "Seslendirme metni, kanal sahibinin ElevenLabs'te kaydettiği ve bu film için verdiği kayıtta söylenen metindir; kayıt yazıya dökülerek satır satır karşılaştırıldı. Ses hızlandırılmadı, yavaşlatılmadı.",
 ],sources=sources,facts=facts,inferences=inferences),
 script=dict(logline="Herkes aynı maaşı alsaydı? Bir cerrah, bir işçi ve bir yöneticiyle başlayan soru; eğitim, zor işler, girişim ve servet üzerinden izleyiciye geri döner.",
  arc="Yedi sahne, tek zaman çizelgesi. 1) Üç meslek ve aynı bildirim. 2) Ay sonu: kim nefes alırdı, fiyatlar ne olurdu? 3) Eğitim ve sorumluluk. 4) Zor işleri kim yapardı? 5) Girişim ve merak. 6) Maaş servet değildir. 7) Yüzler ve soru: adalet hangisi?"),
 narration=narration,visualBible=vb,
 world=old['world'],
 scenes=scenes,overlays=overlays,music=music,sfx=sfx,assets=assets,
 continuity=dict(rules=["15, 30 ve 45. saniyeler render parçası sınırıdır; bu anlarda açılış, kapanış, logo, kararma ya da görüntü değişimi yoktur.",
   "Müzik, anlatım ve altyazı tek zaman çizelgesindedir; hiçbiri parça başında yeniden başlamaz.",
   "Görüntü değişimleri kesmedir ve her biri anlatıcının bir sözüne oturur; kesmelerin hiçbiri render sınırına 0,3 saniyeden yakın değildir.",
   "Renk düzeni, gren ve yazı konumları film boyunca aynıdır.",
   "Görüntü, seslendirmenin ölçülen zamanlarına göre yerleştirilir; ses görüntüye uydurulmaz."],limits=old['continuity']['limits']),
 publish=dict(coverAt=round(at("uclu")+1.9,2),coverTitle=["Herkes","aynı maaşı","alsaydı?"],coverAccent=1,caption=caption,
  hashtags=["#yaşöyleolsaydı","#ekonomi","#maaş","#adalet","#eşitlik","#düşüncedeneyi","#toplum","#belgesel","#merakedilenler","#bilgi","#keşfet"]),
 credits=sorted(credits,key=str.lower),
)
plan.pop('credits')
json.dump(plan,open(f'{DIR}/plan.src.json','w'),ensure_ascii=False,indent=2)
print('ok; shots:',[(s['n'],s['_a'],round(s['_b']-s['_a'],2)) for s in SHOTS])
print('credits:',", ".join(sorted(credits,key=str.lower)))

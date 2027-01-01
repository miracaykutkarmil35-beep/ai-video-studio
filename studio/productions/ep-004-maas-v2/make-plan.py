#!/usr/bin/env python3
"""Writes the authoring plan (plan.src.json) of the equal-salary film.

    python3 studio/productions/ep-004-maas/make-plan.py

Order of work: make-plan.py -> narrate.py -> make-plan.py -> conform.ts ->
produce.ts. The narration is the owner's recording; its text below is what
the recording says. Picture times are cues into the measured narration."""
import json, os, re, sys
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','..'))
PID='ep-004-maas-v2'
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
# Second cut. The first was a montage of unrelated stock clips and read as
# disconnected. This one is built from photographs moved with depth maps, each
# dissolving slowly into the next, with a few clips that show no people where
# movement helps (a clock, a building site from above, a microscope, homes).
# The film ends on the three people it opened with.
P=lambda n: (f"studio/plates/maas-{n}.jpg",f"studio/plates/maas-{n}-depth.png")
PCFG=lambda n: json.load(open(f'{ROOT}/studio/assets/plates/maas-{n}.json'))
VCFG=lambda n: json.load(open(f'{ROOT}/studio/assets/clips/maas-v2-{n}.json'))
FADE=0.7
WARM="#e2cfb0"
SHOTS=[
 dict(k="p",n="cerrah",at=0,fade=0.01,zoom=[1.04,1.14],heading=[0.42,0.33],panX=[0.0,-0.02],panY=[0.0,-0.03],blur=0.15,focus=[0.42,0.33]),
 dict(k="p",n="isci",at="@n01:inşaat-0.45",fade=0.5,zoom=[1.12,1.04],heading=[0.5,0.45],panX=[0.01,-0.01],panY=[-0.02,0.0],sky=0.4),
 dict(k="p",n="yonetici",at="@n01:ve-0.3",fade=0.5,zoom=[1.04,1.13],heading=[0.5,0.42],panX=[-0.01,0.0],panY=[0.0,-0.03]),
 dict(k="p",n="telefon",at="@n02-0.45",fade=0.6,zoom=[1.02,1.1],heading=[0.55,0.45],panX=[0.0,0.01],panY=[0.02,0.0],blur=0.2,focus=[0.55,0.45]),
 dict(k="p",n="butce",at="@n03-0.5",zoom=[1.4,1.52],heading=[0.6,0.6],panX=[0.03,0.05],panY=[0.13,0.12],parallax=0.012),
 dict(k="v",n="sofra",at="@n04-0.45",fade=0.6,scale=[1.0,1.06]),
 dict(k="p",n="kutuphane",at="@n06-0.5",fade=0.6,zoom=[1.14,1.05],heading=[0.6,0.5],panX=[0.02,-0.01],panY=[0.02,-0.02]),
 dict(k="v",n="saat",at="@n06:yıllarca-0.4",fade=0.5,scale=[1.0,1.05]),
 dict(k="p",n="nobet",at="@n07-0.45",zoom=[1.03,1.2],heading=[0.6,0.72],panX=[0.0,0.03],panY=[0.0,0.07]),
 dict(k="p",n="hekim",at="@n08:ama-0.45",zoom=[1.04,1.14],heading=[0.6,0.5],panX=[-0.01,0.02],panY=[0.0,0.0]),
 dict(k="v",n="vinc",at="@n09-0.5",fade=0.6,scale=[1.06,1.0]),
 dict(k="p",n="kaynak",at="@n10-0.45",zoom=[1.04,1.15],heading=[0.7,0.7],panX=[0.0,0.03],panY=[0.0,0.04]),
 dict(k="p",n="guvenli",at="@n11+0.14",fade=0.6,zoom=[1.05,1.14],heading=[0.45,0.3],panX=[0.01,-0.01],panY=[0.0,-0.03]),
 dict(k="p",n="terzi",at="@n12-0.45",zoom=[1.03,1.13],heading=[0.5,0.3],panX=[-0.01,0.01],panY=[0.02,-0.02]),
 dict(k="p",n="bilim",at="@n12:yıllarını-0.4",zoom=[1.04,1.15],heading=[0.45,0.3],panX=[0.01,-0.01],panY=[0.0,-0.03]),
 dict(k="v",n="mikroskop",at="@n14-0.5",scale=[1.0,1.06]),
 dict(k="p",n="cuzdan",at="@n15-0.5",zoom=[1.14,1.05],heading=[0.5,0.55],panX=[-0.01,0.01],panY=[0.02,0.0]),
 dict(k="v",n="ev",at="@n16-0.4",fade=0.6,scale=[1.0,1.06]),
 dict(k="v",n="bloklar",at="@n16:öbürü-0.35",fade=0.5,scale=[1.04,1.0]),
 dict(k="p",n="anahtar",at="@n17-0.3",fade=0.6,zoom=[1.04,1.15],heading=[0.5,0.6],panX=[0.0,0.0],panY=[-0.02,0.03]),
 dict(k="v",n="ikili",at="@n18-0.4",fade=0.6),
 # Back to the three people of the opening, closer.
 dict(k="p",n="cerrah-yakin",at="@n19-0.4",fade=0.6,zoom=[1.04,1.12],heading=[0.5,0.45],panX=[0.0,-0.01],panY=[0.0,-0.02],parallax=0.03),
 dict(k="p",n="isci-yakin",at="@n19:aynı-0.35",fade=0.6,zoom=[1.04,1.12],heading=[0.5,0.35],panX=[0.01,-0.01],panY=[0.0,-0.02],parallax=0.03),
 dict(k="p",n="yonetici-yakin",at="@n20-0.3",fade=0.6,zoom=[1.03,1.14],heading=[0.5,0.42],panX=[-0.01,0.01],panY=[0.0,-0.02],parallax=0.03),
 dict(k="p",n="kalabalik",at="@n20:karşılığını+0.5",fade=0.9,zoom=[1.14,1.04],heading=[0.45,0.6],panX=[0.0,0.0],panY=[0.03,0.0]),
]
for i,s in enumerate(SHOTS):
    a=T(s['at']); fade=s.setdefault('fade',FADE)
    # 15, 30 and 45 s are render boundaries: no dissolve runs across one.
    for edge_ in (15,30,45):
        assert not (a<edge_+0.3 and a+fade>edge_-0.3), f"{s['n']} dissolves in at {a}-{a+fade}, across a render boundary"
    s['_a']=a; s['_id']=s.get('tag',s['n'])
shots=[]
for i,s in enumerate(SHOTS):
    a=s['_a']; fade=s['fade']; nxt=SHOTS[i+1] if i+1<len(SHOTS) else None
    b=round(nxt['_a']+nxt['fade']+0.35,2) if nxt else 60
    # A shot that is already covered by the next one is not taken away on a
    # render boundary either: it stays a little longer, unseen.
    for edge_ in (15,30,45):
        if abs(b-edge_)<0.3: b=edge_+0.4
    s['_b']=b
    op=[[a,0],[round(a+fade,2),1]] if a>0 else [[0,1]]
    if s['k']=="p":
        img,dep=P(s['n'])
        tr=lambda v: [[a,v[0]],[b,v[1]]]
        shots.append(dict(type="plate",**{"from":a,"to":b},image=img,depth=dep,opacity=op,zoom=tr(s['zoom']),panX=tr(s['panX']),panY=tr(s['panY']),
          dolly=tr([0.0,0.08] if s['zoom'][1]>s['zoom'][0] else [0.08,0.0]),heading=s['heading'],parallax=s.get('parallax',0.04),depthMode="march",handheld=0.3,
          haze=[[a,0.07]],hazeColor=WARM,rays=[[a,0]],raysFrom=-0.6,flutter=0,blur=s.get('blur',0),focus=tr(s.get('focus',[0.5,0.5])),skyFlow=s.get('sky',0),twinkle=0,
          water=0,waterFrom=0,brightness=1.0,contrast=1.05,saturation=0.92))
    else:
        have=VCFG(s['n'])['duration']
        assert b-a<=have+0.001, f"clip maas-v2-{s['n']} is {have} s but is on screen for {b-a:.2f} s"
        sc=s.get('scale',[1,1])
        shots.append(dict(type="clip",**{"from":a,"to":b},file=f"studio/clips/maas-v2-{s['n']}.mp4",startAt=0,opacity=op,
          scale=[[a,sc[0]],[b,sc[1]]],x=[[a,0]],y=[[a,0]],brightness=1.0,contrast=1.05,saturation=0.92))
at=lambda n: next(s for s in SHOTS if s['_id']==n)
edge=lambda n: round(at(n)['_a']+at(n)['fade']/2,2)   # middle of the dissolve into shot n

SCENES=[("s1-acilis",0,"butce","hook","Üç meslek, tek maaş","Soruyu üç insanla sormak; sonra üçüne de aynı bildirim.","Ameliyatta bir cerrah; yüksekte çalışan iki işçi; masasında bir yönetici. Sonra elde bir telefon ve üç ayrı kişiye aynı maaş bildirimi.","Her fotoğrafta ağır yaklaşma; biri ötekine yumuşakça çözülür. Bildirim kartları filmin çizdiği katmandır.",dict(type="opening",motivation="Film logosuz, doğrudan ameliyathanede başlar.")),
 ("s2-esitlik","butce","kutuphane","premise","Ay sonu","Dar gelirli bir aile için ne değişebileceğini ve neyin belirsiz kaldığını göstermek.","Kâğıtta hesap yapan bir el ve hesap makinesi; sonra tepeden bir sofra (video).","Hesaba ağır yaklaşma; sofranın üstünde yavaş kamera.",dict(type="light",motivation="Telefonun ekranından masadaki hesaba.",sound="lCut")),
 ("s3-egitim","kutuphane","vinc","explanation","Eğitim ve sorumluluk","Uzun eğitimi ve nöbeti göstermek; para dışı nedenleri de söylemek.","Kütüphanede çalışan öğrenciler; duvar saati (video); hastane koridorunda yere oturmuş, yorgun bir sağlık çalışanı; görüntüye bakan bir hekim.","Kütüphaneden ağır geri çekilme; koridorda uzun, ağır yaklaşma.",dict(type="matchCut",motivation="Sofradan çalışma masalarına.",sound="bridge")),
 ("s4-zor","vinc","terzi","consequences","Zor işleri kim yapar?","Ağır ve tehlikeli işleri ve ücret dışı seçenekleri göstermek.","Tepeden bir şantiye ve kule vinç (video); kaynak yapan bir işçi; koruyucu gözlükle çalışan bir üretim işçisi.","Şantiyenin üstünde süzülme; kıvılcıma ağır yaklaşma.",dict(type="light",motivation="'Peki' sözüyle hastaneden şantiyeye.",sound="jCut")),
 ("s5-girisim","terzi","cuzdan","consequences","Girişim ve merak","Risk alanların ve araştırmacıların motivasyonunu iki yönüyle göstermek.","Sokakta dikiş makinesinin başında bir terzi; laboratuvarda bir araştırmacı; mikroskop altında bir numune (video).","Terziye ve araştırmacıya ağır yaklaşma; mikroskopta makro.",dict(type="light",motivation="Fabrikadan tek kişilik işe.")),
 ("s6-servet","cuzdan","cerrah-yakin","insight","Maaş servet değildir","Maaş eşitliğinin servet ve mülkiyet farkını silmediğini göstermek.","Deri bir cüzdan; müstakil bir ev (video); toplu konut blokları (video); eski anahtarlar; sonra üstte ev, altta bloklar ve ikisine aynı bildirim.","Paralel kurgu: 'biri' ve 'öbürü' sözlerinde karşılıklı çözülmeler.",dict(type="light",motivation="'Üstelik' sözüyle laboratuvardan cüzdana.",sound="bridge")),
 ("s7-final","cerrah-yakin",None,"question","Adalet hangisi?","Baştaki üç insana dönmek ve soruyu izleyiciye bırakmak.","Cerrah, işçiler ve yönetici, bu kez yakından; sonra bir caddede kalabalık.","Aynı üç fotoğraf, yüzlere yaklaşmış; müzik çekilir.",dict(type="matchCut",motivation="Filmin ilk üç görüntüsüne geri dönüş.",sound="lCut")),
]
scenes=[]
for sid,a,b,role,title,purpose,shot,motion,tin in SCENES:
    scenes.append(dict(id=sid,**{"from":0 if a==0 else edge(a),"to":60 if b is None else edge(b)},role=role,title=title,purpose=purpose,shot=shot,motion=motion,transitionIn=tin,medium="plate25d"))

# What the label under the series name says while each shot is on screen.
labels=[]
for s in SHOTS:
    kind,text=("generated","fotoğraftan canlandırma · temsilî") if s['k']=="p" else ("real","stok video · temsilî")
    mid=round(s['_a']+s['fade']/2,2)
    if labels and labels[-1]['kind']==kind: continue
    if labels: labels[-1]['to']=mid
    labels.append({"type":"provenance","from":mid,"to":round(at("kalabalik")['_a']+0.2,2),"kind":kind,"text":text})
labels[0]['from']=0.9

BANK=dict(app="Banka · varsayım",body="Hesabınıza 50.000 TL yatırıldı.",when="şimdi",x=90,width=900,size=0.8)
n=lambda c: T(c)
drop=n("@n02:aynı-0.05"); gone=round(at("butce")['_a']+0.2,2)
drop2=n("@n18+0.15"); gone2=round(at("cerrah-yakin")['_a']+0.2,2)
end=at("kalabalik")['_a']
overlays=shots+labels+[
 {"type":"motes","from":0,"to":round(end+0.9,2),"count":40,"seed":"maas","opacity":[[0,0],[0.8,0.4],[end,0.4],[round(end+0.9,2),0]],"color":"#ffe6ba","drift":[8,-6]},
 {"type":"hookTitle","from":0.25,"to":n("@n01:ve+0.2"),"lines":["Bölüm 04","Ekonomi"],"emphasis":"Ekonomi","y":392},
 {"type":"notice","from":drop,"to":gone,"y":385,"title":"Cerrah · maaş ödemesi",**BANK},
 {"type":"notice","from":round(drop+0.12,2),"to":gone,"y":560,"title":"İnşaat işçisi · maaş ödemesi",**BANK},
 {"type":"notice","from":round(drop+0.24,2),"to":gone,"y":735,"title":"Yönetici · maaş ödemesi",**BANK},
 {"type":"locationTag","from":"@n06+0.1","to":"@n06:yıllarca-0.25","title":"TIP FAKÜLTESİ","detail":"ALTI YIL","detailSize":34,"backing":True,"y":452},
 {"type":"locationTag","from":"@n11+0.25","to":"@n11.end+0.2","title":"PARA YERİNE KOŞULLAR","detail":"KISA MESAİ · GÜVENLİ İŞ · EK HAKLAR","detailSize":36,"backing":True,"y":452},
 {"type":"locationTag","from":"@n12+0.2","to":"@n12:verenler","title":"GİRİŞİM GELİRİ MAAŞ DEĞİLDİR","detail":"KÂR DA OLABİLİR, ZARAR DA","detailSize":36,"backing":True,"y":905},
 {"type":"locationTag","from":"@n15+0.25","to":"@n16-0.3","title":"OECD ORTALAMASI","detail":"EN ZENGİN %10: SERVETİN %52'Sİ","detailSize":36,"backing":True,"y":452},
 {"type":"notice","from":drop2,"to":gone2,"y":385,"title":"Maaş ödemesi",**BANK},
 {"type":"notice","from":drop2,"to":gone2,"y":905,"title":"Maaş ödemesi",**BANK},
 {"type":"endCard","from":round(end+0.75,2),"to":60,"lines":["Sizce","hangisi adil?"],"emphasis":"adil?","signatureAt":round(n("@n20.end")+1.25,2),"y":1010},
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
A=lambda n: at(n)['_a']
sfx=[
 dict(at=0.05,type="impact",gain=0.24,note="Açılış vuruşu: ilk kareyle birlikte."),
 dict(at=0.15,type="monitor",gain=1.0,duration=1.3,note="Ameliyathane: hasta monitörü."),
 dict(at=round(A("isci")+0.1,2),type="machine",gain=0.5,duration=1.4,note="Şantiye."),
 dict(at="@n02:aynı-0.05",type="notify",gain=1.0,note="İlk bildirim."),
 dict(at="@n02:aynı+0.07",type="notify",gain=0.7,note="İkinci bildirim."),
 dict(at="@n02:aynı+0.19",type="notify",gain=0.6,note="Üçüncü bildirim."),
 dict(at=round(A("sofra")+0.2,2),type="crowd",gain=0.4,duration=5.2,note="Ev ve sofra; 15. saniyenin üzerinden kütüphaneye sürer (ses köprüsü)."),
 dict(at=round(A("saat")+0.5,2),type="tick",gain=0.8,note="Duvar saati."),
 dict(at=round(A("saat")+1.5,2),type="tick",gain=0.8,note="Duvar saati."),
 dict(at=round(A("nobet")+0.6,2),type="monitor",gain=0.5,duration=6.2,note="Hastane: uzaktan monitör sesi."),
 dict(at=round(A("vinc")-0.1,2),type="whoosh",gain=0.2,duration=0.9,note="Şantiyeye geçiş."),
 dict(at=round(A("vinc")+0.4,2),type="machine",gain=1.4,duration=round(A("guvenli")-A("vinc")+1.2,2),note="Şantiye, kaynak ve fabrika; 30. saniyenin üzerinden sürer (ses köprüsü)."),
 dict(at=round(A("bilim")+0.3,2),type="shimmer",gain=0.2,duration=2.4,note="Laboratuvar."),
 dict(at=round(A("ev")+0.3,2),type="crowd",gain=0.6,duration=3.8,note="Sokak ve site; 45. saniyenin üzerinden sürer (ses köprüsü)."),
 dict(at="@n18+0.15",type="notify",gain=0.9,note="Aynı bildirim, iki ayrı eve."),
 dict(at=round(A("cerrah-yakin")+0.3,2),type="impact",gain=0.18,note="Son soru."),
 dict(at=round(A("kalabalik")+0.4,2),type="crowd",gain=0.7,duration=2.2,note="Caddedeki kalabalık."),
]

ALL=[s["id"] for s in scenes]
def used(s):
    return [sc['id'] for sc in scenes if sc['from']<=s['_a']+s['fade']/2+0.01 and s['_a']+s['fade']/2+0.01<sc['to']] or [scenes[-1]['id']]
assets=[]; seen={}
for s in SHOTS:
    key=(s['k'],s['n'])
    if key in seen: seen[key]['usedIn']=sorted(set(seen[key]['usedIn']+used(s))); continue
    if s['k']=="p":
        c=PCFG(s['n'])
        a=dict(id=f"a-{s['n']}",kind="photo",title=c['title'],files=[f"public/studio/plates/maas-{s['n']}.jpg",f"public/studio/plates/maas-{s['n']}-depth.png",f"studio/assets/plates/maas-{s['n']}.json"],
          origin=f"{c['origin']}. Fotoğraf dikey kesildi, Real-ESRGAN ile büyütüldü ve Depth Anything V2 ile çıkarılan derinlik haritasıyla hareket ettirildi: video değildir, canlandırmadır. İçeriği değiştirilmedi. Anlatılan durumu temsilen kullanılır; görünen kişilerin gerçek gelirleri ya da görüşleriyle ilgisi yoktur.",
          licence=c['licence'],url=c['url'],depictsHypothetical=True,usedIn=used(s))
    else:
        c=VCFG(s['n']); panes=c.get('panes') or [c]
        who=", ".join(dict.fromkeys(p['credit'] for p in panes)); ids=", ".join(str(p['pixabayId']) for p in panes)
        a=dict(id=f"a-v-{s['n']}",kind="video",title=c['title'],files=[f"public/studio/clips/maas-v2-{s['n']}.mp4",f"studio/assets/clips/maas-v2-{s['n']}.json"],
          origin=f"Pixabay stok videosu (no. {ids}; yükleyen: {who}). Gerçek kamera çekimidir; 'film' türünde ve yapay zekâ üretimi değil diye işaretli. İnsan görünmeyen bir çekimdir. Dikey kadraj kesildi ve kısaltıldı; hız değiştirilmedi. Temsilîdir.",
          licence=c['licence'],url=panes[0]['url'],depictsHypothetical=True,usedIn=used(s))
    seen[key]=a; assets.append(a)
assets+=[
 dict(id="a-notice",kind="procedural",title="Telefon bildirimi kartı",files=["src/studio/film/overlays/text.tsx"],origin="Bu depoda çizilen katman. Gerçek bir bankanın adı, logosu ya da arayüzü kullanılmaz; 50.000 TL varsayımsal bir örnektir ve kartın üzerinde 'varsayım' yazar.",licence="Özgün; üçüncü taraf içerik yok.",usedIn=["s1-acilis","s6-servet"]),
 dict(id="a-font",kind="font",title="Inter Variable",files=["public/fonts/InterVariable.woff2"],origin="rsms/inter",licence="SIL Open Font License 1.1",url="https://github.com/rsms/inter",usedIn=ALL),
 dict(id="a-voice",kind="voice",title="Anlatım kaydı: Atakan (ElevenLabs)",files=[RECORDING],origin="Kanal sahibinin ElevenLabs hesabında ürettiği ve bu film için verdiği tek parça kayıt. Stüdyoda üretilmez. Olduğu gibi kullanılır: süzgeç, hız değişikliği ya da cümle bazında seviye ayarı yoktur; yalnızca paragraf aralarındaki sessizliklerden bölünür.",licence="ElevenLabs ses kütüphanesi sesi. Yayın hakkı kanal sahibinin ElevenLabs planına bağlıdır (ücretsiz planda ticari kullanım yoktur); bu depoda doğrulanmadı, kanal sahibinin beyanına dayanır.",url="https://elevenlabs.io/terms-of-use",usedIn=ALL),
 dict(id="a-score",kind="music",title="Özgün film müziği ve çevre sesleri",files=["scripts/studio/score.ts","scripts/lib/synth.mjs"],origin="Bu depoda sentezlenir (nabız, bas, yaylılar, arp; bildirim sesi, hasta monitörü, makine, kalabalık ve saat de sentezdir). Kayıt, örnek ses ya da hazır müzik kullanılmaz; kliplerin kendi sesi kullanılmaz.",licence="Özgün; üçüncü taraf içerik yok. Sosyal medyada kullanım için ayrı lisans gerekmez.",usedIn=ALL),
]

old=json.load(open(f'{ROOT}/studio/productions/ep-002-roma/plan.json'))
vb=dict(old['visualBible'])
vb.update(
 realism="Filmin iskeleti gerçek fotoğraflardır; her biri derinlik haritasıyla hareket ettirilir. Bu video değil, canlandırmadır ve ekranda öyle yazar. Aralarda, hareketin anlam kattığı yerlerde insan görünmeyen gerçek stok videolar vardır (sofra, saat, şantiye, mikroskop, evler); onlar da 'stok video · temsilî' diye etiketlenir. Yapay zekâ ile üretilmiş görüntü yoktur.",
 cinematography="Her görüntü ağır bir yaklaşma ya da geri çekilmeyle gelir ve bir sonrakine yumuşakça çözülür; sert kesme yoktur. Film, açıldığı üç insanla kapanır: aynı üç fotoğraf, bu kez yüzlere yakın.",
 lens="Yakın planlarda sığ alan derinliği; geniş planlarda her şey net.",
 lighting="Fotoğrafların kendi ışığı; hepsinin üzerinde aynı sıcak, ince pus ve aynı ışık tozu.",
 grade="Tek renk düzeni: hafif kontrast, biraz kısılmış doygunluk, sıcak pus. Fotoğraf ve video aynı ayardan geçer. Vurgu rengi serinin amber tonudur.",
 atmosphere="Meraklı, dengeli ve sakin; taraf tutmayan bir soru.",
 motionLanguage="Çözülme = yeni bir düşünce. Bölünmüş ekran = aynı para, farklı hayatlar. Baştaki yüzlere dönüş = soru izleyiciye dönüyor.",
 characters=[dict(id="people",design="Fotoğraflardaki gerçek insanlar: bir cerrah, iki inşaat işçisi, bir yönetici; öğrenciler, bir sağlık çalışanı, bir hekim, bir kaynakçı, bir üretim işçisi, bir terzi, bir araştırmacı. İlk üçü filmin sonunda yeniden görünür. Kimse adıyla anılmaz; kimse yoksul, zengin, haklı ya da haksız diye gösterilmez.")],
 locations=[dict(id="work",name="İş yerleri",properties="Ameliyathane, şantiye, ofis, kütüphane, hastane, atölye, fabrika, laboratuvar."),dict(id="home",name="Ev ve sokak",properties="Masa başında hesap, sofra, müstakil ev, toplu konut, cadde. Fotoğraflar ve klipler farklı ülkelerde çekilmiştir; film bir ülkeyi göstermeyi amaçlamaz.")],
 rules=["Fotoğraftan canlandırma 'canlandırma', stok video 'stok video' diye etiketlenir; ikisi de 'temsilî'dir ve belgesel kanıtı gibi sunulmaz.",
        "Videolarda insan yoktur; insanlar yalnızca fotoğraflardadır.",
        "Telefon bildirimi gerçek bir bankayı taklit etmez; 50.000 TL'nin varsayım olduğu kartta yazar.",
        "Ekonomik sonuçlar kesinlik diliyle söylenmez: sorular soru olarak, olasılıklar 'belki' ile verilir.",
        "Hiçbir görüş savunulmaz; her sahnede iki yön birlikte gösterilir.",
        "Görüntüler arasında sert kesme yoktur; kliplerin hızı değiştirilmez."],
 consistency="Görüntüler farklı fotoğrafçılardan gelir. Tek renk düzeni, aynı pus ve ışık tozu, aynı ağır kamera, yumuşak çözülmeler, tek parça müzik ve baştaki üç insana dönüş bunları tek filmde tutar. Üretken video ya da görsel modeli kullanılmadı.",
)
caption=("Bir cerrah, bir inşaat işçisi ve bir şirket yöneticisi aynı maaşı alsaydı ne olurdu? 💭\n\n"
"Ay sonunu zor getirenler belki nefes alırdı. Ama fiyatlar ne olurdu? Uzun eğitimi, ağır ve tehlikeli işleri, risk almayı kim seçerdi? Belki para yerine koşullar değişirdi.\n\n"
"Bir de şu var: maaş, servet değildir. OECD ortalamasında en zengin yüzde 10, servetin yarısından fazlasına sahip. Maaşı eşitlemek evi, mirası, birikimi eşitlemez.\n\n"
"Sizce adalet hangisi: herkesin aynı parayı kazanması mı, herkesin emeğinin ve sorumluluğunun karşılığını alması mı? Yorumlara yazın. 👇\n\n"
"Bu bir düşünce deneyidir; öngörü ya da öneri değildir. 50.000 TL varsayımsal bir örnektir. Görüntüler temsilîdir: fotoğraftan canlandırma ve stok video (Pixabay).\n"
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
  "Bu, bölümün ikinci kurgusudur. İlki (ep-004-maas) birbirinden bağımsız 33 stok klipten kesilmişti ve kanal sahibi sahneleri kopuk buldu. Bu kurgu fotoğraftan canlandırmayla kuruldu; aralara yalnızca insan görünmeyen videolar kondu. Seslendirme ve metin aynıdır.",
  "Fotoğraflar ve klipler Pixabay'den alınmıştır ve farklı ülkelerde çekilmiştir. Hiçbiri anlatılan kişileri ya da Türkiye'yi belgelemez; ekranda 'temsilî' yazar. Fotoğraflardaki kişiler tanınabilir; Pixabay model izni güvencesi vermez.",
  "Seslendirme metni, kanal sahibinin ElevenLabs'te kaydettiği ve bu film için verdiği kayıtta söylenen metindir; kayıt yazıya dökülerek satır satır karşılaştırıldı. Ses hızlandırılmadı, yavaşlatılmadı.",
 ],sources=sources,facts=facts,inferences=inferences),
 script=dict(logline="Herkes aynı maaşı alsaydı? Bir cerrah, bir işçi ve bir yöneticiyle başlayan soru; eğitim, zor işler, girişim ve servet üzerinden aynı üç insana ve izleyiciye geri döner.",
  arc="Yedi sahne, tek zaman çizelgesi. 1) Üç meslek ve aynı bildirim. 2) Ay sonu: kim nefes alırdı, fiyatlar ne olurdu? 3) Eğitim ve nöbet. 4) Zor işleri kim yapardı? 5) Girişim ve merak. 6) Maaş servet değildir. 7) Aynı üç yüz ve soru: adalet hangisi?"),
 narration=narration,visualBible=vb,
 world=old['world'],
 scenes=scenes,overlays=overlays,music=music,sfx=sfx,assets=assets,
 continuity=dict(rules=["15, 30 ve 45. saniyeler render parçası sınırıdır; bu anlarda açılış, kapanış, logo, kararma ya da görüntü değişimi yoktur.",
   "Müzik, anlatım ve altyazı tek zaman çizelgesindedir; hiçbiri parça başında yeniden başlamaz.",
   "Bir görüntüden ötekine yalnızca yavaş çözülmeyle geçilir; çözülmelerin hiçbiri render sınırının üzerinden geçmez.",
   "Renk düzeni, pus, gren ve yazı konumları film boyunca aynıdır.",
   "Görüntü, seslendirmenin ölçülen zamanlarına göre yerleştirilir; ses görüntüye uydurulmaz."],limits=old['continuity']['limits']),
 publish=dict(coverAt=round(at("telefon")['_a']+2.2,2),coverTitle=["Herkes","aynı maaşı","alsaydı?"],coverAccent=1,caption=caption,
  hashtags=["#yaşöyleolsaydı","#ekonomi","#maaş","#adalet","#eşitlik","#düşüncedeneyi","#toplum","#belgesel","#merakedilenler","#bilgi","#keşfet"]),
)
json.dump(plan,open(f'{DIR}/plan.src.json','w'),ensure_ascii=False,indent=2)
print('ok; shots:',[(s['_id'],s['k'],s['_a'],round(s['_b']-s['_a'],2)) for s in SHOTS])

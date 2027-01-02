import sqlite3,hashlib,time,datetime as D,re,json
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/"; CON=open('t2.py').read().split('CON="""')[1].split('"""')[0].replace('\\\\','\\'); er=[]; bad=[]
def ok(n,c,x=""):
    if not c: bad.append(n)
    print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10); now=int(time.time()); T=D.date.today()
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
for u,j in ((2,T.year-75),(3,T.year-64)): d.execute("INSERT OR REPLACE INTO kv VALUES(?,'start',?)",(u,json.dumps({"ok":1,"jahr":j})))
d.commit(); n=lambda q,*a: d.execute(q,a).fetchone()[0]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    def ctx(c,w=412,h=915):
        x=b.new_context(viewport=dict(width=w,height=h),locale="de-DE",timezone_id="Europe/Berlin",service_workers="block"); x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]); p=x.new_page(); p.on("pageerror",lambda e:er.append(str(e))); p.on("console",lambda m:er.append(m.text) if m.type=="error" and "Failed to load" not in m.text else None); return p
    def nav(p,h): p.evaluate("h=>{location.hash=h}",h); p.wait_for_timeout(350)
    def api(p,r,b=None): return p.evaluate("""async([r,b])=>{const x=await fetch('api/?r='+r,b?{method:'POST',headers:{'X-IJ':'1'},body:JSON.stringify(b)}:{});return [x.status,await x.json()]}""",[r,b])
    def txt(p): return p.inner_text("#app")
    def shot(p,x): p.wait_for_timeout(150); p.screenshot(path=f"shots/g-{x}.png",full_page=True)
    k,p,m=ctx('k'),ctx('x'),ctx('y')
    for q in (k,p,m): q.goto(U); q.wait_for_timeout(900)
    def pers(q,i): return [a for a in api(q,"data")[1]["people"] if a["id"]==i][0]
    # 1 Ausdauer
    nav(p,"runde"); p.click("[data-a=wsave]"); p.wait_for_timeout(500); api(p,"entries",dict(items=[dict(type="steps",ts=T.isoformat()+"T12:00:00",v1=9000,ext_id="hc:steps:"+T.isoformat())])); p.reload(); p.wait_for_timeout(700); nav(p,"ausdauer"); ok("Ausdauer: Schritte und Spaziergang nicht doppelt",re.search(r"\n50\s*von 150",txt(p)) or "50 von 150" in txt(p),txt(p)[:80]); shot(p,"ausdauer")
    for _ in range(3): p.click("[data-step=mz] [data-d='-1']")
    p.click("[data-a=mziel]"); p.wait_for_timeout(600); g=pers(p,2)["goals"]; ok("Ziel 120, Schritte-Ziel bleibt",g["min"]==120 and g["steps"]==7000,g)
    api(p,"kv",dict(k="hilfe",v=True)); api(k,"kv",dict(k="ziele",v=dict(steps=5000,drink=6),id=2)); g=pers(p,2)["goals"]; ok("Kind ändert Schritte, Minuten bleiben",g["min"]==120 and g["steps"]==5000,g)
    # 2 Blutwerte
    def lab(kk,v,e=None,dt=None):
        nav(p,"labor"); nav(p,"laborneu/"+kk); p.fill("[name=n]",v)
        if e: p.click(f"[data-pick=eh] [data-v='{e}']")
        if dt: p.fill("[name=d]",dt)
        p.evaluate("()=>{const b=document.querySelector('[data-f=lab] button:not([type=button])');b.click();b.click()}"); p.wait_for_timeout(600)
    lab("ldl","3,0","mmol/l","2024-03-10"); lab("ldl","128"); lab("hba1c","40","mmol/mol"); lab("egfr","72"); L=[(e["meta"]["w"],e["v1"]) for e in pers(p,2)["entries"] if e["type"]=="lab"]
    ok("Blutwerte umgerechnet, einmal, alte bleiben",sorted(L)==sorted([("ldl",116),("ldl",128),("hba1c",5.8),("egfr",72)]),L); shot(p,"labor")
    lab("ldl","3,1"); ok("falsche Einheit fällt auf","Einheit" in p.inner_text("#toast"))
    ok("Blutwerte privat für Kind und Partner",not any(e["type"]=="lab" for q in (k,m) for e in pers(q,2)["entries"]))
    sh=pers(p,2)["shares"]; api(p,"kv",dict(k="teilen",v={**sh,"labor":2,"alltag":2})); k.reload(); k.wait_for_timeout(700); nav(k,"werte/2"); ok("nach Freigabe sichtbar","LDL-Cholesterin" in txt(k)); 
    nav(p,"arzt"); 
    with p.expect_download() as dl:
        p.click("[data-a=pdf]")
        try: p.click("#dlg [value=d]",timeout=1200)
        except Exception: pass
    dl.value.save_as("arzt2.pdf")
    # 3 Hören, Treffen
    nav(p,"sinne"); p.click("[data-a=hear]"); p.wait_for_timeout(500); ok("Hörgerät an",n("SELECT COUNT(*) FROM entries WHERE type='hear'")==1); p.click("[data-a=hear]"); p.wait_for_timeout(500); ok("Hörgerät zurück",n("SELECT COUNT(*) FROM entries WHERE type='hear'")==0); p.click("[data-a=hear]"); p.wait_for_timeout(500); shot(p,"sinne")
    nav(p,"treffen"); p.fill("[name=name]","Skat <b>x</b>"); p.select_option("[name=tag]",str(T.isoweekday())); p.fill("[name=time]","18:00"); p.click("[data-f=treffs] button.btn"); p.wait_for_timeout(600); ok("fester Treff, kein HTML",p.locator("#app .row b b").count()==0 and "Skat <b>x</b>" in txt(p)); p.click("[data-pick=tg] [data-v=Enkel]"); p.evaluate("()=>{const b=document.querySelector('[data-a=treff]');for(let i=0;i<5;i++)b.click()}"); p.wait_for_timeout(700); ok("Treffen einmal",n("SELECT COUNT(*) FROM entries WHERE type='treff'")==1); shot(p,"treffen"); nav(p,"heute"); ok("Treff steht auf Heute","Skat" in txt(p) and "Unter Leuten" in txt(p)); ok("Treffen zählt als Anrufen","call" in pers(p,2)["bricks"]["today"])
    # 4 Eiweiß
    api(p,"entries",dict(items=[dict(type="weight",ts=T.isoformat()+"T07:00:00",v1=82,ext_id="w1")])); api(m,"entries",dict(items=[dict(type="weight",ts=T.isoformat()+"T07:00:00",v1=70,ext_id="w1")]))
    for q in (p,m): q.reload(); q.wait_for_timeout(700); nav(q,"eiweiss")
    ok("Eiweiß Papa 80 g, 1 g/kg","etwa 80 Gramm" in txt(p) and "1 Gramm" in txt(p)); ok("Eiweiß Mama 0,8 g/kg","0,8 Gramm" in txt(m) and "etwa 55 Gramm" in txt(m),txt(m)[:400]); [ (p.click(f"[data-a=prot][data-k={x}]"),p.wait_for_timeout(500)) for x in ("frueh","mittag")]; shot(p,"eiweiss")
    # 5 Wohnung
    nav(p,"wohnung"); p.click("[data-a=woh][data-k=griff][data-v='3']"); p.wait_for_timeout(500); p.click("[data-a=woh][data-k=matte][data-v='1']"); p.wait_for_timeout(500); shot(p,"wohnung"); m.reload(); m.wait_for_timeout(600); nav(m,"wohnung"); ok("Mama sieht dieselbe Liste","1 von 17 geprüft" in txt(m),txt(m)[:200]); k.reload(); k.wait_for_timeout(700); nav(k,"heute"); ok("Kind sieht Hilfewunsch","Hilfe gewünscht: Haltegriff" in txt(k)); shot(k,"kind"); nav(k,"wohnung"); k.click("[data-a=woh][data-k=griff][data-v='1']"); k.wait_for_timeout(500); ok("Kind erledigt",api(p,"data")[1]["wohnung"]["griff"]==1); ok("falscher Punkt abgelehnt",api(p,"wohnung",dict(k="A-1",v=1))[0]==400)
    # 6 Spiele: alle durchspielen
    nav(p,"kopf"); shot(p,"kopf"); nav(p,"spiel/merken"); w=p.evaluate("()=>[...document.querySelectorAll('#sp .card h2')].map(x=>x.textContent)"); ok("6 Wörter",len(set(w))==6); p.click("[data-a=mnext]")
    def solve(a):
        s=p.inner_text("#sp .n1").replace("−","-").replace("×","*").replace(":","//").replace("= ?",""); r=eval(s); vs=p.evaluate(f"()=>[...document.querySelectorAll('[data-a={a}]')].map(x=>+x.dataset.v)"); assert r in vs and len(set(vs))==4 and min(vs)>0,(s,vs); return r
    r=solve("mcalc"); wrong=[v for v in p.evaluate("()=>[...document.querySelectorAll('[data-a=mcalc]')].map(x=>+x.dataset.v)") if v!=r][0]; p.click(f"[data-a=mcalc][data-v='{wrong}']"); ok("falsch: noch einmal","Fast" in txt(p)); p.click(f"[data-a=mcalc][data-v='{r}']"); p.click(f"[data-a=mcalc][data-v='{solve('mcalc')}']"); shot(p,"merken")
    ok("Fertig erst mit 6",p.locator("[data-a=mfin]").is_disabled()); [p.click(f"[data-a=msel][data-v='{x}']") for x in w]; p.click("[data-a=mfin]"); p.wait_for_timeout(700); ok("Merken 6 von 6","6 von 6" in txt(p),txt(p))
    for _ in range(6):
        nav(p,"kopf"); nav(p,"spiel/rechnen")
        for i in range(5): p.click(f"[data-a=ropt][data-v='{solve('ropt')}']"); p.wait_for_timeout(60)
        p.wait_for_timeout(400); assert "5 von 5" in txt(p),txt(p)
    ok("Rechnen 6 Runden",True); ok("Spiel nur einmal je Tag gespeichert",n("SELECT COUNT(*) FROM entries WHERE type='quiz'")==2)
    nav(p,"kopf"); nav(p,"spiel/wort"); src=open(__import__('os').environ['REPO']+'/public/immerjung/gesund.js').read(); WS=dict((h,wd) for wd,h in re.findall(r'\["([A-ZÄÖÜ]+)", "([^"]+)"\]',src)); allw=re.findall(r'\["([A-ZÄÖÜ]{5,})", "',src)
    for i in range(3):
        L=p.evaluate("()=>[...document.querySelectorAll('.lt')].map(x=>x.textContent)"); word=[x for x in allw if sorted(x)==sorted(L)][0]
        if i==0: shot(p,"wort")
        if i==1: p.click("[data-a=wl][data-i='0']"); p.click("[data-a=wback]")
        used=set()
        for ch in word:
            j=[a for a,c in enumerate(L) if c==ch and a not in used][0]; used.add(j); p.click(f"[data-a=wl][data-i='{j}']")
        p.wait_for_timeout(1300)
    ok("Wortsalat 3 von 3","3 von 3" in txt(p),txt(p)); 
    # 7 Frei
    nav(p,"frei"); ok("anfangs nichts ausgewählt",p.locator("[data-a=freit]").count()==0); p.click("[data-a=fsel][data-k=rauch]"); p.wait_for_timeout(500); p.click("[data-a=fsel][data-k=alk]"); p.wait_for_timeout(500); p.click("[data-a=freit][data-k=alk]"); p.wait_for_timeout(500); ok("Tag gezählt","30 Tagen: 1 Tag" in txt(p)); ok("Hinweise da","0800 8 31 31 31" in txt(p) and "nicht von heute auf morgen" in txt(p)); shot(p,"frei"); ok("bleibt privat",not any(e["type"]=="frei" for e in pers(k,2)["entries"]))
    # Mehr/Heute
    nav(p,"mehr"); ok("19 Punkte",p.locator("[data-a=pin]").count()==18,p.locator("[data-a=pin]").count()); shot(p,"mehr"); [ (p.click(f"[data-a=pin][data-k={x}]"),p.wait_for_timeout(450)) for x in ("eiweiss","ausdauer","kopf")]; nav(p,"heute"); ok("auf Heute","Eiweiß" in txt(p) and "Kopftraining" in txt(p)); shot(p,"heute"); nav(p,"vorsorge"); shot(p,"vorsorge"); nav(p,"fortschritt"); ok("Ausdauer in Bewegen","Ausdauer" in txt(p)); nav(p,"zuzweit"); ok("Zu zweit Minuten","Minuten Bewegung" in txt(p)); nav(k,"person/2"); ok("Kind sieht Alltag","Letzte 7 Tage" in txt(k)); shot(k,"person")
    # Offline
    p.context.set_offline(True); nav(p,"eiweiss"); p.click("[data-a=prot][data-k=abend]"); p.wait_for_timeout(700); nav(p,"spiel/rechnen"); p.context.set_offline(False); p.evaluate("()=>dispatchEvent(new Event('online'))"); p.wait_for_timeout(1000); ok("offline nachgesendet",n("SELECT COUNT(*) FROM entries WHERE type='prot'")==3); ok("Spiel läuft trotz Abgleich weiter",p.locator("[data-a=ropt]").count()==4)
    # jede Seite, klein und groß, beide Rollen
    P="heute bewegen runden einzeln fortschritt schritte familie vorsorge blutdruck tabletten haus zuzweit mehr stimmung aktiv gewicht zucker trinken schlaf schmerz schwindel teilen einstellungen erinnerung handy schrittziel ziel arzt gruss post erzaehlen geschichten termine notfall runde test los willkommen medaillen uebungen tour/standfest tour/eigene lupe ausdauer labor laborblatt laborwert/ldl laborneu/ldl laborneu/quatsch sinne treffen eiweiss wohnung kopf spiel/merken spiel/rechnen spiel/wort frei".split(); K="heute gruss post geschichten einrichten person/2 person/3 plan/2 ziel wohnung".split(); c=0
    for w,h,xl in ((360,640,0),(360,640,1),(412,915,0)):
        for q,l in ((p,P),(m,P),(k,K)):
            q.set_viewport_size(dict(width=w,height=h)); q.evaluate("x=>document.documentElement.classList.toggle('xl',!!x)",xl)
            for x in l:
                nav(q,x); r=q.evaluate(CON); c+=1; r['o']=[o for o in r['o'] if 'VIDEO' not in o]; t=txt(q)
                if r['c'] or r['o'] or r['s'] or r['sw']>0 or re.search(r'undefined|NaN|\[object|null',t): print("AUFFÄLLIG",w,xl,x,r,re.findall(r'.{20}(?:undefined|NaN|\[object|null).{10}',t)); bad.append(x)
    print(c,"Seitenansichten geprüft"); print("JS-Fehler",er,"| offen:",bad); b.close()
from PIL import Image
def sheet(l,o,cut=1500):
    im=[Image.open(f'shots/g-{x}.png').convert('RGB') for x in l]; im=[i.resize((340,int(i.height*340/i.width))) for i in im]; h=min(cut,max(i.height for i in im)); s=Image.new('RGB',(348*len(im),h),(90,90,90)); [s.paste(i,(n*348,0)) for n,i in enumerate(im)]; s.save(o)
sheet(["ausdauer","labor","sinne","treffen","eiweiss"],"g1.png"); sheet(["wohnung","kopf","merken","wort","frei"],"g2.png"); sheet(["mehr","heute","vorsorge","kind","person"],"g3.png",1900)

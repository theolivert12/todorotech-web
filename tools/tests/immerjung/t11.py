import sqlite3,hashlib,time,json,re
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/"; CON=open('t2.py').read().split('CON="""')[1].split('"""')[0].replace('\\\\','\\'); er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10); now=int(time.time())
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
D=lambda n,m,a:dict(id=hashlib.md5(n.encode()).hexdigest()[:10],name=n,n={**({"morgens":m} if m else {}),**({"abends":a} if a else {})})
pl=dict(slots=dict(morgens=dict(on=True,time="08:00"),abends=dict(on=True,time="20:00")),drugs=[D("Ramipiril",1,1),D("Rosuvastitin Vivanta",0,1),D("Propra halbe Tablette",1,1),D("Amlodipin",1,1),D("Ramipril",1,1),D("Torasemid halbe Tablette",1,0)])
for k,v in (("start",{"ok":1}),("tabletten",pl),("hilfe",True)): d.execute("INSERT OR REPLACE INTO kv VALUES(2,?,?)",(k,json.dumps(v)))
d.execute("INSERT OR REPLACE INTO kv VALUES(3,'start','{\"ok\":1}')"); d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    def ctx(c):
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block"); x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]); p=x.new_page(); p.on("pageerror",lambda e:er.append(str(e))); p.goto(U); p.wait_for_timeout(900); return p
    def nav(p,h): p.evaluate("h=>{location.hash=h}",h); p.wait_for_timeout(350)
    t=lambda p:p.inner_text("#app")
    p,k,m=ctx('x'),ctx('k'),ctx('y')
    ok("Doppelt auf Heute",t(p).count("Zweimal dasselbe Mittel?")==1); ok("Doppelt beim Kind","Im Plan von Papa stehen Ramipiril und Ramipril" in t(k).replace("\n"," "),t(k)[:300]); ok("Mama ohne Warnung","Zweimal" not in t(m))
    C=lambda l:p.evaluate("l=>IJ.dupes(l.map(n=>({name:n}))).length",l)
    ok("gleiche Namen mit Stärke",C(["Ramipril 5 mg","Ramipril 2,5 mg"])==1); ok("Verschiedene bleiben ruhig",C(["Amlodipin","Amiodaron","Amitriptylin","Atorvastatin","Rosuvastatin","Candesartan","Valsartan","Losartan","Metoprolol","Bisoprolol","Propranolol","Enalapril","Captopril","Lisinopril","Vitamin D","Prednison","Magnesium","Torasemid","Furosemid","Glimepirid","Digoxin","Digitoxin","Hydroxyzin","Hydralazin"])==0,p.evaluate("()=>IJ.dupes(['Digoxin','Digitoxin','Prednison','Prednisolon'].map(n=>({name:n})))"))
    ok("Vitamin D und B12 kein Doppel",C(["Vitamin D 20 µg","Vitamin B12 25 µg","Vitamin B6"])==0 and C(["Vitamin D 20 µg","Vitamin D3"])<=1 and C(["Vitamin D","vitamin d 20 µg"])==1)
    nav(p,"nahrung"); s=t(p); ok("Mengen",all(x in s for x in ("höchstens 3 g am Tag","höchstens 25 µg am Tag","höchstens 20 µg am Tag","höchstens 250 mg am Tag","höchstens 6,5 mg am Tag","höchstens 40 µg am Tag"))); ok("Kreatin-Hinweis Niere","Erst den Nierenwert prüfen lassen" in s); ok("kein doppelter Hinweis",s.count("Vorher den Nierenwert prüfen lassen")==0); ok("Ibuprofen und Kalium","Ibuprofen" in s and "Kaliumtabletten" in s); p.screenshot(path="shots/h-nahrung.png",full_page=True)
    p.click("[data-a=neadd][data-k=kreatin]"); p.wait_for_timeout(300); p.click("#dlg [value='']"); p.wait_for_timeout(400); g=lambda:json.loads(d.execute("SELECT v FROM kv WHERE uid=2 AND k='tabletten'").fetchone()[0]); ok("Noch nicht: nichts eingetragen",len(g()["drugs"])==6)
    nav(k,"nahrung/2"); ok("Kind sieht Hinweise","Für Papa" in t(k)); k.click("[data-a=neadd][data-k=d]"); k.wait_for_timeout(300); k.click("#dlg [value=ja]"); k.wait_for_timeout(700); x=g(); ok("Vitamin D eingetragen, Rest unverändert",len(x["drugs"])==7 and x["drugs"][6]["name"]=="Vitamin D 20 µg" and x["slots"]["mittags"]["on"] and x["slots"]["abends"]["time"]=="20:00" and x["drugs"][:6]==pl["drugs"],x); ok("Steht im Plan","Steht im Plan" in t(k))
    p.reload(); p.wait_for_timeout(900); nav(p,"heute"); ok("auf Heute zum Abhaken","Vitamin D 20 µg" in t(p)); nav(k,"nahrung/3"); ok("ohne Erlaubnis kein Zugriff","Dein Blick" in t(k)); nav(m,"nahrung"); ok("Mama ohne Plan keine Hinweise","Wegen des Tablettenplans" not in t(m))
    nav(p,"tabletten"); p.select_option("[name=d2_morgens]","0.5"); p.select_option("[name=d5_morgens]","1.5"); p.locator("[name=d2_morgens]").scroll_into_view_if_needed(); p.screenshot(path="shots/h-halb.png"); p.click("text=Plan speichern"); p.wait_for_timeout(900); ok("halbe gespeichert",g()["drugs"][2]["n"]=={"morgens":0.5,"abends":1} and g()["drugs"][5]["n"]["morgens"]==1.5,g()["drugs"][2]); nav(p,"heute"); ok("Anzeige ½ und 1½","½ Tablette" in t(p) and "1½ Tabletten" in t(p)); p.screenshot(path="shots/h-heute.png")
    for w,xl in ((360,0),(360,1)):
        for q,l in ((p,["nahrung","tabletten","heute","mehr"]),(k,["heute","nahrung/2","plan/2","person/2"]),(m,["nahrung"])):
            q.set_viewport_size(dict(width=w,height=640)); q.evaluate("x=>document.documentElement.classList.toggle('xl',!!x)",xl)
            for h in l:
                nav(q,h); r=q.evaluate(CON); 
                if r['c'] or r['o'] or r['s'] or r['sw']>0 or re.search('undefined|NaN',t(q)): print("AUFFÄLLIG",xl,h,r)
    print("Fehler",er); b.close()
from PIL import Image
im=Image.open('shots/h-nahrung.png').convert('RGB'); h=im.height; s=Image.new('RGB',(420*3,h//3+5),'white'); [s.paste(im.crop((0,i*h//3,412,(i+1)*h//3)),(i*420,0)) for i in range(3)]; s.save('h1.png'); a=[Image.open(f'shots/h-{x}.png').convert('RGB') for x in ('halb','heute')]; s=Image.new('RGB',(840,915)); [s.paste(i,(n*420,0)) for n,i in enumerate(a)]; s.save('h2.png')

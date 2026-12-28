import sqlite3,hashlib,time,json,datetime,subprocess
from playwright.sync_api import sync_playwright
from PIL import Image
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());T=datetime.date.today()
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
for u in(2,3): d.execute("INSERT OR REPLACE INTO kv VALUES(?,'start','{\"ok\":1}')",(u,));d.execute("INSERT OR REPLACE INTO kv VALUES(?,'teilen',?)",(u,json.dumps(dict(blutdruck=2,labor=2,gewicht=2,bewegung=2) if u==2 else dict(blutdruck=0,labor=0,gewicht=0,bewegung=0))));d.execute("DELETE FROM entries WHERE uid=? AND type IN('bp','lab','hr','weight','steps')",(u,))
D=["2025-01-14","2025-06-20","2025-11-03","2026-02-11","2026-05-19","2026-09-30","2026-12-01","2026-12-15"]
W=dict(chol=([231,240,228,221,215,209,212,205],"unter 200"),ldl=([160,166,151,149,142,131,128,None],"unter 116"),hdl=([44,45,47,46,49,51,50,52],"über 40"),tri=([180,None,150,160,140,133,120,118],"unter 150"),krea=([0.98,1.02,1.11,None,1.05,1.08,1.3,1.01],"0,70 - 1,20"),k=([4.1,4.4,4.2,3.3,4.5,4.6,4.4,4.2],"3,5 - 5,1"),hba1c=([5.9,None,6.1,None,None,5.8,None,5.7],""),vitd=([18.2,None,None,33,None,None,None,None],"30 - 100"))
n=0
def add(t,ts,a,b=None,c=None,m=None):
    global n;n+=1;d.execute("INSERT INTO entries(uid,type,ts,v1,v2,v3,meta,source,ext_id,created) VALUES(2,?,?,?,?,?,?,'app',?,0)",(t,ts,a,b,c,m,f"tf{n}"))
for k,(v,r) in W.items():
    for i,x in enumerate(v):
        if x is not None: add('lab',D[i]+"T08:00:00",x,m=json.dumps(dict(w=k,**(dict(r=r) if r else {}))))
for i in range(1,200):
    q=T-datetime.timedelta(days=i);ts=q.isoformat()+"T08:10:00"
    if i%3==0: add('bp',ts,142-(200-i)//14,84-(200-i)//30,66+i%5)
    if i%14==0: add('weight',ts,86.4-(200-i)/60)
    add('steps',q.isoformat()+"T12:00:00",5000+i*7)
d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    def ctx(c,h):
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);p=x.new_page();p.on("pageerror",lambda e:er.append(str(e)));p.on("console",lambda m:er.append(m.text) if m.type=="error" else 0);p.goto(U+"#"+h);p.wait_for_timeout(1500);return p
    t=lambda p:p.inner_text("#app")
    k=ctx('k','werte/2');k.click("text=Alle Werte im Zeitverlauf");k.wait_for_timeout(600);s=t(k)
    ok("8 Tage als Spalten",k.locator(".tw >> nth=0").locator("thead th").count()==9);ok("neuester sichtbar",k.evaluate("()=>{const w=document.querySelector('.tw');return w.scrollLeft>0&&w.scrollLeft+w.clientWidth>=w.scrollWidth-2}"))
    ok("Zusammenfassung","2 von 8 Blutwerten" in s,s[:500]);ok("Zelle hoch",k.locator(".tf .hi").first.inner_text().startswith("231"));ok("Monate","Schritte am Tag" in s and "Gewicht" in s);k.screenshot(path="shots/f1.png",full_page=True)
    for a,e in(("tafpdf","pdf"),("tafxls","xlsx")):
        with k.expect_download() as dl: k.click(f"[data-a={a}]")
        print(dl.value.suggested_filename);dl.value.save_as("tafel."+e)
    k.click(".tf a >> text=LDL-Cholesterin");k.wait_for_timeout(500);k.screenshot(path="shots/f2.png");ok("Einzelwert","128 mg/dl" in t(k))
    k.evaluate("()=>{location.hash='tafel/3'}");k.wait_for_timeout(400);ok("Mama privat bleibt privat","noch privat" in t(k) and ".tf" not in t(k))
    x=ctx('x','labor');x.click("text=Alle Werte im Zeitverlauf");x.wait_for_timeout(500);ok("auch bei Papa","Blutfette" in t(x));x.click(".tf a >> text=Kreatinin");x.wait_for_timeout(400);ok("Papa Einzelwert","Kreatinin" in t(x))
    for w in(320,820):
        k.set_viewport_size(dict(width=w,height=800));k.evaluate("()=>{location.hash='tafel/2'}");k.wait_for_timeout(400);ok(f"kein Überlauf {w}",k.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"));k.screenshot(path=f"shots/f{w}.png")
    d.execute("DELETE FROM entries WHERE type='lab' AND uid=2 AND ts<'2026-12-15'");d.commit();k.reload();k.wait_for_timeout(1300);ok("ein einziger Tag",k.locator(".tw >> nth=0").locator("thead th").count()==2)
    print("Fehler",er);b.close()
import openpyxl;w=openpyxl.load_workbook("tafel.xlsx");print([ (s.title,s.max_row,s.max_column) for s in w]);[print([c.value for c in r]) for r in list(w["Blutwerte"].rows)[:4]]
subprocess.run("pdftoppm -r 70 -png tafel.pdf tafel",shell=True)
a=Image.open("shots/f1.png").convert("RGB");s=Image.new("RGB",(1250,1500),"white");s.paste(a.crop((0,0,412,1500)),(0,0));s.paste(a.crop((0,1500,412,3000)),(417,0));s.paste(Image.open("shots/f2.png").convert("RGB"),(834,0));s.save("f.png")

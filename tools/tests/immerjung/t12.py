import sqlite3,hashlib,time,json,datetime
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());T=datetime.date.today().isoformat()
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
def plan(names):
    pl=dict(slots=dict(morgens=dict(on=True,time="08:00"),abends=dict(on=True,time="20:00")),drugs=[dict(id=f"m{i}",name=n,n=dict(morgens=1,abends=1)) for i,n in enumerate(names)])
    d.execute("INSERT OR REPLACE INTO kv VALUES(2,'tabletten',?)",(json.dumps(pl),));d.commit()
for k,v in (("device_app",{"v":99,"bg":True,"akku":True}),("start",{"ok":1}),("hilfe",True),("device_hash","x"),("device_last",T+"T21:40:00")): d.execute("INSERT OR REPLACE INTO kv VALUES(2,?,?)",(k,json.dumps(v)))
d.execute("INSERT OR REPLACE INTO kv VALUES(3,'start','{\"ok\":1}')");d.execute("DELETE FROM entries WHERE type='steps'")
c=[x[1] for x in d.execute("PRAGMA table_info(entries)")];d.execute("INSERT INTO entries(uid,type,ts,v1,source,ext_id,created) VALUES(2,'steps',?,4230,'handy','hc:t',?)",(T+"T12:00:00",now));d.commit()
G=lambda:json.loads(d.execute("SELECT v FROM kv WHERE uid=2 AND k='tabletten'").fetchone()[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    def ctx(c):
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);p=x.new_page();p.on("pageerror",lambda e:er.append(str(e)));p.goto(U);p.wait_for_timeout(1500);return p
    t=lambda p:p.inner_text("#app")
    plan(["Ramipiril","Amlodipin","Ramipiril"]);p,k,m=ctx('x'),ctx('k'),ctx('y')
    s=t(p);ok("Schritte ganz oben","4.230" in s and s.index("4.230")<s.index("von"),s[:200]);ok("km und Vergleich","3 km" in s and "Runden im Stadion" in s,s[:200]);ok("Schritte beim Kind oben","4.230" in t(k) and t(k).index("4.230")<t(k).index("Zweimal"),t(k)[:300]);ok("Mama ohne Handy","Handy verbinden" in t(m),t(m)[:250])
    ok("gleicher Name","steht Ramipiril zweimal" in s);p.screenshot(path="shots/s-papa.png",full_page=True);k.screenshot(path="shots/s-kind.png",full_page=True);m.screenshot(path="shots/s-mama.png")
    p.click("[data-a=dupweg]");p.wait_for_timeout(300);p.click("#dlg [value='']");p.wait_for_timeout(300);ok("Nichts ändern",len(G()["drugs"])==3)
    k.click("[data-a=dupweg]");k.wait_for_timeout(300);k.screenshot(path="shots/s-dlg.png");k.click("#dlg button >> nth=0");k.wait_for_timeout(1200);x=G();ok("vom Kind entfernt",[a["id"] for a in x["drugs"]]==["m0","m1"],x);ok("Hinweis weg","Zweimal" not in t(k))
    plan(["Ramipiril","Ramipril"]);p.reload();p.wait_for_timeout(1500);p.click("[data-a=dupweg]");p.wait_for_timeout(300);p.click("#dlg [value=m0]");p.wait_for_timeout(1000);ok("gewählter Eintrag weg",[a["name"] for a in G()["drugs"]]==["Ramipril"]);ok("Hinweis weg",not "Zweimal" in t(p))
    plan(["Ramipril 5","Ramipril 2,5"]);p.reload();p.wait_for_timeout(1500);p.click("[data-a=dupok]");p.wait_for_timeout(300);p.click("#dlg [value=ja]");p.wait_for_timeout(1000);ok("beide richtig",len(G()["drugs"])==2 and G()["okdup"] and "Zweimal" not in t(p));k.reload();k.wait_for_timeout(1500);ok("auch beim Kind weg","Zweimal" not in t(k))
    for app,w in ((None,"Zusatz-App erneuern"),({"v":9,"bg":False,"akku":True},"Automatisch übertragen einschalten"),({"v":9,"bg":True,"akku":False},"Automatisch übertragen einschalten"),({"v":9,"bg":True,"akku":True},None)):
        d.execute("DELETE FROM kv WHERE uid=2 AND k='device_app'");app and d.execute("INSERT INTO kv VALUES(2,'device_app',?)",(json.dumps(app),));d.commit();p.evaluate("()=>{location.hash='heute'}");p.reload();p.wait_for_timeout(1000);ok(f"Heute {app}",(w in t(p)) if w else "übertragen einschalten" not in t(p) and "erneuern" not in t(p));p.evaluate("()=>{location.hash='handy'}");p.wait_for_timeout(300);ok(f"Handy-Seite {app}",("Bitte einmal erneuern" in t(p))==(app is None) and ("Noch ein Schritt" in t(p))==bool(app and not app["bg"]))
        k.evaluate("()=>{location.hash='schritte/2'}");k.reload();k.wait_for_timeout(1000);ok(f"Kind {app}","Übertragung vom Handy" in t(k) and ("veraltet" in t(k))==(app is None))
        if app is None: k.screenshot(path="shots/h1.png");p.screenshot(path="shots/h2.png")
    print("Fehler",er);b.close()
from PIL import Image
a=[Image.open(f"shots/s-{x}.png").convert("RGB").crop((0,0,412,1100)) for x in("papa","kind","mama","dlg")];s=Image.new("RGB",(1660,1100),"white");[s.paste(i,(n*415,0)) for n,i in enumerate(a)];s.save("s1.png")

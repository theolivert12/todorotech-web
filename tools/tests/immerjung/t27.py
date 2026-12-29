"""Tabletten: Haken überstehen sofortiges Schließen, alte Tage bleiben bei Planänderungen gleich, heute zählt nur Fälliges."""
import sqlite3,hashlib,time,json,datetime as D
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else str(x)[:600])
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());H=D.date.today();T=lambda o:(H+D.timedelta(days=o)).isoformat()
for c,u in (('k',1),('x',2)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
def kv(u,k,v): d.execute("INSERT OR REPLACE INTO kv VALUES(?,?,?)",(u,k,json.dumps(v)))
sl=lambda **z:{s:dict(on=True,time=t,note="") for s,t in z.items()}
dr=lambda i,*s:dict(id=i,name="Probe "+i,n={x:1 for x in s},**{"from":T(-20)})
kv(2,'start',{"ok":1});kv(2,'hilfe',True);kv(2,'teilen',dict(tabletten=2));kv(2,'tabletten',dict(slots=sl(morgens="00:00"),drugs=[dr(i,'morgens') for i in "abcde"]))
d.execute("DELETE FROM entries WHERE uid=2");d.execute("DELETE FROM kv WHERE uid=2 AND k='plan_alt'")
for i in "abcde": d.execute("INSERT INTO entries(uid,type,ts,meta,source,ext_id,created) VALUES(2,'tabl',?,'{\"slot\":\"morgens\"}','app',?,'x')",(T(-1)+"T08:00:00",f"tabl:{T(-1)}:morgens:{i}"))
d.commit()
n=lambda q="tabl:"+T(0): d.execute("SELECT COUNT(*) FROM entries WHERE uid=2 AND ext_id LIKE ?",(q+"%",)).fetchone()[0]
api="async([r,b])=>{const x=await fetch('api/?r='+r,b?{method:'POST',headers:{'X-IJ':'1'},body:JSON.stringify(b)}:{});return [x.status,await x.json()]}"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={};C={}
    for c in 'kx':
        x=C[c]=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)))
    k,p=P['k'],P['x']
    tipp="i=>document.querySelector(`.tb[data-id=${i}]`).click()"
    # 1: Senden hängt, App wird sofort geschlossen
    p.goto(U+"#heute");p.wait_for_selector(".tb");p.wait_for_timeout(700);C['x'].route("**/api/?r=entries",lambda r:None)
    for i in "abc": p.evaluate(tipp,i)
    p.close();ok("vor dem Neuöffnen nichts auf dem Server",n()==0,n());C['x'].unroute("**/api/?r=entries")
    p=C['x'].new_page();p.on("pageerror",lambda e:er.append(str(e)));p.goto(U+"#heute");p.wait_for_selector(".tb");p.wait_for_timeout(1500)
    ok("3 Haken nach dem Neuöffnen gesendet",n()==3,n());ok("und sichtbar",p.locator(".tb.on").count()==3);ok("Warteschlange leer",p.evaluate("JSON.parse(localStorage['ij.queue']||'[]').length")==0)
    # 2: Haken setzen und gleich wieder entfernen, dann alle
    p.evaluate(tipp,"d");p.wait_for_timeout(900);p.evaluate(tipp,"d");p.wait_for_timeout(300);p.click("#dlg [value=ja]");p.wait_for_timeout(900);ok("Haken entfernt bleibt entfernt",n()==3,n())
    for i in "de": p.evaluate(tipp,i)
    p.wait_for_timeout(1500);ok("alle 5",n()==5,n());ok("Stein da",d.execute("SELECT COUNT(*) FROM bricks WHERE uid=2 AND day=? AND task='pill'",(T(0),)).fetchone()[0]==1)
    # 3: Abgelehnter Eintrag blockiert die Warteschlange nicht
    p.evaluate("localStorage['ij.queue']=JSON.stringify([{type:'gibtsnicht',ts:'2026-01-01T00:00:00',ext_id:'q1'}])");p.reload();p.wait_for_selector(".tb");p.wait_for_timeout(1200);ok("Unbekanntes verworfen",p.evaluate("JSON.parse(localStorage['ij.queue']).length")==0)
    # 4: Plan ändern: drei alte Tabletten zusätzlich am späten Abend
    woche=lambda:" ".join(k.locator(".week").first.inner_text().split())
    k.goto(U+"#person/2");k.wait_for_timeout(1200);ok("vorher gestern 5/5, heute 5/5",woche().count("5/5")==2,woche())
    neu=dict(slots=sl(morgens="00:00",nachts="23:59"),drugs=[dr(i,'morgens',*(['nachts'] if i in "abc" else [])) for i in "abcde"])
    ok("Plan gespeichert",k.evaluate(api,["kv",dict(k="tabletten",id=2,v=neu)])[0]==200);k.reload();k.wait_for_timeout(1200);ok("nachher gestern weiter 5/5, heute ohne die Nacht 5/5",woche().count("5/5")==2 and "8" not in woche(),woche())
    q=[x for x in k.evaluate(api,["data",None])[1]["people"] if x["id"]==2][0];ok("alter Plan ohne Namen",len(q["plan_alt"])==1 and "Probe" not in json.dumps(q["plan_alt"]),q["plan_alt"])
    k.evaluate(api,["kv",dict(k="tabletten",id=2,v={**neu,"drugs":neu["drugs"][1:]})]);q=[x for x in k.evaluate(api,["data",None])[1]["people"] if x["id"]==2][0];ok("zweite Änderung am selben Tag lässt gestern stehen",len(q["plan_alt"])==1 and len(q["plan_alt"][0]["s"]["morgens"]["drugs"])==5)
    p.goto(U+"#tabletten");p.reload();p.wait_for_timeout(1200);ok("Eltern: gestern 5 von 5","5 von 5" in p.locator("#h7 details").first.inner_text(),p.locator("#h7 details").first.inner_text())
    # 5: Vergangener Tag: Haken verschwindet nur nach Rückfrage, Behalten steht zuerst
    g="tabl:"+T(-1);p.locator("#h7 summary").first.click();p.locator("#h7 .tb.on").first.click();p.wait_for_timeout(400);ok("Behalten zuerst","behalten" in p.locator("#dlg button").first.inner_text());p.locator("#dlg button").first.click();p.wait_for_timeout(700);ok("behalten: noch 5",n(g)==5,n(g))
    p.screenshot(path="shots/t27-alt.png");p.locator("#h7 .tb.on").first.click();p.click("#dlg [value=ja]");p.wait_for_timeout(900);ok("entfernt: noch 4",n(g)==4,n(g));z=d.execute("SELECT meta FROM log WHERE uid=2 AND k='weg' ORDER BY id DESC LIMIT 1").fetchone()[0];ok("Protokoll mit Kennung",json.loads(z).get("x","").startswith(g),z)
    p.locator("#h7 .tb:not(.on)").first.click();p.wait_for_timeout(900);ok("nachgetragen: wieder 5",n(g)==5,n(g))
    p.goto(U+"#heute");p.wait_for_timeout(700);p.locator(".tb.on").first.click();p.wait_for_timeout(400);p.screenshot(path="shots/t27-rueckfrage.png");p.keyboard.press("Escape")
    k.goto(U+f"#tag/2/{T(-1)}");k.wait_for_timeout(1000);t=k.inner_text("#app");ok("Tagesansicht 5 von 5","5 von 5" in t,t)
    ok("keine Fehler",not er,er);b.close()

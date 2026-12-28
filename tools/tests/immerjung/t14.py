import sqlite3,hashlib,time,json,datetime
from playwright.sync_api import sync_playwright
from PIL import Image
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());T=datetime.datetime.now()
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
for u in(2,3):
    d.execute("INSERT OR REPLACE INTO kv VALUES(?,'start','{\"ok\":1}')",(u,));d.execute("DELETE FROM kv WHERE uid=? AND k IN('teilen','bitte')",(u,));d.execute("DELETE FROM entries WHERE uid=? AND type IN('bp','lab','hr')",(u,))
for i in range(12): 
    ts=(T-datetime.timedelta(days=i,minutes=5)).strftime("%Y-%m-%dT%H:%M:%S");d.execute("INSERT INTO entries(uid,type,ts,v1,v2,v3,source,ext_id,created) VALUES(2,'bp',?,?,?,?,'app',?,0)",(ts,125+i,75+i%5,64+i%7,f"b{i}"))
d.execute("INSERT INTO entries(uid,type,ts,v1,meta,source,ext_id,created) VALUES(2,'lab','2026-11-03T12:00:00',88,'{\"w\":\"ldl\"}','app','l1',0)");d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    def ctx(c,h):
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);p=x.new_page();p.on("pageerror",lambda e:er.append(str(e)));p.goto(U+"#"+h);p.wait_for_timeout(1500);return p
    t=lambda p:p.inner_text("#app");post=lambda p,r,v:p.evaluate("([r,v])=>fetch('api/?r='+r,{method:'POST',headers:{'X-IJ':'1','Content-Type':'application/json'},body:JSON.stringify(v)}).then(async x=>[x.status,await x.text()])",[r,v])
    raw=lambda p:p.evaluate("()=>fetch('api/?r=data').then(x=>x.text())")
    k=ctx('k','werte/2');s=t(k);ok("privat ohne Werte","noch privat" in s and "125" not in s,s);ok("Server gibt nichts heraus",'"bp"' not in raw(k) and '"lab"' not in raw(k))
    ok("Kind kann nicht selbst freigeben",post(k,"bitte_antwort",{"ja":["blutdruck"]})[0]==403 and '"bp"' not in raw(k));r=post(k,"kv",{"k":"teilen","v":{"blutdruck":2},"uid":2});ok("Kind kann Freigabe nicht setzen",'"bp"' not in raw(k),r)
    ok("privat: kein PDF",k.locator("[data-a=wpdf]").count()==0);k.screenshot(path="shots/w1.png");k.click("[data-a=bitte]");k.wait_for_timeout(900);ok("Frage gestellt","Du hast gefragt" in t(k));ok("nicht zweimal am Tag",post(k,"bitte",{"id":2})[0]>=400)
    y=ctx('y','heute');ok("Mama sieht Papas Frage nicht","möchte deine Werte" not in t(y));ok("Mama kann nicht für Papa antworten",post(y,"bitte_antwort",{"ja":["blutdruck"]})[0]>=400)
    x=ctx('x','heute');ok("Papa sieht Frage","möchte deine Werte sehen" in t(x),t(x)[:300]);x.screenshot(path="shots/w2.png",full_page=True);x.click("text=Ja, zeigen");x.wait_for_timeout(900);ok("Frage weg","möchte deine Werte" not in t(x))
    k.reload();k.wait_for_timeout(1500);s=t(k);ok("alles sichtbar",all(z in s for z in("125 zu 75","Puls 64","Puls: zuletzt 64","88 mg/dl","Alle 12 Messungen")),s[:600]);k.screenshot(path="shots/w3.png",full_page=True);d.execute("INSERT OR REPLACE INTO kv VALUES(2,'hilfe','true')");d.execute("INSERT OR REPLACE INTO kv VALUES(2,'tabletten',?)",(json.dumps(dict(slots=dict(morgens=dict(on=True,time="08:00")),drugs=[dict(id="q",name="Ramipril Żółć (5 mg)",n=dict(morgens=0.25)),dict(id="r",name="Torasemid",n=dict(morgens=1.5))])),));d.commit();k.reload();k.wait_for_timeout(1500)
    k.click("[data-a=wpdf]");k.wait_for_timeout(300)
    with k.expect_download() as dl: k.click("#dlg [value='90']")
    print(dl.value.suggested_filename);dl.value.save_as("kind.pdf")
    k.wait_for_timeout(300);k.click("[data-a=wmehr]");k.wait_for_timeout(300);ok("alle 12",t(k).count(" zu ")>=13)
    k.evaluate("()=>{location.hash='heute'}");k.wait_for_timeout(400);ok("Überblick mit Puls","Puls 64" in t(k));k.screenshot(path="shots/w4.png",full_page=True)
    k.evaluate("()=>{location.hash='werte/3'}");k.wait_for_timeout(300);k.click("[data-a=bitte]");k.wait_for_timeout(800);y.reload();y.wait_for_timeout(1500);y.click("text=Nein, privat lassen");y.wait_for_timeout(800);k.reload();k.wait_for_timeout(1500);ok("Nein bleibt privat","noch privat" in t(k) and "schon gefragt" in t(k))
    for w in(320,820):
        k.set_viewport_size(dict(width=w,height=800));k.evaluate("()=>{location.hash='werte/2'}");k.wait_for_timeout(300);ok(f"kein Überlauf {w}",k.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"))
    print("Fehler",er);b.close()
a=[Image.open(f"shots/w{n}.png").convert("RGB") for n in(1,2,3,4)];H=min(1900,max(i.height for i in a));s=Image.new("RGB",(1660,H),"white");[s.paste(i,(n*415,0)) for n,i in enumerate(a)];s.save("w.png")

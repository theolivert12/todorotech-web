import sqlite3,hashlib,time,json,urllib.request
from playwright.sync_api import sync_playwright
from PIL import Image
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());tk="ijdev_2_"+"a"*32
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
for u in(2,3): d.execute("INSERT OR REPLACE INTO kv VALUES(?,'start','{\"ok\":1}')",(u,))
d.execute("DELETE FROM kv WHERE k IN('alarm','tel')");d.execute("INSERT OR REPLACE INTO kv VALUES(2,'device_hash',?)",(json.dumps(hashlib.sha256(tk.encode()).hexdigest()),));d.commit()
def dev(id,art):
    r=urllib.request.Request(U+"api/?r=alarm",data=json.dumps(dict(id=id,art=art)).encode(),headers={"X-Fit":"1","X-Fit-Token":tk,"Content-Type":"application/json"});return json.loads(urllib.request.urlopen(r).read())
A=lambda:json.loads(d.execute("SELECT v FROM kv WHERE uid=2 AND k='alarm'").fetchone()[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    def ctx(c,h):
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);p=x.new_page();p.on("pageerror",lambda e:er.append(str(e)));p.goto(U+"#"+h);p.wait_for_timeout(1500);return p
    t=lambda p:p.inner_text("#app");post=lambda p,r,v:p.evaluate("([r,v])=>fetch('api/?r='+r,{method:'POST',headers:{'X-IJ':'1','Content-Type':'application/json'},body:JSON.stringify(v)}).then(async x=>[x.status,await x.text()])",[r,v])
    k=ctx('k','einrichten');ok("Karte Einrichten","Sturz-Alarm aus" in t(k));k.fill("[name=tel]","0171 1234567");k.click("[data-f=tel] button");k.wait_for_timeout(700);ok("Nummer",json.loads(d.execute("SELECT v FROM kv WHERE uid=1 AND k='tel'").fetchone()[0])=="01711234567")
    ok("Kind löst keinen Alarm aus",post(k,"alarm",dict(id="q",art="hilfe"))[0]==403)
    x=ctx('x','heute');ok("Knopf auf Heute","Hilfe rufen" in t(x));x.screenshot(path="shots/n1.png");x.click("text=Hilfe rufen");x.wait_for_timeout(1500);ok("zählt herunter","wird benachrichtigt" in t(x));x.click("text=Abbrechen");x.wait_for_timeout(5500);ok("Abbruch sendet nichts",d.execute("SELECT COUNT(*) FROM kv WHERE k='alarm'").fetchone()[0]==0)
    x.click("text=Hilfe rufen");x.wait_for_timeout(1200);x.screenshot(path="shots/n2.png");x.wait_for_timeout(6500);ok("ohne Mitteilungen ehrlich","kam nicht an" in t(x) and "Oli anrufen" in t(x) or "keine Mitteilungen" in t(x),t(x));ok("trotzdem gespeichert",A()["art"]=="hilfe");x.screenshot(path="shots/n3.png")
    k.evaluate("()=>{location.hash='heute'}");k.reload();k.wait_for_timeout(1200);ok("Kind sieht Hilferuf oben","braucht Hilfe" in t(k) and t(k).index("braucht Hilfe")<t(k).index("Schritte heute"));k.screenshot(path="shots/n4.png");k.click("[data-a=gesehen]");k.wait_for_timeout(900);ok("gemeldet",A()["gesehen"] and "Du hast dich gemeldet" in t(k))
    d.execute("DELETE FROM kv WHERE k='alarm'");d.commit();r=dev("s1","moeglich");ok("möglich",A()["art"]=="moeglich" and r["name"]=="Oli" and r["tel"]=="01711234567",r);dev("s1","keine");ok("keine Antwort",A()["art"]=="keine");dev("s1","moeglich");ok("fällt nicht zurück",A()["art"]=="keine");dev("s1","ok");ok("Entwarnung",A()["art"]=="ok");r=dev("s1","keine");ok("nach Entwarnung still",A()["art"]=="ok" and r["stumm"]);r=dev("s2","ok");ok("Ok ohne Meldung bleibt still",r["stumm"]);dev("s3","probe");k.reload();k.wait_for_timeout(1000);ok("Probe sichtbar","Probe-Alarm" in t(k))
    dev("s4","hilfe");ok("höchstens 12 Wiederholungen",[dev("s4","hilfe")["stumm"] for _ in range(13)][-1]);y=ctx('y','heute');ok("Mama sieht Papas Alarm nicht",'"alarm":{' not in y.evaluate("()=>fetch('api/?r=data').then(x=>x.text())"));ok("Mama kann nicht bestätigen",post(y,"alarm_gesehen",dict(id=2))[0]==403)
    print("Fehler",er);b.close()
a=[Image.open(f"shots/n{n}.png").convert("RGB") for n in(1,2,3,4)];s=Image.new("RGB",(1660,915),"white");[s.paste(i,(n*415,0)) for n,i in enumerate(a)];s.save("n.png")

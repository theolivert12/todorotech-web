"""Zustellung: Empfang bestätigen, Probe nur durch die geplante Aufgabe, Seite „Kommt alles an?“, Service Worker."""
import sqlite3,hashlib,time,json,urllib.request
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10,isolation_level=None);now=int(time.time());Q=lambda s,*a:d.execute(s,a).fetchall()
for c,u in (('k',1),('x',2)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
d.execute("INSERT OR REPLACE INTO kv VALUES(2,'start','{\"ok\":1}')");d.execute("DELETE FROM subs")
api="async([r,b])=>{const x=await fetch('api/?r='+r,b?{method:'POST',headers:{'X-IJ':'1'},body:JSON.stringify(b)}:{});return [x.status,await x.json()]}"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c in 'kx':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",timezone_id="Europe/Berlin",permissions=["notifications"]);x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)));P[c].goto(U);P[c].wait_for_timeout(1200)
    k,p=P['k'],P['x'];ok("Probe ohne Einschalten abgelehnt",k.evaluate(api,["push_probe",{}])[0]==400)
    d.execute("INSERT INTO subs(uid,endpoint,p256dh,auth,created) VALUES(1,'https://127.0.0.1:9/x','x','x','x')")
    k.evaluate("()=>{location.hash='ankunft'}");k.wait_for_selector("[data-a=probe]");k.click("[data-a=probe]");k.wait_for_timeout(700);ok("bestellt","Probe ist bestellt" in k.inner_text("#app"))
    k.evaluate(api,["data",None]);cron=lambda:urllib.request.urlopen(U+"api/?r=cron").read();cron();ok("nicht zu früh und nicht beim Öffnen",not Q("SELECT 1 FROM pushlog WHERE titel LIKE 'Probe%'"));d.execute("UPDATE kv SET v=? WHERE k='probe'",(str(now-1),));k.evaluate(api,["data",None]);time.sleep(.5);ok("Öffnen der App verschickt sie nicht",not Q("SELECT 1 FROM pushlog WHERE titel LIKE 'Probe%'"));cron();cron();r=Q("SELECT titel,code,da FROM pushlog WHERE titel LIKE 'Probe%'");ok("geplante Aufgabe verschickt einmal, Fehler vermerkt",r==[("Probe bei geschlossener App",0,None)],r)
    d.execute("INSERT INTO pushlog VALUES('abc',1,'Papa: 1 Kilometer geschafft',?,201,NULL)",(now-1200,));d.execute("INSERT INTO pushlog VALUES('alt',1,'Mama: 1 Kilometer geschafft',?,201,NULL)",(now-60,))
    p.evaluate(api,["push_da",{"id":"abc"}]);ok("fremde Bestätigung zählt nicht",Q("SELECT da FROM pushlog WHERE id='abc'")==[(None,)]);ok("Eltern: Liste gesperrt",p.evaluate(api,["push_liste",None])[0]==403)
    # echter Empfang im Service Worker
    cdp=k.context.new_cdp_session(k);V=[];cdp.on("ServiceWorker.workerRegistrationUpdated",lambda e:V.extend(e["registrations"]));cdp.send("ServiceWorker.enable");k.wait_for_timeout(500);cdp.send("ServiceWorker.deliverPushMessage",dict(origin="http://127.0.0.1:8097",registrationId=V[-1]["registrationId"],data=json.dumps(dict(id="abc",title="Papa: 1 Kilometer geschafft",body="x",tag="km-2"))));k.wait_for_timeout(1200)
    ok("Handy bestätigt Empfang",Q("SELECT da FROM pushlog WHERE id='abc'")[0][0],Q("SELECT * FROM pushlog"));ok("Mitteilung wird gezeigt",k.evaluate("async()=>(await (await navigator.serviceWorker.ready).getNotifications()).map(n=>n.title)")==["Papa: 1 Kilometer geschafft"])
    k.evaluate("()=>{location.hash='einrichten'}");k.wait_for_timeout(300);k.reload();k.wait_for_timeout(900);k.click("a[href='#ankunft']");k.wait_for_timeout(900);t=k.inner_text("#pl");ok("Anzeige","20 Minuten später" in t and "noch nicht bestätigt" in t and "nicht verschickt (0)" in t,t);ok("Breite",k.evaluate("document.documentElement.scrollWidth<=innerWidth"));k.screenshot(path="shots/a1.png",full_page=True)
    ok("keine Fehler",not er,er);b.close()

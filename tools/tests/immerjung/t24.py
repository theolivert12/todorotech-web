"""Statistik des Kindes: Kennzahlen, Zeitverlauf, Uhrzeiten, Tag im Detail, Schritte je Stunde, Freigaben."""
import sqlite3,hashlib,time,json,datetime as D
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else str(x)[:900])
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());H=D.date.today();T=lambda o:(H+D.timedelta(days=o)).isoformat()
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
tl=dict(blutdruck=2,tabletten=2,bewegung=2,uebungen=2,alltag=2,stimmung=2,gewicht=0,labor=2)
def kv(u,k,v): d.execute("INSERT OR REPLACE INTO kv VALUES(?,?,?)",(u,k,json.dumps(v)))
for u in(2,3): kv(u,'start',{"ok":1});kv(u,'teilen',tl);kv(u,'hilfe',True);kv(u,'ziele',dict(steps=5000));kv(u,'treffs',[]);d.execute("DELETE FROM entries WHERE uid=?",(u,))
kv(2,'tabletten',dict(slots=dict(morgens=dict(on=True,time="08:00",note=""),abends=dict(on=True,time="19:00",note="")),drugs=[dict(id='a',name='Probetab A',n=dict(morgens=1),**{'from':T(-300)}),dict(id='b',name='Probetab <b>B',n=dict(morgens=1,abends=1),**{'from':T(-300)})]))
kv(3,'tabletten',dict(slots={},drugs=[]))
d.execute("DELETE FROM kv WHERE k='plan_alt'");d.execute("DELETE FROM log");n=0
def add(o,t,h,v=None,v2=None,v3=None,m=None,q='app',x=None,tag=None):
    global n;n+=1;d.execute("INSERT INTO entries(uid,type,ts,v1,v2,v3,meta,source,ext_id,created) VALUES(2,?,?,?,?,?,?,?,?,?)",(t,T(o)+"T"+h+":00",v,v2,v3,json.dumps(m) if m else None,q,x or f"st{n}",T(o)+"T"+h+":00"))
for o in range(-200,0):
    add(o,'steps',"12:00",6000 if o>=-7 else 4000,m=dict(exerciseMin=50 if o>=-7 else 40,langMin=22),q='healthconnect',x='hc:steps:'+T(o))
    add(o,'tabl',"08:10",m=dict(slot='morgens',id='a',name='Probetab A'),x=f"tabl:{T(o)}:morgens:a");add(o,'tabl',"08:12",m=dict(slot='morgens',id='b',name='x'),x=f"tabl:{T(o)}:morgens:b",q='mitteilung')
    if o%2: d.execute("INSERT INTO entries(uid,type,ts,meta,source,ext_id,created) VALUES(2,'tabl',?,?,'app',?,'x')",(T(o+1)+"T00:20:00",json.dumps(dict(slot='abends',id='b')),f"tabl:{T(o)}:abends:b"))
    if o%3==0: add(o,'bp',"07:30",140,82,70);add(o,'bp',"07:32",130,80,68,q='foto')
    if o%2==0: add(o,'ex',"10:00",30,m=dict(ex='bein'));add(o,'ex',"10:02",30,m=dict(ex='stuhl'))
    add(o,'weight',"07:00",95,q='healthconnect')
add(-1,'quiz',"16:00",4,m=dict(g='rechnen',max=5));add(-1,'act',"14:30",45,m=dict(art='Garten'));add(-1,'treff',"17:00",m=dict(wer='<img src=x onerror=alert(1)>'));add(-1,'sleep',"07:00",7,x='hc:sleep:'+T(-1),q='healthconnect');add(-1,'lab',"08:00",14.7,m=dict(w='hb'))
for h,s in (("07:15",800),("07:30",800),("10:15",2500),("15:45",6000)): d.execute("INSERT INTO log(uid,at,k,meta) VALUES(2,?,'sync',?)",(T(-1)+"T"+h+":00",json.dumps(dict(t='steps',s=s,neu=0))))
d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c in 'kxy':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",timezone_id="Europe/Berlin",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)));P[c].goto(U);P[c].wait_for_timeout(900)
    k=P['k'];t=lambda:" ".join(k.inner_text("#app").split())
    def to(h,w=700): k.evaluate("h=>{location.hash=h}",h);k.wait_for_timeout(w);return t()
    k.click("text=Statistik >> nth=0");k.wait_for_timeout(600);s=t();k.screenshot(path="shots/st1.png",full_page=True)
    ok("Kennzahl Schritte","Schritte am Tag 6.000 50 % mehr als sonst (4.000)" in s,s);ok("Kennzahl Bewegung","56 Min. 41 % mehr als sonst (40 Min.)" in s,s)
    a=sum(2+(o%2) for o in range(-7,0))/21*100;ok("Kennzahl Tabletten",f"Tabletten abgehakt {a:.0f} %" in s,s)
    nb=sum(2 for o in range(-7,0) if o%3==0);ok("Kennzahl Blutdruck",f"Blutdruck 135 zu 81 {nb} Messungen, 4 Wochen davor 135 zu 81" in s,s)
    ge=sum(1 for o in range(-7,0) if o%2==0);ok("Sturzvorbeugung",f"Gleichgewicht geübt an {ge} Tagen, Ziel 3" in s and f"Kraft geübt an {ge} Tagen, Ziel 2 ✓" in s,s)
    ok("Gewicht und Schlaf privat","95 kg" not in s and "Privat und deshalb nicht dabei: Gewicht, Schlaf" in s and "7 Std" not in s,s)
    ok("Uhrzeiten","Tabletten am Morgen geplant 08:00 meist 8:12 Uhr" in s and "Tabletten am Abend geplant 19:00 meist 0:20 Uhr" in s and "Blutdruck, erste Messung meist 7:30 Uhr" in s,s)
    ok("Tage","Heute" in s and "6.000 Schritte, 95 Min. Bewegung, Tabletten 3 von 3" in s,s)
    for n,z in ((7,"Woche"),(30,"Monat"),(90,"3 Monate"),(365,"Jahr")):
        k.click(f"[data-a=stzeit][data-v='{n}']");k.wait_for_timeout(250)
        for w in k.eval_on_selector_all("[data-a=stwas]","l=>l.map(e=>e.dataset.v)"):
            k.click(f"[data-a=stwas][data-v={w}]");k.wait_for_timeout(120);h=k.inner_html("#app");ok(f"{z} {w}","svgw" in h and "NaN" not in h and "undefined" not in h and "null" not in h and "Infinity" not in h)
            if w in("steps","bp","tabl"): k.locator("section.card:has(svg.svgw)").first.screenshot(path=f"shots/st-{n}-{w}.png")
    s=to('tag/2/'+T(-1),1100);k.screenshot(path="shots/st2.png",full_page=True)
    ok("Tag Überblick",all(z in s for z in("Gestern","6.000 4,2 km, Ziel geschafft","Bewegung 95 Minuten","Längster Spaziergang 22 Minuten","3 von 3 abgehakt")),s)
    ok("Tag Ablauf",all(z in s for z in("08:10 Probetab A am Morgen abgehakt","08:12 Probetab <b>B am Morgen abgehakt über die Erinnerung","nach Mitternacht","16:00 Kopftraining: Kopfrechnen, 4 von 5 richtig","14:30 Garten, 45 Minuten","Unter Leuten: <img","Hämoglobin")),s)
    ok("Schlaf bleibt privat","Schlaf 7" not in s);ok("Schritte je Stunde",k.evaluate("()=>document.querySelector('#gang svg').getAttribute('aria-label')").count("bis")>=15 and "10 bis 11 Uhr 1.700" in k.get_attribute("#gang svg","aria-label") and "15 bis 16 Uhr 3.500" in k.get_attribute("#gang svg","aria-label"),k.inner_html("#gang")[:900])
    k.click("[aria-label='Tag davor']");k.wait_for_timeout(600);s=t();ok("Tag davor","Nicht abgehakt: am Abend: Probetab <b>B" in s and "Ablauf" in s,s);k.fill("#tagd",T(-9));k.wait_for_timeout(600);ok("Datum wählen",k.evaluate("()=>location.hash").endswith(T(-9)))
    s=to('tag/2/quatsch');ok("falsches Datum zeigt heute","Heute," in s,s);s=to('tag/2/2001-01-01');ok("sehr altes Datum",len(s)>50);s=to('statistik/3');ok("Mama leer","noch keine Daten" in s,s)
    s=to('aktivitaet/2',900);ok("Knopf in Aktivität","Statistik und Zeitverlauf" in s,s);ok("Tag verlinkt",k.locator(".akt a").count()>0)
    g=lambda p,r:p.evaluate("r=>fetch('api/?r='+r).then(async x=>[x.status,await x.text()])",r)
    ok("Eltern dürfen Tagesgang nicht",g(P['x'],'tagesgang&id=3&tag='+T(-1))[0]==403);ok("Datum geprüft",g(k,"tagesgang&id=2&tag=x'")[0]==400);kv(2,'teilen',{**tl,'bewegung':1,'tabletten':1});d.commit();ok("Bewegung privat: kein Tagesgang",g(k,'tagesgang&id=2&tag='+T(-1))[1]=='{"liste":[]}')
    k.reload();k.wait_for_timeout(900);s=to('tag/2/'+T(-1));ok("privat: nichts davon im Tag","Schritte" not in s and "Probetab" not in s and "Garten" not in s,s);s=to('statistik/2');ok("privat: nicht in Statistik","Schritte am Tag" not in s and "Tabletten abgehakt" not in s and "Blutdruck" in s,s);kv(2,'teilen',tl);d.commit();k.reload();k.wait_for_timeout(900)
    for w in(320,820):
        for h in('heute','statistik/2','tag/2/'+T(-1),'aktivitaet/2'): k.set_viewport_size(dict(width=w,height=800));to(h);ok(f"kein Überlauf {w} {h[:9]}",k.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"))
    x=P['x'];x.evaluate("()=>{location.hash='statistik/3'}");x.wait_for_timeout(500);ok("Eltern sehen die Seite nicht","Statistik" not in x.inner_text("#app") and x.locator("#tabs a").count()==4)
    ok("keine Fehler",not er,er);b.close()

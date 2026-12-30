"""PDF-Ausgaben mit Diagrammen: viele, wenige und keine Werte, Eltern und Kind, Freigaben. Braucht pdftotext und pdftoppm (poppler)."""
import sqlite3,hashlib,time,json,datetime as D,subprocess,math
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else str(x)[:900])
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());H=D.date.today();n=0
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
def kv(u,k,v): d.execute("INSERT OR REPLACE INTO kv VALUES(?,?,?)",(u,k,json.dumps(v)))
def add(u,t,ts,a,b=None,c=None,m=None):
    global n;n+=1;d.execute("INSERT INTO entries(uid,type,ts,v1,v2,v3,meta,source,ext_id,created) VALUES(?,?,?,?,?,?,?,'app',?,0)",(u,t,ts,a,b,c,json.dumps(m) if m else None,f"pd{n}"))
for u in (2,3): kv(u,'start',{"ok":1});kv(u,'teilen',dict(blutdruck=2,labor=2,gewicht=2,bewegung=2,tabletten=2));d.execute("DELETE FROM entries WHERE uid=?",(u,))
kv(2,'tabletten',dict(slots=dict(morgens=dict(on=True,time="08:00")),drugs=[dict(id="q",name="Probe (5 mg) Żółć",n=dict(morgens=0.5))]))
for i in range(0,330):
    q=(H-D.timedelta(days=i)).isoformat()
    if i%2==0 and not 150<i<200:
        w=round(5*math.sin(i/9)); add(2,'bp',q+"T00:00:10",130+w+i//25,79+w//2+i//50,66+i%7)
        if i: add(2,'bp',q+"T19:40:00",127+w+i//25,77+w//2,68+i%5)
    if i%6==0: add(2,'weight',q+"T00:00:10",84+i/60)
    if i: add(2,'steps',q+"T12:00:00",5200+(i*37)%2600)
for k,r,V in (("ldl","unter 116",[160,151,142,128,112]),("chol","unter 200",[231,228,215,209,196]),("hdl","über 40",[44,47,49,51,52]),("krea","0,70 - 1,20",[.98,1.02,1.31,1.05,1.01]),("hba1c","",[6.1,5.9,5.8,5.7]),("k","3,5 - 5,1",[4.4])):
    for i,v in enumerate(V): add(2,'lab',(H-D.timedelta(days=30+(len(V)-1-i)*120)).isoformat()+"T08:00:00",v,m=dict(w=k,**(dict(r=r) if r else {})))
d.commit()
def lies(f):
    r=subprocess.run(["pdftotext","-layout",f,"-"],capture_output=True,text=True);z=subprocess.run(["pdftoppm","-r","80","-png",f,"shots/"+f[:-4]],capture_output=True,text=True);ok(f+" ist fehlerfrei",not r.stderr and not z.stderr,r.stderr+z.stderr);ok(f+" ohne kaputte Zahlen","NaN" not in r.stdout and "undefined" not in r.stdout and "Invalid" not in r.stdout,r.stdout);return r.stdout
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c in 'kxy':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",timezone_id="Europe/Berlin",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)))
    def auf(p,h): p.goto(U+"#"+h);p.reload();p.wait_for_timeout(1400)
    def arzt(p,z,f):
        auf(p,"arzt");p.click(f"[data-pick=zr] [data-v='{z}']")
        with p.expect_download() as dl: p.click("[data-a=pdf]")
        dl.value.save_as(f);return lies(f)
    def tafel(p,i,f):
        auf(p,f"tafel/{i}" if p is P['k'] else "tafel")
        with p.expect_download() as dl: p.click("[data-a=tafpdf]")
        dl.value.save_as(f);return lies(f)
    x=P['x'];s=arzt(x,30,"a30.pdf");ok("1 Monat: Tage und Wochen","nach Tagen" in s and "nach Kalenderwochen" in s and "nach Monaten" not in s,s)
    s=arzt(x,90,"a90.pdf");ok("3 Monate: alle drei",all(t in s for t in("nach Tagen","nach Kalenderwochen","nach Monaten","KW ","Oben","Unten","Puls","Grenze 135")),s)
    ok("Kalenderwoche wie im Kalender",f"KW {H.isocalendar()[1]}" in s,s)
    s=arzt(x,365,"a365.pdf");ok("1 Jahr: Wochen und Monate","nach Tagen" not in s and "nach Monaten" in s,s);ok("alles Bisherige bleibt",all(t in s for t in("Morgens","Abends","Probe (5 mg)","LDL-Cholesterin","Alle Messungen","Uhrzeit")),s);ok("Kopfzeile auf jeder Seite",s.count("Uhrzeit")>1)
    s=tafel(x,2,"t2.pdf");ok("Tafel: Diagramme und Tabellen",all(t in s for t in("nach Kalenderwochen","Gewicht und Schritte","Blutwerte im Zeitverlauf","Durchschnitt je Monat")),s)
    k=P['k'];auf(k,"werte/2");k.click("[data-a=wpdf]");k.wait_for_timeout(300)
    with k.expect_download() as dl: k.click("#dlg [value='90']")
    dl.value.save_as("k90.pdf");s=lies("k90.pdf");ok("Kind bekommt dieselben Diagramme","nach Kalenderwochen" in s,s)
    kv(2,'teilen',dict(blutdruck=0,labor=2,tabletten=0));d.commit();auf(k,"werte/2");k.click("[data-a=wpdf]");k.wait_for_timeout(300)
    with k.expect_download() as dl: k.click("#dlg [value='90']")
    dl.value.save_as("klab.pdf");s=lies("klab.pdf");ok("Privates bleibt privat","mmHg" not in s and "Puls" not in s and "Probe" not in s and "LDL" in s,s)
    y=P['y'];s=arzt(y,90,"leer.pdf");ok("keine Werte","Keine Blutdruck-Messungen" in s,s)
    add(3,'bp',H.isoformat()+"T00:00:05",131,82,None);d.commit();s=arzt(y,90,"eins.pdf");ok("eine Messung: Hinweis statt Diagramm","an zwei Tagen" in s and "131" in s,s);tafel(y,3,"t3.pdf")
    add(3,'bp',(H-D.timedelta(days=9)).isoformat()+"T08:00:00",190,101,None);add(3,'hr',(H-D.timedelta(days=4)).isoformat()+"T08:00:00",58);d.commit();s=arzt(y,30,"zwei.pdf");ok("zwei Messungen: Diagramm","nach Tagen" in s,s)
    print("Fehler",er);ok("keine JS-Fehler",not er,er);b.close()

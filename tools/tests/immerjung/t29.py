"""Kind trägt fehlende Tabletten-Haken nach: nur Fehlendes, leere Tage bleiben leer, Rechte."""
import sqlite3,hashlib,time,json,datetime as D
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else str(x)[:600])
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());H=D.date.today();T=lambda o:(H+D.timedelta(days=o)).isoformat()
for c,u in (('k',1),('x',2)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
def kv(u,k,v): d.execute("INSERT OR REPLACE INTO kv VALUES(?,?,?)",(u,k,json.dumps(v)));d.commit()
S={**{i:'morgens' for i in 'abcd'},'e':'mittags',**{i:'abends' for i in 'fgh'}};Z=dict(morgens="00:00",mittags="00:00",abends="00:00",nachts="23:59")
kv(2,'start',{"ok":1});kv(2,'hilfe',True);kv(2,'teilen',dict(tabletten=2));d.execute("DELETE FROM entries WHERE uid=2");d.execute("DELETE FROM kv WHERE uid=2 AND k='plan_alt'")
kv(2,'tabletten',dict(slots={s:dict(on=True,time=t,note="") for s,t in Z.items()},drugs=[dict(id=i,name="Probe "+i,n={s:1},**{"from":T(-20)}) for i,s in {**S,'z':'nachts'}.items()]))
def hak(o,l):
    for i in l: d.execute("INSERT INTO entries(uid,type,ts,meta,source,ext_id,created) VALUES(2,'tabl',?,?,'app',?,'x')",(T(o)+"T07:11:00",json.dumps(dict(slot=S[i],id=i)),f"tabl:{T(o)}:{S[i]}:{i}"))
hak(-2,"abcde");hak(-1,"abcde");hak(0,"fgh");d.commit()
R=lambda q="":d.execute("SELECT ext_id,ts,source FROM entries WHERE uid=2 AND type='tabl' AND ext_id LIKE ? ORDER BY ext_id",(f"tabl:{q}%",)).fetchall()
api="async([r,b])=>{const x=await fetch('api/?r='+r,{method:'POST',headers:{'X-IJ':'1'},body:JSON.stringify(b)});return x.status}"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c in 'kx':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",timezone_id="Europe/Berlin",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)))
    k,p=P['k'],P['x'];alt=R();k.goto(U+"#person/2");k.wait_for_selector("[data-a=tnach]");k.click("[data-a=tnach]");k.wait_for_timeout(300);t=k.inner_text("#dlg")
    ok("drei Tage zur Auswahl",k.locator("#dlg button").count()==5 and "Heute: 5" in t and "Gestern: 4" in t,t);k.screenshot(path="shots/t29.png")
    k.locator("#dlg button").last.click();k.wait_for_timeout(500);ok("Abbrechen ändert nichts",R()==alt)
    k.click("[data-a=tnach]");k.click("#dlg [value=alle]");k.wait_for_timeout(1500);n=R()
    ok("vorhandene unverändert",all(x in n for x in alt));ok("nichts doppelt",len({x[0] for x in n})==len(n));ok("vergangene Tage voll, heute nur Fälliges",(len(R(T(-2))),len(R(T(-1))),len(R(T(0))))==(9,9,8),[len(R(T(o))) for o in(-2,-1,0)])
    ok("Tage davor leer",len(n)==26,len(n));ok("als nachgetragen markiert",all(x[2]=='kind' for x in n if x not in alt));t=k.inner_text("#app");ok("Anzeige",t.count("nachgetragen")==5 and t.count("9/9")==2 and "8/8" in t and "07:11" in t,t);ok("Knopf weg",k.locator("[data-a=tnach]").count()==0)
    ok("noch einmal: nichts Neues",k.evaluate(api,["tabl_nach",dict(id=2,tage=[T(-1),T(0)])])==200 and R()==n)
    ok("Tag vor dem ersten Haken abgelehnt",k.evaluate(api,["tabl_nach",dict(id=2,tage=[T(-3)])])==400);ok("Zukunft abgelehnt",k.evaluate(api,["tabl_nach",dict(id=2,tage=[T(1)])])==400);ok("Eltern gesperrt",(p.goto(U),p.evaluate(api,["tabl_nach",dict(id=2,tage=[T(0)])]))[1]==403)
    p.goto(U+"#heute");p.wait_for_timeout(1200);ok("Eltern sehen „Nachgetragen“","Nachgetragen" in p.inner_text("#app"))
    # Statistik: Nachgetragenes zählt als genommen, aber nicht bei den Uhrzeiten. Echte Haken morgens 07:11, Plan 00:00; dazu ein alter Nachtrag der Eltern
    d.execute("UPDATE entries SET created=ts WHERE uid=2 AND source='app'");d.commit()
    for o in (-3,-4,-5):
        hak(o,"abcd");d.execute("UPDATE entries SET created=ts WHERE uid=2 AND created='x'")
        d.execute("INSERT INTO entries(uid,type,ts,meta,source,ext_id,created) VALUES(2,'tabl',?,?,'app',?,?)",(T(o)+"T00:00:00",json.dumps(dict(slot='mittags',id='e')),f"tabl:{T(o)}:mittags:e",T(0)+"T09:00:00"))
    d.commit();txt=lambda h:(k.goto(U+h),k.reload(),k.wait_for_timeout(1300)," ".join(k.inner_text("#app").split()))[3]
    t=txt("#statistik/2");i=t.find("Übliche Uhrzeiten");u=t[i:i+700];ok("übliche Uhrzeit morgens echt","am Morgen geplant 00:00 meist 7:11 Uhr an 5 Tagen" in u,u);ok("Mittag nur echte Zeiten","am Mittag geplant 00:00 meist 7:11 Uhr an 2 Tagen" in u,u);ok("Kennzahl nennt Nachträge","nachgetragen" in t[:i],t[:i])
    t=txt(f"#tag/2/{T(-1)}");ok("Tag: 9 von 9, davon 4","9 von 9 abgehakt davon 4 nachgetragen" in t,t);ok("Ablauf ohne falsche Uhrzeit",t.count("von dir nachgetragen")==4 and "00:00" not in t,t)
    t=txt(f"#tag/2/{T(-3)}");ok("alter Nachtrag der Eltern erkannt","davon 1 nachgetragen" in t and "07:11" in t and "00:00" not in t,t)
    w=k.evaluate("async()=>JSON.stringify(await(await fetch('api/?r=bericht')).json())");ok("Wochenbericht nennt Nachträge","davon 11 nachgetragen" in w,w)
    p.goto(U+"#tabletten");p.reload();p.wait_for_timeout(1000);p.evaluate("d=>document.querySelector(`details[data-d='${d}']`).open=true",T(-3));p.evaluate("d=>document.querySelector(`[data-a=nach][data-d='${d}'][data-id=f]`).click()",T(-3));p.wait_for_timeout(1000)
    ok("Nachtrag der Eltern gekennzeichnet",d.execute("SELECT source FROM entries WHERE uid=2 AND ext_id=?",(f"tabl:{T(-3)}:abends:f",)).fetchone()==('nachtrag',));n=R()
    kv(2,'hilfe',False);ok("ohne Erlaubnis gesperrt",k.evaluate(api,["tabl_nach",dict(id=2,tage=[T(0)])])==403);kv(2,'hilfe',True);kv(2,'teilen',dict(tabletten=0));ok("ohne Freigabe gesperrt",k.evaluate(api,["tabl_nach",dict(id=2,tage=[T(0)])])==403)
    ok("unverändert",R()==n);ok("keine Fehler",not er,er);b.close()

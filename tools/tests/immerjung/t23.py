"""Tagesziel Bewegung: 45 Minuten, Extra-Ziel 60, für beide Eltern; Anzeige, Ändern, Ansicht des Kindes."""
import sqlite3,hashlib,time,json
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());D=time.strftime("%Y-%m-%d")
d.execute("DELETE FROM kv WHERE uid IN(2,3) AND k='ziele'")
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
for u in (2,3): d.execute("INSERT OR REPLACE INTO kv VALUES(?,'start','{\"ok\":1}')",(u,));d.execute("INSERT OR REPLACE INTO kv VALUES(?,'teilen','{\"bewegung\":2}')",(u,))
d.commit()
def z(u,geh,steps=2800):
    d.execute("DELETE FROM entries WHERE uid=? AND type IN('steps','walk','act') AND ts>=?",(u,D));d.execute("INSERT INTO entries(uid,type,ts,v1,meta,source,ext_id,created) VALUES(?,'steps',?,?,?,'app','tz1',0)",(u,D+"T00:01:00",steps,json.dumps(dict(exerciseMin=geh))));d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c in 'kxy':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)))
    def t(c,h): P[c].goto(U+"#"+h);P[c].reload();P[c].wait_for_timeout(1100);return " ".join(P[c].inner_text("#app").split())
    z(2,0,0);z(3,31)
    s=t('x','heute');ok("Papa ohne Minuten: Ziel steht da","Tagesziel: 45 Minuten Bewegung" in s,s)
    s=t('y','heute');ok("Mama 31 von 45","31 von 45 Minuten in Bewegung" in s,s)
    s=t('y','ausdauer');ok("Mama noch 14, Extra 60","Noch 14 Minuten bis zum Tagesziel. Extra-Ziel: 60 Minuten." in s and "von 150" in s,s);P['y'].screenshot(path="shots/tz1.png",full_page=True)
    z(2,45);s=t('x','ausdauer');ok("45 geschafft","Tagesziel geschafft! Noch 15 Minuten bis zum Extra-Ziel von 60." in s,s)
    s=t('k','heute');ok("Kind sieht beide","45 von 45 Min. Tagesziel geschafft" in s and "31 von 45 Min." in s,s);P['k'].screenshot(path="shots/tz2.png",full_page=True)
    z(2,60,9000);s=t('x','ausdauer');ok("60 geschafft","Auch das Extra-Ziel von 60 Minuten ist geschafft." in s,s)
    s=t('x','heute');ok("Heute mit Schritte-Ziel","Schritte-Ziel erreicht, 60 von 45 Minuten" in s,s);P['x'].screenshot(path="shots/tz3.png",full_page=True)
    ok("Kind sieht Extra-Ziel","Extra-Ziel geschafft" in t('k','heute'))
    t('y','ausdauer');[P['y'].click("[data-step=tz] [data-d='-1']") for _ in range(3)];P['y'].click("[data-a=tziel]");P['y'].wait_for_timeout(700);s=" ".join(P['y'].inner_text("#app").split());ok("Mama ändert auf 30","Tagesziel geschafft! Noch 29 Minuten" in s,s)
    [P['y'].click("[data-step=tx] [data-d='-1']") for _ in range(7)];P['y'].click("[data-a=tziel]");P['y'].wait_for_timeout(700);d.commit();g=json.loads(d.execute("SELECT v FROM kv WHERE uid=3 AND k='ziele'").fetchone()[0]);ok("Extra unter Tagesziel wird nicht gespeichert",g=={"tag":30,"extra":60},g)
    ok("Papa bleibt bei 45","von 45 Minuten" in t('x','ausdauer'));ok("keine Fehler",not er,er);b.close()

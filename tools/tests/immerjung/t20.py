import sqlite3,hashlib,time,json
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());D=time.strftime("%Y-%m-%d")
for c,u in (('k',1),('x',2)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
def z(steps,m,extra=[]):
    d.execute("DELETE FROM entries WHERE uid=2 AND type IN('steps','walk','act') AND ts>='2026-12-20'");L=[('steps',steps,json.dumps(m) if m else None)]+extra
    for i,(t,v,me) in enumerate(L): d.execute("INSERT INTO entries(uid,type,ts,v1,meta,source,ext_id,created) VALUES(2,?,?,?,?,'app',?,0)",(t,D+"T00:01:00",v,me,f"mn{i}"))
    d.execute("DELETE FROM kv WHERE uid=2 AND k='ziele'");d.execute("INSERT OR REPLACE INTO kv VALUES(2,'start','{\"ok\":1}')");d.execute("INSERT OR REPLACE INTO kv VALUES(2,'teilen','{\"bewegung\":2}')");d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c in 'kx':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)))
    def t(c,h): P[c].goto(U+"#"+h);P[c].reload();P[c].wait_for_timeout(1100);return P[c].inner_text("#app")
    z(2804,dict(exerciseMin=31));ok("Kind sieht 31","31 von 150" in t('k','heute'));ok("Papa sieht 31","31 von 150" in t('x','ausdauer'),t('x','ausdauer')[:200])
    z(2804,dict(exerciseMin=31),[('walk',20,None)]);ok("Spaziergang nicht doppelt","31 von 150" in t('k','heute'));z(2804,dict(exerciseMin=31),[('act',40,None)]);ok("Rad kommt dazu","71 von 150" in t('k','heute'))
    z(6000,None);ok("von Hand wie bisher","20 von 150" in t('k','heute'));print("Fehler",er);b.close()

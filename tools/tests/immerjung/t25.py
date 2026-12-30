"""Meldungen an das Kind über die Eltern: Regeln (melden_test.php), Schalter unter „Einrichten“, Seite Wochenbericht."""
import os,sqlite3,hashlib,time,json,subprocess,tempfile
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
r=subprocess.run(["php",os.environ["REPO"]+"/tools/tests/immerjung/melden_test.php"],env={**os.environ,"IJ_DATA_DIR":tempfile.mkdtemp()},capture_output=True,text=True)
print(r.stdout);ok("Regeln ohne PHP-Meldung",r.returncode==0 and r.stdout.count("OK")>30 and not r.stderr and "Warning" not in r.stdout and "Deprecated" not in r.stdout,r.stdout[-300:]+r.stderr[-300:])
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());T=lambda n:time.strftime("%Y-%m-%d",time.localtime(now-n*86400))
for c,u in (('k',1),('x',2)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
d.execute("DELETE FROM entries WHERE type='steps'");d.execute("INSERT OR REPLACE INTO kv VALUES(2,'teilen','{\"bewegung\":2,\"blutdruck\":0}')");d.execute("INSERT OR REPLACE INTO kv VALUES(2,'start','{\"ok\":1}')")
for n in range(1,30): d.execute("INSERT INTO entries(uid,type,ts,v1,meta,source,ext_id,created) VALUES(2,'steps',?,?,?,'app',?,0)",(T(n)+"T00:01:00",6000 if n<8 else 5000,json.dumps(dict(exerciseMin=50)),f"wb{n}"))
d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c in 'kx':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)))
    k,p=P['k'],P['x'];k.goto(U+"#einrichten");k.wait_for_selector("[data-a=melden]");ok("10 Schalter, alle an",k.locator("[data-a=melden][aria-checked=true]").count()==10)
    ok("Hinweis nicht freigegeben","Nicht freigegeben von Papa" in k.inner_text("[data-k=druck]"),k.inner_text("[data-k=druck]"));k.screenshot(path="shots/m1.png",full_page=True)
    k.click("[data-a=melden][data-k=schritte]");k.wait_for_selector("[data-k=schritte][aria-checked=false]");k.reload();k.wait_for_selector("[data-a=melden]");ok("bleibt aus",k.locator("[data-a=melden][aria-checked=false]").count()==1 and k.get_attribute("[data-k=schritte]","aria-checked")=="false")
    k.click("[data-a=melden][data-k=schritte]");k.wait_for_selector("[data-k=schritte][aria-checked=true]");k.click("a[href='#bericht']");k.wait_for_selector("#wb .card");t=k.inner_text("#app");ok("Bericht","6.000" in t and "20 % mehr als sonst" in t and "Das lief gut" in t and "Nicht freigegeben: Blutdruck" in t,t[:600]);k.screenshot(path="shots/m2.png",full_page=True)
    ok("nicht breiter als das Handy",k.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    api="async([r,b])=>{const x=await fetch('api/?r='+r,b?{method:'POST',headers:{'X-IJ':'1'},body:JSON.stringify(b)}:{});return x.status}"
    p.goto(U+"#heute");p.wait_for_timeout(1000);ok("Eltern: Bericht gesperrt",p.evaluate(api,["bericht",None])==403 and p.evaluate(api,["melden",dict(k="tabl",an=False)])==403);ok("falsche Meldung abgelehnt",k.evaluate(api,["melden",dict(k="xx",an=True)])==400)
    ok("Eltern-Ansicht ohne Meldungen","melden" not in p.evaluate("()=>Object.keys(IJ.S.d)"));ok("keine Fehler",not er,er);b.close()

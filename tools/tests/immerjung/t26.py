"""E-Mail bei Störungen der Übertragung: Regeln (pruefen_test.php), Karte unter „Einrichten“, Rechte. Verschickt nichts."""
import os,sqlite3,hashlib,time,subprocess,tempfile
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
r=subprocess.run(["php",os.environ["REPO"]+"/tools/tests/immerjung/pruefen_test.php"],env={**os.environ,"IJ_DATA_DIR":tempfile.mkdtemp()},capture_output=True,text=True)
print(r.stdout);ok("Regeln ohne PHP-Meldung",r.returncode==0 and r.stdout.count("OK")>=17 and "Warning" not in r.stdout+r.stderr and len(r.stderr.strip().splitlines())<=1,r.stdout[-300:]+r.stderr[-300:])
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time())
for c,u in (('k',1),('x',2)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
d.execute("INSERT OR REPLACE INTO kv VALUES(2,'start','{\"ok\":1}')");d.commit()
api="async([r,b])=>{const x=await fetch('api/?r='+r,{method:'POST',headers:{'X-IJ':'1'},body:JSON.stringify(b)});return x.status}"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c in 'kx':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)))
    k,p=P['k'],P['x'];k.goto(U+"#einrichten");k.wait_for_selector("[data-f=pruefmail]");ok("Probe erst mit Adresse",k.locator("[data-a=pruefmail_test]").count()==0 and k.evaluate(api,["pruefmail_test",{}])==400)
    k.fill("[name=mail]","kind@example.org");k.click("[data-f=pruefmail] button");k.wait_for_selector("[data-a=pruefmail_test]");k.reload();k.wait_for_selector("[data-a=pruefmail_test]");ok("Adresse bleibt",k.input_value("[name=mail]")=="kind@example.org");k.locator("[data-f=pruefmail]").screenshot(path="shots/p1.png")
    ok("falsche Adresse abgelehnt",k.evaluate(api,["pruefmail",dict(mail="kein at")])==400);ok("nicht breiter als das Handy",k.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    p.goto(U+"#heute");p.wait_for_timeout(1000);ok("Eltern gesperrt",p.evaluate(api,["pruefmail",dict(mail="a@example.org")])==403 and p.evaluate(api,["pruefmail_test",{}])==403);ok("Eltern sehen die Adresse nicht","pruef" not in p.evaluate("()=>Object.keys(IJ.S.d)"))
    k.fill("[name=mail]","");k.click("[data-f=pruefmail] button");k.wait_for_selector("[data-a=pruefmail_test]",state="detached");ok("abschalten",k.input_value("[name=mail]")=="");ok("keine Fehler",not er,er);b.close()

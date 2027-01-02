"""Blutdruck senken: Karte auf Heute, Tipps aufklappen, Warnhinweise, Wege zu den Seiten, nicht beim Kind."""
import sqlite3,hashlib,time
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else str(x)[:500])
d=sqlite3.connect('data/immerjung.sqlite',timeout=10,isolation_level=None);now=int(time.time())
for c,u in (('k',1),('x',2)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
d.execute("INSERT OR REPLACE INTO kv VALUES(2,'start','{\"ok\":1}')")
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c,w in (('k',412),('x',412),('s',330)):
        x=b.new_context(viewport=dict(width=w,height=915),device_scale_factor=2,locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value='x' if c=='s' else c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)));P[c].goto(U);P[c].wait_for_timeout(1200)
    p=P['x'];n=p.locator("a[href='#senken']");ok("Karte auf Heute",n.count()==1);p.screenshot(path="shots/b0.png",full_page=True);n.click();p.wait_for_timeout(400);t=p.inner_text("#app")
    ok("Tabletten-Hinweis sichtbar, vor den Tipps","Lass keine Tablette weg" in t and t.index("Tabletten weiter nehmen")<t.index("Das hilft auf Dauer"),t)
    p.screenshot(path="shots/b1.png",full_page=True);S=p.locator("details.tip");ok("8 Tipps, alle zu",S.count()==8 and p.locator("details[open]").count()==0)
    for i in range(8): S.nth(i).locator("summary").click()
    p.wait_for_timeout(400);t=p.inner_text("#app");ok("alle auf",p.locator("details[open]").count()==8);ok("Kalium nur mit Arzt","Salzersatz mit Kalium" in t and "Frag vorher deinen Arzt" in t);ok("Tagesziel","Dein Tagesziel sind 45 Minuten" in t,t);ok("nichts Kaputtes","undefined" not in p.inner_html("#app") and "NaN" not in t);p.screenshot(path="shots/b2.png",full_page=True)
    for h in p.eval_on_selector_all("#app a.btn","l=>l.map(a=>a.getAttribute('href'))"): p.evaluate("h=>{location.hash='senken'}",h);p.wait_for_timeout(200);p.evaluate("h=>{location.hash=h}",h);p.wait_for_timeout(300);ok("Weg "+h,"Hallo, " not in p.inner_text("#app") and p.locator("a[href='#senken']").count()==0 and p.locator("h1").count()==1)
    s=P['s'];s.evaluate("()=>{document.documentElement.classList.add('xl');location.hash='senken'}");s.wait_for_timeout(400);s.evaluate("()=>document.querySelectorAll('details').forEach(x=>x.open=true)");ok("schmales Handy, große Schrift",s.evaluate("document.documentElement.scrollWidth<=innerWidth"));s.screenshot(path="shots/b3.png",full_page=True)
    k=P['k'];ok("Kind ohne Karte",k.locator("a[href='#senken']").count()==0);ok("keine Fehler",not er,er);b.close()

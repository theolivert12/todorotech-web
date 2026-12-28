import sqlite3,hashlib,time,json,datetime
from playwright.sync_api import sync_playwright
from PIL import Image
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());T=datetime.datetime.now()
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
for u in(2,3): d.execute("INSERT OR REPLACE INTO kv VALUES(?,'start','{\"ok\":1}')",(u,));d.execute("INSERT OR REPLACE INTO kv VALUES(?,'teilen',?)",(u,json.dumps({k:2 for k in("blutdruck","labor","gewicht","bewegung","uebungen","alltag","steine")})));d.execute("INSERT OR REPLACE INTO kv VALUES(?,'hilfe','true')",(u,));d.execute("DELETE FROM entries WHERE uid=? AND type IN('bp','lab','hr','weight','steps','test')",(u,))
n=0
def add(t,ts,a,b=None,c=None,m=None,u=2):
    global n;n+=1;d.execute("INSERT INTO entries(uid,type,ts,v1,v2,v3,meta,source,ext_id,created) VALUES(?,?,?,?,?,?,?,'app',?,0)",(u,t,ts,a,b,c,m,f"dg{n}"))
add('lab',"2026-03-19T08:00:00",15.2,m='{"w":"hb","r":"13,5 bis 17,5"}');add('lab',"2026-09-30T08:00:00",23.7,m='{"w":"hb"}')
D=lambda i,h="08:00:00":(T-datetime.timedelta(days=i)).strftime("%Y-%m-%dT")+h
add('bp',D(1),112,60,82);add('bp',D(1,"18:00:00"),110,62,77);add('bp',D(0,"00:05:00"),150,75,70)
for i in range(7): add('steps',D(i,"00:01:00"),[8120,12345,3400,0,6900,10222,512][i]);add('steps',D(i,"00:01:00"),[4120,2345,7400,6100,900,1222,5512][i],u=3)
for i,w in enumerate((95.8,95.1,95.4,94.6,94.2,93.9,94.4,93.1,92.8,92.9)): add('weight',D(60-i*6),w)
for i,w in enumerate((9,11,10,13)): add('test',D(120-i*30),w)
d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    def ctx(c,h):
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);p=x.new_page();p.on("pageerror",lambda e:er.append(str(e)));p.goto(U+"#"+h);p.wait_for_timeout(1500);return p
    t=lambda p:p.inner_text("#app");to=lambda p,h:(p.evaluate("h=>{location.hash=h}",h),p.wait_for_timeout(500))
    k=ctx('k','laborwert/hb-2');s=t(k);ok("hoch erkannt","über dem Normalwert" in s and "Ungewöhnlich" in s,s);k.screenshot(path="shots/g1.png",full_page=True)
    to(k,'werte/2');k.screenshot(path="shots/g2.png",full_page=True)
    to(k,'schritte/2');k.screenshot(path="shots/g3.png",full_page=True);to(k,'person/2');k.screenshot(path="shots/g4.png",full_page=True)
    to(k,'laborwert/hb-2');k.locator("a.pill").first.click();k.wait_for_timeout(500);ok("vorausgefüllt",k.input_value("[name=n]")=="23,7" and k.input_value("[name=d]")=="2026-09-30")
    k.fill("[name=n]","24");k.click("[data-f=lab] button.btn:not(.o)");k.wait_for_timeout(500);ok("Rückfrage",k.locator("#dlg").inner_text().find("24")>=0);k.screenshot(path="shots/g5.png");k.click("#dlg button >> nth=0");k.wait_for_timeout(400)
    g=lambda:d.execute("SELECT ts,v1,meta FROM entries WHERE uid=2 AND type='lab' ORDER BY ts").fetchall();ok("nicht gespeichert",g()[1][1]==23.7,g())
    k.fill("[name=n]","14,7");k.click("[data-f=lab] button.btn:not(.o)");k.wait_for_timeout(1000);ok("korrigiert, nicht doppelt",len(g())==2 and g()[1][1]==14.7,g());ok("Warnung weg","Ungewöhnlich" not in t(k) and "14,7 g/dl" in t(k),t(k))
    x=ctx('x','zuzweit');x.screenshot(path="shots/g6.png",full_page=True);to(x,'gewicht');x.screenshot(path="shots/g7.png",full_page=True);to(x,'laborneu/k');x.fill("[name=n]","44");x.click("[data-f=lab] button.btn:not(.o)");x.wait_for_timeout(500);ok("unmögliche Zahl",len(g())==2)
    to(x,'aktiv');to(x,'blutdruck');x.screenshot(path="shots/g8.png",full_page=True)
    for w in(320,):
        for h in('werte/2','laborwert/hb-2'):
            k.set_viewport_size(dict(width=w,height=800));to(k,h);ok(f"kein Überlauf {h}",k.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"))
    print("Fehler",er);b.close()
def bl(L,o):
    a=[Image.open(f"shots/g{n}.png").convert("RGB") for n in L];H=min(1900,max(i.height for i in a));s=Image.new("RGB",(415*len(L),H),"white");[s.paste(i,(q*415,0)) for q,i in enumerate(a)];s.save(o)
bl((1,2,3,4),"g.png");bl((5,6,7,8),"h.png")

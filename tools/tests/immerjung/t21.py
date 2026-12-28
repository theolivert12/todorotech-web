import sqlite3,hashlib,time,json,datetime,sys
from playwright.sync_api import sync_playwright
from PIL import Image
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else str(x)[:700])
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());T=datetime.date.today();mo=T-datetime.timedelta(days=T.weekday())
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
for u in(2,3): d.execute("INSERT OR REPLACE INTO kv VALUES(?,'start','{\"ok\":1}')",(u,));d.execute("INSERT OR REPLACE INTO kv VALUES(?,'teilen','{\"bewegung\":2}')",(u,));d.execute("INSERT OR REPLACE INTO kv VALUES(?,'ziele','{\"steps\":5000}')",(u,))
n=0
def wipe(): d.execute("DELETE FROM entries WHERE uid IN(2,3) AND type IN('steps','walk')");d.commit()
def add(u,t,D,v,m=None):
    global n;n+=1;d.execute("INSERT INTO entries(uid,type,ts,v1,meta,source,ext_id,created) VALUES(?,?,?,?,?,'app',?,0)",(u,t,str(D)+"T00:01:00",v,json.dumps(m) if m else None,f"rs{n}"));d.commit()
def ab(D): d.execute("INSERT OR REPLACE INTO kv VALUES(0,'reise',?)",(json.dumps(json.dumps({"from":str(D)})),));d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c in 'kxy':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)))
    def t(c,h): P[c].goto(U+"#"+h);P[c].reload();P[c].wait_for_timeout(1200);return P[c].inner_text("#app")
    wipe();print("kv vorher",d.execute("SELECT v FROM kv WHERE uid=0 AND k='reise'").fetchall());ab(T)
    s=t('x','familie');ok("Start","am Start in Vaihingen" in s,s);s=t('x','zuzweit');ok("leer","Noch ist alles offen" in s and "Wer legt vor" in s,s)
    add(2,'steps',T,5200,dict(exerciseMin=50,langMin=22));add(3,'steps',T,3100,dict(langMin=34));add(2,'walk',T,25)
    s=t('x','zuzweit');ok("Papa führt","Du führst mit 1 zu 0" in s,s);ok("Spaziergang","25 Min." in s and "34 Min." in s and "10 Minuten mehr am Stück" in s,s);P['x'].screenshot(path="shots/r1.png",full_page=True)
    ok("Hinweis neue App nur ohne neue Version",("Neue Version laden" in s)==bool(json.loads((d.execute("SELECT v FROM kv WHERE uid=2 AND k='device_hash'").fetchone() or ['null'])[0])))
    s=t('y','zuzweit');ok("Mama Sicht","Papa führt mit 1 zu 0" in s and "Du liegst vorn" in s,s)
    s=t('x','familie');ok("Reise 5,8 km","5,8 km gegangen" in s and "bis Stuttgart Schlossplatz" in s,s);P['x'].screenshot(path="shots/r2.png",full_page=True)
    s=t('k','heute');ok("Kind Stand oben",all(z in s for z in("Challenges","Papa 1","Mama 34 Min.","5,8 von 677 km")) and s.index("Challenges")<s.index("Tabletten"),s);P['k'].screenshot(path="shots/r7.png");P['k'].click("text=Genauer ansehen");P['k'].wait_for_timeout(500);s=P['k'].inner_text("#app");ok("Kind Karten","Wochen-Duell" in s and "Zusammen nach Breslau" in s and "Deine Eltern sind" in s and "Spaziergang starten" not in s,s);P['k'].screenshot(path="shots/r5.png",full_page=True)
    ab(T-datetime.timedelta(days=40))
    for i in range(1,31): add(2,'steps',T-datetime.timedelta(days=i),9000);add(3,'steps',T-datetime.timedelta(days=i),7000)
    s=t('x','reise');km=(5200+3100+30*16000)*.0007;ok("Mitte",f"{km:.1f}".replace('.',',')+" von 677" in s and "✓ Plauen" in s and "✓ Zwickau" not in s,s);P['x'].screenshot(path="shots/r3.png",full_page=True)
    P['x'].goto(U+"#familie");P['x'].wait_for_timeout(600);P['x'].locator(".rk").screenshot(path="shots/r6.png")
    for i in range(31,40): add(2,'steps',T-datetime.timedelta(days=i),60000)
    s=t('x','reise');ok("angekommen","Geschafft" in s and "Noch einmal losgehen" in s,s);P['x'].screenshot(path="shots/r4.png",full_page=True);P['x'].click("[data-a=reiseneu]");P['x'].wait_for_timeout(300);P['x'].click("#dlg [value=ja]");P['x'].wait_for_timeout(900);ok("neu ab morgen","0 von 677" in P['x'].inner_text("#app"),P['x'].inner_text("#app")[:200])
    r=P['x'].evaluate("()=>fetch('api/?r=reise_neu',{method:'POST',headers:{'X-IJ':'1','Content-Type':'application/json'},body:'{}'}).then(x=>x.status)");ok("nicht unterwegs neu starten",r==400,r)
    d.execute("INSERT OR REPLACE INTO kv VALUES(3,'teilen','{\"bewegung\":0}')");d.commit();s=t('x','zuzweit');ok("privat: kein Duell","Wochen-Duell" not in s);d.execute("INSERT OR REPLACE INTO kv VALUES(3,'teilen','{\"bewegung\":2}')");d.commit()
    for w in(320,820):
        for h in('zuzweit','reise','familie'): P['x'].set_viewport_size(dict(width=w,height=800));t('x',h);ok(f"kein Überlauf {w} {h}",P['x'].evaluate("()=>document.documentElement.scrollWidth<=innerWidth"))
    print("Fehler",er);b.close()
a=[Image.open(f"shots/r{i}.png").convert("RGB") for i in(7,5,3,1)];s=Image.new("RGB",(1660,1900),"white");[s.paste(i.crop((0,0,412,1900)),(q*415,0)) for q,i in enumerate(a)];s.save("r.png")

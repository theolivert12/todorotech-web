import sqlite3,hashlib,time,json
from playwright.sync_api import sync_playwright
from PIL import Image
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());D=time.strftime("%Y-%m-%d")
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
def st(p,m,share='{}'):
    d.execute("DELETE FROM entries WHERE type='steps' AND ts>=?",(D,))
    for u,v in((2,p),(3,m)):
        d.execute("INSERT OR REPLACE INTO kv VALUES(?,'start','{\"ok\":1}')",(u,));d.execute("INSERT OR REPLACE INTO kv VALUES(?,'teilen',?)",(u,share))
        if v: d.execute("INSERT INTO entries(uid,type,ts,v1,source,ext_id,created) VALUES(?,'steps',?,?,'app',?,0)",(u,D+"T00:01:00",v,f"ps{u}"))
    d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    P={}
    for c in 'xy':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);p=P[c]=x.new_page();p.on("pageerror",lambda e:er.append(str(e)))
    def t(c): P[c].goto(U+"#heute");P[c].reload();P[c].wait_for_timeout(1200);return P[c].inner_text(".sk")
    st(4200,5500);s=t('x');ok("Papa sieht Mama","5.500" in s and "Mama liegt 1.300 Schritte vorn" in s and "13 Minuten" in s,s);P['x'].screenshot(path="shots/s1.png");s=t('y');ok("Mama sieht Papa","4.200" in s and "Du liegst 1.300" in s,s);P['y'].screenshot(path="shots/s2.png")
    P['y'].click(".sk a[href='#zuzweit']");P['y'].wait_for_timeout(400);ok("öffnet Vergleich","Diese Woche" in P['y'].inner_text("#app"))
    st(4200,0);ok("Mama ohne Schritte","noch keine Schritte" in t('x'));st(0,0);ok("beide null","zuerst los" in t('x'));st(3000,3000);ok("Gleichstand","Gleichstand" in t('x'))
    st(4200,5500,'{"bewegung":0}');s=t('x');ok("nicht geteilt: nichts","5.500" not in s and "Mama" not in s,s);st(4200,5500,'{"bewegung":1}');ok("nur untereinander geteilt","5.500" in t('x'));st(4200,5500)
    print("Fehler",er);b.close()
a=[Image.open(f"shots/s{n}.png").convert("RGB") for n in(1,2)]
try: a+=[Image.open("g.png").crop((0,0,1245,1300))]
except Exception: pass
s=Image.new("RGB",(2080,1300),"white");x=0
for i in a: s.paste(i,(x,0));x+=i.width+4
s.save("s.png")

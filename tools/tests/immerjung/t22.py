import sqlite3,hashlib,time,json,datetime,urllib.request
from playwright.sync_api import sync_playwright
from PIL import Image
U="http://127.0.0.1:8097/immerjung/";er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else str(x)[:900])
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);now=int(time.time());N=datetime.datetime.now()
for c,u in (('k',1),('x',2),('y',3)): d.execute("INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)",(hashlib.sha256(c.encode()).hexdigest(),u,now,now))
tk="ijdev_2_"+"a"*32
for u in(2,3): d.execute("INSERT OR REPLACE INTO kv VALUES(?,'start','{\"ok\":1}')",(u,));d.execute("INSERT OR REPLACE INTO kv VALUES(?,'teilen',?)",(u,json.dumps(dict(blutdruck=2,labor=2,tabletten=2,bewegung=2,uebungen=2,alltag=2,gewicht=0))));d.execute("INSERT OR REPLACE INTO kv VALUES(?,'hilfe','true')",(u,));d.execute("DELETE FROM entries WHERE uid=?",(u,))
d.execute("DELETE FROM log");d.execute("INSERT OR REPLACE INTO kv VALUES(2,'device_hash',?)",(json.dumps(hashlib.sha256(tk.encode()).hexdigest()),));d.commit()
def dev(s): 
    r=urllib.request.Request(U+"api/?r=entries",data=json.dumps(dict(items=[dict(type='steps',ts=N.strftime("%Y-%m-%dT12:00:00"),v1=s,source='healthconnect',ext_id='hc:steps:'+N.strftime("%Y-%m-%d"),upsert=True)],app=dict(v=13,bg=True,akku=True,sturz=False))).encode(),headers={"X-Fit":"1","X-Fit-Token":tk,"Content-Type":"application/json"});return json.loads(urllib.request.urlopen(r).read())
for s in(1000,1000,1000,2804,2804,3923): dev(s)
for i,m in enumerate((200,185,170,120,80,20)):
    d.execute("UPDATE log SET at=? WHERE id=(SELECT id FROM log ORDER BY id LIMIT 1 OFFSET ?)",((N-datetime.timedelta(minutes=m)).strftime("%Y-%m-%dT%H:%M:%S"),i))
d.commit();ok("Protokoll je Übertragung",d.execute("SELECT COUNT(*) FROM log WHERE k='sync'").fetchone()[0]==6)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);P={}
    for c in 'kxy':
        x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);P[c]=x.new_page();P[c].on("pageerror",lambda e:er.append(str(e)));P[c].goto(U);P[c].wait_for_timeout(900)
    t=lambda p:p.inner_text("#app");to=lambda p,h:(p.evaluate("h=>{location.hash=h}",h),p.wait_for_timeout(900));post=lambda p,r,v:p.evaluate("([r,v])=>fetch('api/?r='+r,{method:'POST',headers:{'X-IJ':'1','Content-Type':'application/json'},body:JSON.stringify(v)}).then(async x=>[x.status,await x.text()])",[r,v])
    k,x=P['k'],P['x'];D=N.strftime("%Y-%m-%d");ts=N.strftime("%Y-%m-%dT%H:%M:%S")
    e=lambda ty,ext,**z:dict(type=ty,ts=ts,source=z.pop('source','app'),ext_id=ext,**z)
    post(x,"entries",dict(items=[e('tabl',f"tabl:{D}:morgens:a",meta=dict(slot='morgens',id='a',name='Geheim')),e('tabl',f"tabl:{D}:morgens:b",meta=dict(slot='morgens',id='b',name='Geheim2')),e('bp','b1',v1=139,v2=80,v3=70,source='foto'),e('ex','e1',v1=30,meta=dict(ex='stuhl')),e('ex','e2',v1=30,meta=dict(ex='zehen')),e('weight','w1',v1=95),e('walk','wa1',v1=25),e('mood','m1',v1=4)]))
    r=post(k,"entries",dict(id=2,items=[dict(type='lab',ts='2026-09-30T08:00:00',v1=14.7,meta=dict(w='hb'),ext_id='lab:hb:x'),dict(type='lab',ts='2026-09-30T08:00:00',v1=82,meta=dict(w='ldl'),ext_id='lab:ldl:x')]));post(x,"entry_delete",dict(ext_id='wa1'));post(x,"message",dict(to=[1],text='Hallo',ext_id='ms1'))
    k.reload();k.wait_for_timeout(900);k.screenshot(path="shots/v1.png",full_page=True);k.click("#tabs >> text=Aktivität");k.wait_for_timeout(900);s=t(k)
    ok("Feed",all(z in s for z in("Tabletten am Morgen abgehakt","Blutdruck 139 zu 80, Puls 70","per Foto","2 Übungen:","2 Blutwerte","von dir eingetragen, für 30. September","1.119 Schritte dazu, jetzt 3.923","1.804 Schritte dazu, jetzt 2.804","2 Mal übertragen","3 Mal übertragen","Spaziergang gelöscht","Gruß an dich")),s)
    ok("Namen und Private nicht dabei","Geheim" not in s and "Gewicht 95" not in s and "Privat und deshalb nicht dabei: Gewicht" in s,s);raw=k.evaluate("()=>fetch('api/?r=protokoll&id=2').then(x=>x.text())");ok("Server schickt nichts Privates","Geheim" not in raw and '"weight"' not in raw)
    ok("Stand","Google Fit übertragen" in s and "aktuell" in s,s);k.screenshot(path="shots/v2.png",full_page=True)
    k.click("text=Automatisch");k.wait_for_timeout(200);s=t(k);ok("Filter automatisch","3.923" in s and "139 zu 80" not in s);k.click("text=Eingaben");k.wait_for_timeout(200);s=t(k);ok("Filter Eingaben","139 zu 80" in s and "Schritte dazu" not in s)
    k.click(".seg >> text=Mama");k.wait_for_timeout(900);s=t(k);ok("Mama leer","139 zu 80" not in s and "14 Tagen nichts" in s,s)
    ok("Eltern dürfen das Protokoll nicht lesen",x.evaluate("()=>fetch('api/?r=protokoll&id=3').then(x=>x.status)")==403);ok("Eltern bleiben groß",x.evaluate("()=>getComputedStyle(document.documentElement).fontSize")=="16px" and x.locator("#tabs a").count()==4 and k.evaluate("()=>getComputedStyle(document.documentElement).fontSize")=="13.5px")
    n=3
    for h in('werte/2','person/2','einrichten','challenges','tafel/2','gruss','schritte/2'): to(k,h);k.screenshot(path=f"shots/v{n}.png",full_page=True);n+=1
    to(k,'einrichten');k.click("text=Anzeigen");k.wait_for_timeout(600);s=k.inner_text("#spz");ok("Speicher","Zusammen" in s and "MB" in s,s);print(s.replace("\n"," "));ok("Speicher nur Kind",x.evaluate("()=>fetch('api/?r=speicher').then(x=>x.status)")==403)
    kl=k.evaluate("()=>[...document.querySelectorAll('button,a')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<40).map(e=>e.textContent.slice(0,30)+e.getBoundingClientRect().height)");print("klein:",kl)
    for w in(320,820):
        for h in('heute','aktivitaet/2','werte/2','person/2','einrichten','challenges','reise','tafel/2'): k.set_viewport_size(dict(width=w,height=800));to(k,h);ok(f"kein Überlauf {w} {h}",k.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"))
    print("Fehler",er);b.close()
def bl(L,o):
    s=Image.new("RGB",(415*len(L),1500),"white")
    for q,n in enumerate(L): i=Image.open(f"shots/v{n}.png").convert("RGB");s.paste(i.crop((0,0,412,1500)),(q*415,0))
    s.save(o)
bl((1,2,3,4),"v.png");bl((5,6,7,8),"w2.png")

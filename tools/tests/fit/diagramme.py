import sqlite3,subprocess,json,datetime,math,random,sys,urllib.request
from playwright.sync_api import sync_playwright
from PIL import Image
U="http://127.0.0.1:8098/fit/";er=[];random.seed(3)
urllib.request.urlopen(U+"api/?r=status").read()
h=subprocess.run(["php","-r","echo password_hash('testtesttest1',PASSWORD_DEFAULT);"],capture_output=True,text=True).stdout
a=sqlite3.connect('data/accounts.sqlite');d=sqlite3.connect('data/fit.sqlite')
a.execute("INSERT OR REPLACE INTO accounts(id,name,pw_hash,admin,created) VALUES(1,'test',?,1,'2026-01-01')",(h,));a.commit();d.execute("INSERT OR REPLACE INTO user VALUES(1,?,'2026-01-01')",(h,));d.execute("DELETE FROM entries");d.execute("DELETE FROM goals")
T=datetime.datetime.now()
def add(t,i,v1,v2=None,v3=None,note=None,meta=None,src='manual'):
    ts=(T-datetime.timedelta(days=i)).strftime("%Y-%m-%dT07:30:00");d.execute("INSERT INTO entries(type,ts,v1,v2,v3,note,meta,source,created) VALUES(?,?,?,?,?,?,?,?,?)",(t,ts,v1,v2,v3,note,json.dumps(meta) if meta else None,src,ts))
for i in range(120):
    if i%3==0: add('weight',i,round(92.4+i*.03+random.random()*.8,1))
    add('steps',i,4000+random.random()*9000)
    if i%4==1: add('run',i,round(6+random.random()*12,1),50+random.random()*30,142+random.random()*10,'Lauf')
    if i%2==0: add('pushups',i,20+int(random.random()*40),src='camera')
    if i<30 : add('mood',i,1+int(random.random()*5),1+int(random.random()*5),1+int(random.random()*5))
s=(T-datetime.timedelta(days=60)).strftime("%Y-%m-%d");e=(T+datetime.timedelta(days=60)).strftime("%Y-%m-%d")
d.commit()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block",device_scale_factor=1);p=x.new_page();p.on("pageerror",lambda e:er.append(str(e)));p.goto(U);p.wait_for_timeout(1000)
    r=p.evaluate("""async()=>{const f=(r,b)=>fetch('api/?r='+r,{method:'POST',headers:{'Content-Type':'application/json','X-Fit':'1'},body:JSON.stringify(b)}).then(x=>x.text());return [await f('login',{name:'test',password:'testtesttest1'})]}""");print(r)
    p.goto(U+"#verlauf");p.reload();p.wait_for_timeout(2500)
    r=p.evaluate("""async([s,e])=>{const f=(r,b)=>FIT.api(r,b).catch(x=>x.message);return [await f('event_create',{title:'Test',metric:'pushups',mode:'sum',start:s,end:e}),await f('goals',{title:'Gewicht runter',metric:'weight',target:88,start:s,end:e,baseline:95})]}""",[(T-datetime.timedelta(days=9)).strftime("%Y-%m-%d"),(T+datetime.timedelta(days=9)).strftime("%Y-%m-%d")]);print(str(r)[:300])
    k=0;links=[]
    for thema in('dark','light'):
        p.evaluate("t=>{document.documentElement.dataset.theme=t}",thema)
        for hs in (sys.argv[1:] or ['d/weight','d/steps','d/pushups','lauf','verlauf','ziele','wettbewerbe']):
            p.evaluate("h=>{location.hash=h}",hs);p.wait_for_timeout(1500)
            n=p.evaluate("()=>[document.querySelectorAll('.chart svg,.zc svg,#evChart svg').length,document.documentElement.scrollWidth>innerWidth]");print(thema,hs,n)
            p.evaluate("t=>{document.documentElement.dataset.theme=t}",thema);p.screenshot(path=f"s{k}.png",full_page=True);k+=1
    print(er[:5]);b.close()
A=[Image.open(f"s{i}.png").convert("RGB") for i in range(k)]
def bl(L,o):
    s=Image.new("RGB",(415*len(L),1900),"white")
    for q,i in enumerate(L): s.paste(i.crop((0,0,412,min(1900,i.height))),(q*415,0))
    s.save(o)
bl(A[:4],"a.png");bl(A[4:8],"b.png")

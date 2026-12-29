"""Zwei Handys übertragen im selben Moment: Nichts darf scheitern oder doppelt zählen."""
import sqlite3,hashlib,json,datetime,urllib.request,urllib.error,concurrent.futures as cf
B="http://127.0.0.1:8097/immerjung/api/index.php?r=entries";op=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
d=sqlite3.connect('data/immerjung.sqlite',timeout=10);T={i:f"ijdev_{i}_gleichzeitig" for i in (2,3)};D=datetime.date.today().isoformat()
for i,t in T.items(): d.execute("INSERT OR REPLACE INTO kv VALUES(?,'device_hash',?)",(i,json.dumps(hashlib.sha256(t.encode()).hexdigest())))
d.execute("DELETE FROM entries WHERE type='steps'");d.commit()
def s(k):
    i=2+k%2;b=dict(items=[dict(type="steps",ts=D+"T12:00:00",v1=i*1000,ext_id="hc:steps:"+D,upsert=True)],app=dict(v=13,bg=True,akku=True))
    try: return op.open(urllib.request.Request(B,json.dumps(b).encode(),{"X-Fit":"1","X-Fit-Token":T[i]})).status
    except urllib.error.HTTPError as e: return e.code
with cf.ThreadPoolExecutor(4) as p: r=list(p.map(s,range(200)))
ok("200 Übertragungen, keine scheitert",r==[200]*200,{x:r.count(x) for x in set(r)})
x=d.execute("SELECT uid,v1 FROM entries WHERE type='steps' ORDER BY uid").fetchall();ok("je Handy ein Eintrag",x==[(2,2000),(3,3000)],x)

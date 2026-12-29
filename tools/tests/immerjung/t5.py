import json,datetime as D,sqlite3
from playwright.sync_api import sync_playwright
exec(open('t2.py').read().split('CON=')[0].split('from playwright')[0])
CON=open('t2.py').read().split('CON="""')[1].split('"""')[0].replace('\\\\','\\')
U="http://127.0.0.1:8097/immerjung/"; er=[]
def ok(n,c,x=""): print("OK  " if c else "FAIL",n,"" if c else x)
def api(p,r,b=None): return p.evaluate("""async([r,b])=>{const x=await fetch('api/?r='+r,b?{method:'POST',headers:{'X-IJ':'1'},body:JSON.stringify(b)}:{});return await x.json()}""",[r,b])
def nav(p,h): p.evaluate("h=>{location.hash=h}",h); p.wait_for_timeout(350)
def shot(p,n): p.wait_for_timeout(200); p.screenshot(path=f"shots/n-{n}.png",full_page=True)
def mine(p): d=api(p,"data"); return [q for q in d["people"] if q["id"]==d["me"]["id"]][0]
def tabs(p): return sorted(e["ext_id"] for e in mine(p)["entries"] if e["type"]=="tabl")
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
    def ctx():
        c=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",timezone_id="Europe/Berlin",service_workers="block"); p=c.new_page(); p.on("pageerror",lambda e:er.append(str(e))); return p
    k=ctx(); k.goto(U); k.wait_for_selector("[data-f=setup]"); import seed; seed.konten(); api(k,"login",dict(name="Oli",password="test-passwort-1")); k.reload(); k.wait_for_timeout(700)
    p=ctx(); l=api(k,"link",{"id":2})["link"]; p.goto(U+l[l.index('#'):]); p.click("[data-a=start]"); p.wait_for_selector("[data-f=start]"); p.click("[data-pick=hi] [data-v='1']"); p.click("[data-f=start] .btn"); p.wait_for_timeout(700)
    # Altbestand: gemeinsamer Haken ohne Tablettenliste
    T=D.date.today().isoformat(); Y=(D.date.today()-D.timedelta(1)).isoformat()
    api(p,"kv",dict(k="tabletten",v=dict(slots=dict(morgens=dict(on=True,time="08:00",note="nach dem Frühstück")),drugs=[]))); p.reload(); p.wait_for_timeout(600); nav(p,"heute"); p.click("[data-a=pill]"); p.wait_for_timeout(500); ok("ohne Liste: gemeinsamer Haken",tabs(p)==[f"tabl:{T}:morgens"],tabs(p))
    p.click("[data-a=pill]"); p.wait_for_timeout(300); p.click("#dlg [value=ja]"); p.wait_for_timeout(600); ok("Haken entfernt",tabs(p)==[])
    nav(p,"tabletten")
    for i,(n,m,a) in enumerate([("Tablette A 5 mg","1",""),("Tablette B 10 mg","1","1"),("Tablette C","0,5","")]):
        p.click("[data-a=dradd]"); p.fill(f"[name=d{i}_name]",n); p.select_option(f"[name=d{i}_morgens]",m.replace(",",".") or "0"); p.select_option(f"[name=d{i}_abends]",a or "0"); p.fill(f"[name=d{i}_stock]","20")
    p.click("text=Plan speichern"); p.wait_for_timeout(900); m=mine(p); ok("Abend automatisch an","abends" in m["slots"]); ids=[x["id"] for x in m["slots"]["morgens"]["drugs"]]; ok("3 Tabletten am Morgen",len(ids)==3)
    nav(p,"heute"); q=p.locator("section.tabs").first; p.evaluate("()=>{const b=document.querySelectorAll('.tb')[0];for(let i=0;i<6;i++)b.click()}"); p.wait_for_timeout(700); p.locator(".tb").nth(1).click(); p.wait_for_timeout(700); shot(p,"heute-teil")
    ok("2 einzelne Haken",tabs(p)==sorted(f"tabl:{T}:morgens:{i}" for i in ids[:2]),tabs(p)); ok("Anzeige 2 von 3","2 von 3 genommen" in p.inner_text("#app")); ok("kein Stein bei Teil","pill" not in mine(p)["bricks"]["today"])
    kd=api(k,"data")["people"][0]; e=[x for x in kd["entries"] if x["type"]=="tabl"]; ok("Kind: keine Namen in Einträgen",e and all(list(x["meta"])==["slot"] for x in e),e)
    p.locator(".tb").nth(2).click(); p.wait_for_timeout(600); p.locator(".tb").nth(3).click(); p.wait_for_timeout(600); ok("alles: Stein","pill" in mine(p)["bricks"]["today"]); 
    p.locator(".tb").nth(0).click(); p.wait_for_timeout(300); p.click("#dlg [value=ja]"); p.wait_for_timeout(600); ok("eine zurück",len(tabs(p))==3 and "pill" not in mine(p)["bricks"]["today"])
    # gemeinsamer Haken vom Vortag, eine Tablette herausnehmen
    z=sqlite3.connect("data/immerjung.sqlite",timeout=10); z.execute("DELETE FROM kv WHERE k='plan_alt'"); z.commit(); z.close() # der Plan soll hier auch für gestern gelten
    v=m["tabletten"]; [d.pop("from",None) for d in v["drugs"]]; api(p,"kv",dict(k="tabletten",v=v)); api(p,"entries",dict(items=[dict(type="tabl",ts=Y+"T08:05:00",meta=dict(slot="morgens"),ext_id=f"tabl:{Y}:morgens")])); p.reload(); p.wait_for_timeout(700); nav(p,"tabletten"); p.click(f"details[data-d='{Y}'] summary"); shot(p,"verlauf"); p.fill("[name=d0_name]","Ungespeichert"); p.locator(f"details[data-d='{Y}'] .tb").first.click(); p.click("#dlg [value=ja]"); p.wait_for_timeout(1300); y=[t for t in tabs(p) if Y in t]; ok("aus gemeinsam wird einzeln",y==sorted(f"tabl:{Y}:morgens:{i}" for i in ids[1:]),y); ok("Formular bleibt",p.input_value("[name=d0_name]")=="Ungespeichert")
    p.reload(); p.wait_for_timeout(600); nav(p,"tabletten"); print("Vorrat:",[x for x in p.inner_text("#dr").split('\n') if 'Reicht' in x])
    # Mehr -> Heute
    nav(p,"mehr"); 
    for x in ("stimmung","trinken","blutdruck"): p.click(f"[data-a=pin][data-k={x}]"); p.wait_for_timeout(500)
    p.click("[data-a=pin][data-k=trinken]"); p.wait_for_timeout(500); shot(p,"mehr"); nav(p,"heute"); t=p.inner_text("#app"); ok("Auf Heute","Außerdem" in t and "Stimmung" in t and "Trinken" not in t); shot(p,"heute-extra")
    # Übungen
    nav(p,"uebungen"); shot(p,"uebungen"); p.click("[data-a=exsel][data-k=stuhl]"); p.wait_for_timeout(400); ok("mindestens drei",len(p.evaluate("()=>IJ.me().kv.uebungen||[1,1,1]"))==3)
    for x in ("wand","strecken","rudern"): p.click(f"[data-a=exsel][data-k={x}]"); p.wait_for_timeout(450)
    p.click("[data-a=exsel][data-k=zehen]"); p.wait_for_timeout(450); nav(p,"einzeln"); shot(p,"bewegen"); ok("Auswahl in Bewegen",p.locator("[data-a=ex]").count()==5 and p.locator("[data-a=ex][data-k=zehen]").count()==0)
    # Lupe
    nav(p,"lupe"); p.wait_for_timeout(1200); p.click("[data-a=lz][data-d='1']"); p.wait_for_timeout(300); p.screenshot(path="shots/n-lupe.png"); ok("Kamera läuft",p.evaluate("()=>{const v=document.querySelector('#lv');return v.videoWidth>0&&!v.paused}")); p.click("#lfr"); p.wait_for_timeout(200); ok("angehalten",p.evaluate("()=>document.querySelector('#lv').paused")); p.click("#lf"); tr=p.evaluate_handle("()=>document.querySelector('#lv').srcObject.getTracks()[0]"); nav(p,"heute"); ok("Kamera aus nach Verlassen",tr.evaluate("t=>t.readyState")=="ended")
    # Kind
    k.reload(); k.wait_for_timeout(600); nav(k,"heute"); shot(k,"kind"); nav(k,"person/2"); shot(k,"person"); 
    print("Prüfung klein/groß:")
    for w,xl in ((360,0),(360,1)):
        for pg,L in ((p,"heute mehr uebungen bewegen einzeln tabletten lupe".split()),(k,["heute","person/2","plan/2"])):
            pg.set_viewport_size(dict(width=w,height=640)); pg.evaluate("x=>document.documentElement.classList.toggle('xl',!!x)",xl)
            for h in L:
                nav(pg,h); r=pg.evaluate(CON)
                if r['c'] or r['o'] or r['s'] or r['sw']>0: print(xl,h,r)
    nav(p,"mehr"); p.screenshot(path="shots/n-mehrxl.png"); nav(p,"heute"); p.screenshot(path="shots/n-heutexl.png",full_page=True)
    print("Fehler",er); b.close()
from PIL import Image
def sheet(l,o,cut=1700):
    im=[Image.open(f'shots/n-{x}.png').convert('RGB') for x in l]; im=[i.resize((400,int(i.height*400/i.width))) for i in im]; h=min(cut,max(i.height for i in im)); s=Image.new('RGB',(410*len(im),h),(90,90,90)); [s.paste(i,(n*410,0)) for n,i in enumerate(im)]; s.save(o)
sheet(["heute-teil","heute-extra","mehr","verlauf"],"n1.png"); sheet(["bewegen","lupe","kind","person","heutexl"],"n2.png")
im=Image.open('shots/n-uebungen.png').convert('RGB'); h=im.height; s=Image.new('RGB',(412*4+30,h//4+10),'white'); [s.paste(im.crop((0,i*h//4,412,(i+1)*h//4)),(i*420,0)) for i in range(4)]; s.save('n3.png')

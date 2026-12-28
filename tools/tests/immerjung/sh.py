import sys,hashlib,sqlite3,time
from playwright.sync_api import sync_playwright
from PIL import Image
d=sqlite3.connect('data/immerjung.sqlite',timeout=10)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);I=[]
    for a in sys.argv[2:]:
        c,h=a.split(":",1);x=b.new_context(viewport=dict(width=412,height=915),locale="de-DE",service_workers="block");x.add_cookies([dict(name="ijsid",value=c,domain="127.0.0.1",path="/immerjung/")]);p=x.new_page();p.goto("http://127.0.0.1:8097/immerjung/#"+h);p.wait_for_timeout(1500);p.add_style_tag(content="#tabs{position:static!important}");p.screenshot(path="shots/tmp.png",full_page=True);I.append(Image.open("shots/tmp.png").convert("RGB").copy())
    b.close()
H=max(i.height for i in I);s=Image.new("RGB",(418*len(I),H),"white");[s.paste(i,(418*n,0)) for n,i in enumerate(I)];s.save(sys.argv[1]);print(s.size)

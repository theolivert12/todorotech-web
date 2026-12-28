# Kleine Bildschirme, große Schrift, Kontrast, Haus/Garten, Erinnerungen
import sqlite3,datetime as D,json,http.server,threading,subprocess,urllib.request,os,time
from playwright.sync_api import sync_playwright
U="http://127.0.0.1:8097/immerjung/"
CON="""()=>{const L=c=>{c=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2]};const P=s=>{const m=s.match(/[\\d.]+/g).map(Number);return m};const out=[];
document.querySelectorAll('#app *,#tabs *').forEach(e=>{if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())||!e.offsetParent)return;const f=P(getComputedStyle(e).color);if(f[3]===0)return;let b=null,x=e;while(x){const c=P(getComputedStyle(x).backgroundColor);if(c[3]===undefined||c[3]>0.9){b=c;break}x=x.parentElement}b=b||[255,255,255];const a=L(f.slice(0,3)),d=L(b.slice(0,3)),r=(Math.max(a,d)+.05)/(Math.min(a,d)+.05);if(r<4.5)out.push(r.toFixed(1)+' '+e.textContent.trim().slice(0,30))});
const W=document.documentElement.clientWidth;const o=[...document.querySelectorAll('#app *')].filter(e=>e.getBoundingClientRect().right>W+1&&e.offsetParent&&!e.closest('svg')).map(e=>e.tagName+'.'+e.className+':'+e.textContent.trim().slice(0,20));
const s=[...document.querySelectorAll('#app button,#app a,#tabs a')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44&&e.textContent.trim()).map(e=>e.textContent.trim().slice(0,25));return {c:out,o:o.slice(0,4),s,sw:document.documentElement.scrollWidth-W}}"""
P="heute bewegen familie vorsorge blutdruck tabletten haus zuzweit mehr stimmung aktiv gewicht zucker trinken schlaf schmerz schwindel teilen einstellungen erinnerung handy schrittziel ziel arzt gruss post erzaehlen geschichten termine notfall runde test los willkommen".split(); K="heute gruss post geschichten einrichten person/2 plan/2 ziel".split()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    # Papa wieder anmelden
    k=b.new_context(storage_state="kind.json",viewport=dict(width=360,height=640),locale="de-DE",service_workers="block").new_page(); k.goto(U); k.wait_for_timeout(600)
    l=k.evaluate("async()=>(await (await fetch('api/?r=link',{method:'POST',headers:{'X-IJ':'1'},body:JSON.stringify({id:2})})).json()).link")
    pc=b.new_context(viewport=dict(width=360,height=640),locale="de-DE",service_workers="block"); p=pc.new_page(); er=[]; p.on("pageerror",lambda e:er.append(str(e))); k.on("pageerror",lambda e:er.append(str(e))); p.goto(U+l[l.index('#'):]); p.click("[data-a=start]"); p.wait_for_timeout(800)
    for xl in (0,1):
        for q,l in ((p,P),(k,K)):
            q.evaluate("x=>document.documentElement.classList.toggle('xl',!!x)",xl)
            for h in l:
                q.evaluate("h=>{location.hash=h}",h); q.wait_for_timeout(160); r=q.evaluate(CON)
                if r['c'] or r['o'] or r['s'] or r['sw']>0: print('xl' if xl else '  ',h,r)
                if xl and h in('heute','blutdruck','zuzweit','tabletten'): q.screenshot(path=f"shots/x-{h.replace('/','')}{'k' if q is k else ''}.png")
    for g in 'hg':
        for n in (12,45,70,80,100): p.evaluate("([g,n,i])=>{document.querySelector('#app').innerHTML=(i?'':'')+B[g==='h'?'haus':'garten'](n)}",[g,n,1]); p.wait_for_timeout(50); p.locator('#app svg').first.screenshot(path=f"shots/w-{g}{n}.png")
    print('Fehler',er); pc.storage_state(path='papa.json'); b.close()
from PIL import Image
s=Image.new('RGB',(5*330,640),'white')
for i,g in enumerate('hg'):
    for j,n in enumerate((12,45,70,80,100)): im=Image.open(f'shots/w-{g}{n}.png').convert('RGB').resize((324,305)); s.paste(im,(j*330,i*320))
s.save('wachs.png')
s=Image.new('RGB',(5*370,640),'white')
for i,h in enumerate(('heute','blutdruck','zuzweit','tabletten','heutek')): s.paste(Image.open(f'shots/x-{h}.png').convert('RGB'),(i*370,0))
s.save('xl.png')

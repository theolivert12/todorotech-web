"""Baut die Whitepaper-PDFs aus den Markdown-Dateien im Todorotech-Design."""
import asyncio, re, sys, pathlib, markdown, pypdf
from playwright.async_api import async_playwright

HERE = pathlib.Path(__file__).parent
REPO = HERE.parent.parent
FONTS = (REPO / "public/assets/fonts").resolve().as_uri()
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / "public/downloads"
OUT.mkdir(parents=True, exist_ok=True)
BUILD = HERE / "_build"
BUILD.mkdir(exist_ok=True)
STAND = "Dezember 2026"

# Kurven für das Titelblatt (Motiv der Website: Ist-Linie wird zur Soll-Linie)
COVER_PATHS = {
    "01": "M0 300 C60 240 90 330 140 260 S220 300 260 220 S340 250 380 170 S470 140 520 90 L640 40",
    "02": "M0 300 L120 300 L120 240 L260 240 L260 170 L400 170 L400 100 L640 40",
    "03": "M0 300 C120 300 180 290 260 220 S420 70 640 40",
}

CSS = """
@font-face{font-family:SG;src:url('%(f)s/space-grotesk-latin-wght-normal.woff2');font-weight:300 700}
@font-face{font-family:IN;src:url('%(f)s/inter-latin-wght-normal.woff2');font-weight:100 900}
@font-face{font-family:JB;src:url('%(f)s/jetbrains-mono-latin-wght-normal.woff2');font-weight:100 800}
@page{size:A4;margin:22mm 20mm 22mm 20mm}
@page{size:A4}
.cover{margin:0}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font-family:IN,sans-serif;font-size:10.6pt;line-height:1.6;color:#1E293B}
.cover{width:210mm;height:297mm;background:#0F172A;color:#F1F5F9;position:relative;overflow:hidden;page-break-after:always;padding:24mm 22mm}
.cover .mark{font-family:SG;font-weight:700;font-size:22pt;letter-spacing:-.03em}
.cover .mark b{color:#FB3B63;font-weight:700}
.cover .kicker{font-family:JB;font-size:9pt;letter-spacing:.16em;text-transform:uppercase;color:#FB3B63;margin-top:62mm}
.cover h1{font-family:SG;font-size:34pt;line-height:1.05;letter-spacing:-.03em;margin:6mm 0 0;max-width:150mm;font-weight:700}
.cover .sub{font-size:13pt;line-height:1.5;color:#CBD5E1;max-width:140mm;margin-top:8mm}
.cover svg{position:absolute;left:0;right:0;bottom:38mm;width:210mm;height:100mm}
.cover .meta{position:absolute;left:22mm;right:22mm;bottom:18mm;display:flex;justify-content:space-between;font-family:JB;font-size:8.5pt;color:#94A3B8}
h2{font-family:SG;font-size:17pt;letter-spacing:-.02em;color:#0F172A;margin:9mm 0 3mm;line-height:1.15;page-break-after:avoid}
h2:first-child{margin-top:0}
h3{font-family:SG;font-size:12.5pt;margin:6mm 0 2mm;color:#0F172A}
p{margin:0 0 3mm;orphans:3;widows:3}
li{orphans:2;widows:2}
strong{color:#0F172A}
ul,ol{margin:0 0 3.5mm;padding-left:5.5mm}
li{margin:0 0 1.4mm}
li::marker{color:#E11D48}
ol li::marker{font-family:JB;font-weight:700}
table{width:100%;border-collapse:collapse;margin:3mm 0 4mm;font-size:9.2pt;line-height:1.45;page-break-inside:avoid}
th{background:#0F172A;color:#fff;text-align:left;font-family:SG;font-weight:600;padding:2.4mm 3mm}
td{padding:2.4mm 3mm;border-bottom:1px solid #E2E8F0;vertical-align:top}
tr:nth-child(even) td{background:#F8FAFC}
td:first-child{font-weight:600;color:#0F172A}
.keypoints{background:#FFF1F2;border-radius:4mm;padding:5mm 6mm 2mm;margin:4mm 0 2mm}
.keypoints ul{padding-left:5mm}
.callout{border:1.4px solid #E11D48;border-radius:4mm;padding:4mm 5.5mm 1mm;margin:4mm 0 5mm;page-break-inside:avoid}
.checklist ul{list-style:none;padding-left:0}
.checklist ul li{padding-left:8mm;position:relative;margin-bottom:2.4mm}
.checklist ul li::before{content:"";position:absolute;left:0;top:1.2mm;width:3.6mm;height:3.6mm;border:1.4px solid #E11D48;border-radius:1mm}
.small{font-size:8.6pt;color:#64748B}
.about{page-break-before:always;}
.about .box{background:#0F172A;color:#E2E8F0;border-radius:5mm;padding:9mm 10mm;margin-top:4mm}
.about .box h2{color:#fff;margin-top:0}
.about .box strong{color:#fff}
.about .box a{color:#FB3B63;text-decoration:none;font-weight:600}
.about .contact{font-family:JB;font-size:9.5pt;margin-top:6mm;line-height:1.9}
.about .disc{margin-top:8mm}
"""

ABOUT = """
<section class="about">
  <h2>Über den Autor</h2>
  <p><strong>Oliver Todorovic</strong> berät mit Todorotech Unternehmen an der Schnittstelle von Geschäftsprozessmanagement, KI und Logistik. Er verbindet Erfahrung aus der angewandten Forschung (u.&nbsp;a. Fraunhofer IAO) mit mehrjähriger Praxis im Enterprise-IT-Betrieb und vermittelt komplexe Technologien verständlich und umsetzungsorientiert.</p>
  <div class="box">
    <h2>Lassen Sie uns sprechen.</h2>
    <p>Sie möchten das Thema in Ihrem Unternehmen angehen, als Beratung oder als praxisnahen Workshop für Ihr Team? Ich freue mich auf ein unverbindliches Erstgespräch.</p>
    <div class="contact">
      E-Mail&nbsp;&nbsp;&nbsp;<a href="mailto:info@todorotech.de">info@todorotech.de</a><br>
      Web&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<a href="https://todorotech.de">todorotech.de</a><br>
      LinkedIn&nbsp;<a href="https://www.linkedin.com/in/oliver-todorovic-526699aa">Oliver Todorovic</a>
    </div>
  </div>
  <p class="small disc">© 2026 Todorotech · Oliver Todorovic, Bad Schönborn · Stand: %(stand)s. Dieses Whitepaper dient der allgemeinen Information. Es ersetzt keine individuelle Beratung und keine Rechtsberatung.</p>
</section>
"""

FOOTER = """<div style="font-family:Arial,sans-serif;font-size:7.5pt;color:#94A3B8;width:100%%;padding:0 20mm;display:flex;justify-content:space-between">
<span>Todorotech · %(title)s</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>"""


def parse(md_path):
    raw = md_path.read_text(encoding="utf-8")
    m = re.match(r"---\n(.*?)\n---\n(.*)", raw, re.S)
    meta = dict(l.split(": ", 1) for l in m.group(1).splitlines())
    src = re.sub(r'<div class="([^"]+)">', r'<div class="\1" markdown="1">', m.group(2))
    body = markdown.markdown(src, extensions=["tables", "md_in_html"])
    return meta, body


def page(meta, body, part):
    nr = meta["nr"]
    svg = f"""<svg viewBox="0 0 640 340" preserveAspectRatio="none">
      <g stroke="#1E293B" stroke-width="1">{''.join(f'<line x1="{x}" y1="0" x2="{x}" y2="340"/>' for x in range(64,640,64))}
      {''.join(f'<line x1="0" y1="{y}" x2="640" y2="{y}"/>' for y in range(40,340,60))}</g>
      <path d="M0 310 C200 300 420 160 640 40" fill="none" stroke="#94A3B8" stroke-width="1.6" stroke-dasharray="6 7"/>
      <path d="{COVER_PATHS[nr]}" fill="none" stroke="#FB3B63" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="640" cy="40" r="7" fill="#FB3B63"/></svg>"""
    return f"""<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>{meta['title']} – Todorotech</title>
<style>{CSS.replace('%(f)s', FONTS)}</style></head><body>
<!--COVER--><section class="cover">
  <div class="mark">Todo<b>rotech.</b></div>
  <div class="kicker">Whitepaper {nr}</div>
  <h1>{meta['title']}</h1>
  <div class="sub">{meta['subtitle']}</div>
  {svg}
  <div class="meta"><span>Oliver Todorovic · Todorotech</span><span>Stand: {STAND}</span></div>
</section><!--/COVER-->
<main>{body}</main>
{ABOUT % {'stand': STAND}}
</body></html>"""


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()  # benötigt: pip install playwright markdown pypdf && playwright install chromium
        for md in sorted(HERE.glob("*.md")):
            meta, body = parse(md)
            full = page(meta, body, None)
            head, rest = full.split("<!--COVER-->")
            cover, content = rest.split("<!--/COVER-->")
            parts = {"cover": head.replace("</head>", "<style>@page{margin:0}</style></head>") + cover + "</body></html>", "content": head + content}
            pdfs = {}
            for name, html_src in parts.items():
                html = BUILD / f"{meta['slug']}-{name}.html"
                html.write_text(html_src, encoding="utf-8")
                pg = await b.new_page()
                await pg.goto(html.as_uri())
                await pg.evaluate("document.fonts.ready")
                pdfs[name] = BUILD / f"_{name}.pdf"
                opts = dict(path=str(pdfs[name]), format="A4", print_background=True, prefer_css_page_size=True)
                if name == "content":
                    opts.update(display_header_footer=True, header_template="<span></span>",
                                footer_template=FOOTER % {"title": meta["title"]})
                await pg.pdf(**opts)
                await pg.close()
            w = pypdf.PdfWriter()
            for name in ("cover", "content"):
                for pgx in pypdf.PdfReader(pdfs[name]).pages:
                    w.add_page(pgx)
            w.add_metadata({"/Title": meta["title"] + " – Whitepaper", "/Author": "Oliver Todorovic, Todorotech", "/Subject": meta["subtitle"]})
            with open(OUT / f"{meta['slug']}.pdf", "wb") as fh:
                w.write(fh)
            print("ok", meta["slug"])
        await b.close()

asyncio.run(main())

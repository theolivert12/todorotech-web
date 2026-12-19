"""Erzeugt die HTML-Unterseiten der Website aus Markdown.

  Whitepapers:  materials/whitepaper/*.md  ->  public/wissen/<thema>.html
  Workshops:    materials/seiten/workshop-*.md  ->  public/workshops/<name>.html

Aufruf (aus dem Repo-Ordner):  python3 materials/seiten/build_pages.py
Benötigt: pip install markdown
"""
import re, json, pathlib, html, markdown

REPO = pathlib.Path(__file__).resolve().parent.parent.parent
PUBLIC = REPO / "public"
SITE = "https://todorotech.de"
LINKEDIN = "https://www.linkedin.com/in/oliver-todorovic-526699aa"
MAIL = ("mailto:info@todorotech.de?subject=Anfrage%20Erstgespr%C3%A4ch"
        "&body=Hallo%20Herr%20Todorovic%2C%0A%0AUnternehmen%3A%20%0AThema%20%2F%20Anliegen%3A%20%0A"
        "Gew%C3%BCnschtes%20Format%20(Beratung%20%2F%20Workshop)%3A%20%0AM%C3%B6gliche%20Termine%3A%20%0A%0AViele%20Gr%C3%BC%C3%9Fe")


def parse(path):
    raw = path.read_text(encoding="utf-8")
    m = re.match(r"---\n(.*?)\n---\n(.*)", raw, re.S)
    meta = dict(l.split(": ", 1) for l in m.group(1).splitlines())
    src = re.sub(r'<div class="([^"]+)">', r'<div class="\1" markdown="1">', m.group(2))
    body = markdown.markdown(src, extensions=["tables", "md_in_html"])
    body = body.replace("<th>", '<th scope="col">')
    return meta, body


def page(*, path, kicker, title, seo_title, description, lead, body, aside, jsonld):
    canonical = f"{SITE}/{path}"
    return f"""<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(seo_title)}</title>
  <meta name="description" content="{html.escape(description)}">
  <link rel="canonical" href="{canonical}">
  <link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="de_DE">
  <meta property="og:title" content="{html.escape(title)} – Todorotech">
  <meta property="og:description" content="{html.escape(description)}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:image" content="{SITE}/assets/img/portrait-navy.jpg">
  <link rel="stylesheet" href="/assets/css/style.css">
  <script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>
</head>
<body class="subpage">
  <a class="skip" href="#main">Zum Inhalt springen</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a href="/" class="wordmark" aria-label="Todorotech – zur Startseite"><span class="wm-a">Todo</span><span class="wm-b">rotech</span><span class="wm-dot">.</span></a>
      <nav class="nav nav-static" aria-label="Hauptnavigation">
        <a href="/#services">Leistungen</a>
        <a href="/#workshops">Workshops</a>
        <a href="/#wissen">Wissen</a>
        <a href="/#contact">Kontakt</a>
      </nav>
    </div>
  </header>

  <main id="main" class="sub">
    <section class="sub-hero">
      <div class="wrap">
        <a class="back" href="/">← Startseite</a>
        <p class="kicker mono">{html.escape(kicker)}</p>
        <h1>{html.escape(title)}</h1>
        <p class="lead">{html.escape(lead)}</p>
      </div>
    </section>
    <div class="wrap sub-grid">
      <article class="prose">
{body}
      </article>
      <aside class="sub-aside">
{aside}
      </aside>
    </div>
  </main>

  <footer class="site-footer">
    <div class="wrap footer-inner">
      <span>© 2026 Todorotech · Oliver Todorovic · Bad Schönborn</span>
      <span><a href="/impressum.html">Impressum &amp; Datenschutz</a> · <a href="{LINKEDIN}" target="_blank" rel="noopener">LinkedIn</a></span>
    </div>
  </footer>
</body>
</html>
"""


def cta_box(extra=""):
    return f"""        <div class="cta-box">
          <p class="kicker mono">Erstgespräch</p>
          <h2>Thema in Ihrem Unternehmen angehen?</h2>
          <p>Kostenlos und unverbindlich, ca. 30 Minuten per Video oder Telefon.</p>
          <a class="btn btn-primary" href="{MAIL}">Anfrage vorbereiten</a>
          <a class="link-arrow" href="/#contact">So läuft das Erstgespräch ab <span aria-hidden="true">→</span></a>
        </div>
{extra}"""


AUTHOR = {"@type": "Person", "name": "Oliver Todorovic", "url": SITE, "sameAs": [LINKEDIN]}
PUBLISHER = {"@type": "Organization", "name": "Todorotech", "url": SITE}
written = []

# ---------- Whitepapers ----------
for md in sorted((REPO / "materials/whitepaper").glob("*.md")):
    meta, body = parse(md)
    topic = meta["slug"].replace("whitepaper-", "")
    path = f"wissen/{topic}.html"
    pdf = f"/downloads/{meta['slug']}.pdf"
    aside = cta_box(f"""        <div class="side-box">
          <p class="kicker mono">Whitepaper {meta['nr']} · PDF</p>
          <p>Dieses Whitepaper gibt es auch als gestaltetes PDF zum Weitergeben und Ausdrucken.</p>
          <a class="btn btn-ghost" href="{pdf}" target="_blank" rel="noopener">PDF herunterladen</a>
        </div>""")
    body += f"""
<div class="author-box">
  <p><strong>Über den Autor:</strong> Oliver Todorovic berät mit Todorotech Unternehmen an der Schnittstelle von Geschäftsprozessmanagement, KI und Logistik. Er verbindet Erfahrung aus der angewandten Forschung (u.&nbsp;a. Fraunhofer IAO) mit mehrjähriger Praxis im Enterprise-IT-Betrieb. <a href="/#about">Mehr über Oliver Todorovic</a></p>
  <p class="small">Stand: Dezember 2026. Allgemeine Information, keine individuelle Beratung und keine Rechtsberatung.</p>
</div>"""
    ld = {"@context": "https://schema.org", "@type": "Article", "headline": meta["title"],
          "description": meta["subtitle"], "inLanguage": "de", "author": AUTHOR, "publisher": PUBLISHER,
          "datePublished": "2026-12-19", "mainEntityOfPage": f"{SITE}/{path}"}
    out = page(path=path, kicker=f"Whitepaper {meta['nr']}", title=meta["title"],
               seo_title=(f"{meta['title']} | Todorotech" if len(meta['title']) > 40 else f"{meta['title']} – Whitepaper | Todorotech"),
               description=meta["subtitle"][:155], lead=meta["subtitle"], body=body, aside=aside, jsonld=ld)
    (PUBLIC / path).write_text(out, encoding="utf-8"); written.append(path)

# ---------- Workshops ----------
for md in sorted((REPO / "materials/seiten").glob("workshop-*.md")):
    meta, body = parse(md)
    rel_url, rel_label = meta["related"].split("|")
    aside = cta_box(f"""        <div class="side-box">
          <p class="kicker mono">Weiterlesen</p>
          <a class="link-arrow" href="/{rel_url}">{html.escape(rel_label)} <span aria-hidden="true">→</span></a>
          <a class="link-arrow" href="/downloads/todorotech-schulungsangebot.pdf" target="_blank" rel="noopener">Schulungsangebot (10 Folien, PDF) <span aria-hidden="true">↗</span></a>
        </div>""")
    ld = {"@context": "https://schema.org", "@type": "Course", "name": meta["title"], "description": meta["description"],
          "inLanguage": "de", "provider": {**PUBLISHER, "sameAs": [LINKEDIN]}, "url": f"{SITE}/{meta['path']}"}
    out = page(path=meta["path"], kicker=meta["kicker"], title=meta["title"], seo_title=meta["seo_title"],
               description=meta["description"], lead=meta["lead"], body=body, aside=aside, jsonld=ld)
    (PUBLIC / meta["path"]).write_text(out, encoding="utf-8"); written.append(meta["path"])

print("\n".join(written))

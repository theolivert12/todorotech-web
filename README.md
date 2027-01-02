# todorotech.de – Website

Neue Version der Website von **Todorotech** (Oliver Todorovic) mit einem Scroll-Design:
Ein Liniengraph im Hintergrund verwandelt sich beim Scrollen, vom chaotischen
**Ist-Prozess** bis zur Linie, die am Ende mit dem **Soll-Prozess** zusammenfällt.
Gleichzeitig wechselt das Farbthema von Sektion zu Sektion.

Die Website besteht nur aus HTML, CSS und JavaScript. Sie braucht kein Framework,
keinen Build-Schritt und keine externen Server: Schriften und Skripte liegen alle
im Repo. Bei jedem Push auf `main` wird sie per GitHub Actions automatisch veröffentlicht.

---

> **Aktuelles Setup (Stand Dezember 2026)**
> - Deployment: **Variante B, FTP** auf den Plesk-Webspace (`ha01s005.org-dns.com`), Zielordner fest `./httpdocs/` in `.github/workflows/deploy-ftp.yml`
> - Secrets: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` · Variable: `DEPLOY_TARGET = ftp`
> - Porträt: `public/assets/img/portrait-navy.jpg` (Variante „Executive Navy“; Original: `input_file_1.png`)
> - Downloads (Whitepapers, Schulungsangebot): `public/downloads/`, Quellen in `materials/`

## Inhalt

1. [Was ist neu?](#1-was-ist-neu)
2. [Ordnerstruktur](#2-ordnerstruktur)
3. [Schnellstart: Was du jetzt tun musst](#3-schnellstart-was-du-jetzt-tun-musst)
4. [Variante A: GitHub Pages (empfohlen)](#4-variante-a-github-pages-empfohlen)
5. [Variante B: Bisheriger Webhoster per FTP](#5-variante-b-bisheriger-webhoster-per-ftp)
6. [Lokal ansehen](#6-lokal-ansehen)
7. [Inhalte & Design ändern](#7-inhalte--design-ändern)
8. [Rechtliches (bitte lesen)](#8-rechtliches-bitte-lesen)
9. [Fehlerbehebung](#9-fehlerbehebung)
10. [Whitepapers & Schulungsangebot](#10-whitepapers--schulungsangebot)
11. [Unterseiten, Kontakt & Auffindbarkeit](#11-unterseiten-kontakt--auffindbarkeit)
12. [Private Fitness-App (/fit/)](#12-private-fitness-app-fit)

---

## 1. Was ist neu?

| Bereich | Vorher | Jetzt |
|---|---|---|
| Design | Hell, statisch | 5 Farbphasen, die beim Scrollen fließend ineinander übergehen (hell → Navy → Weinrot → Papier → Markenrot) |
| Grafik | Keine | Liniengraph „Ist vs. Soll“ im Hintergrund, der sich je Sektion verwandelt: Chaos → Prozessstufen mit Knoten 01–03 → Lernkurve → Wachstum → Ziel |
| Details | – | Phasen-Anzeige unten links, mitlaufender Cursor mit Δ Ist/Soll, Mini-Graphen in jeder Karte, die sich beim Einblenden zeichnen |
| Logo | Bilddatei mit weißem Hintergrund | Als Schrift umgesetzt („Todo“ + rotes „rotech.“), passt sich jeder Hintergrundfarbe an |
| Technik | Tailwind über CDN (lädt Code von fremdem Server) | Eigenes CSS und lokale Schriften (Space Grotesk, Inter, JetBrains Mono) ohne externe Anfragen |
| SEO | Titel | Zusätzlich Meta-Description, Open Graph, strukturierte Daten (schema.org), `sitemap.xml`, `robots.txt`, 404-Seite, Favicon |
| Barrierefreiheit | – | „Zum Inhalt springen“-Link, Tastaturfokus, mobiles Menü mit ARIA, `prefers-reduced-motion` (ruhige Variante ohne Animation) |
| Deployment | Manuell | Automatisch per GitHub Actions |

Die Texte wurden von der bisherigen Seite übernommen. Neu sind nur die Überschrift
in „Über mich“ („Wissenschaftliche Methodik trifft pragmatische Umsetzung.“),
die Zeitleiste Forschung → Betrieb → Heute und die kleinen Schlagwort-Tags.

---

## 2. Ordnerstruktur

```
todorotech/
├── README.md                     ← diese Anleitung
├── .github/
│   └── workflows/
│       └── deploy-ftp.yml        ← Deployment per FTPS (lftp) auf den Webhoster
├── materials/                    ← Quellen der Downloads (werden NICHT veröffentlicht)
│   ├── whitepaper/               ← Whitepaper-Texte (.md) + build.py → PDF
│   └── schulung/                 ← build.js für den PowerPoint-Teaser
└── public/                       ← NUR dieser Ordner wird veröffentlicht
    ├── index.html                ← Startseite
    ├── impressum.html            ← Impressum & Datenschutz
    ├── 404.html                  ← Fehlerseite
    ├── CNAME                     ← Domain für GitHub Pages
    ├── .nojekyll                 ← sagt GitHub: Dateien 1:1 ausliefern
    ├── robots.txt
    ├── sitemap.xml
    ├── downloads/                ← Whitepaper-PDFs, Schulungsangebot (.pptx + .pdf)
    └── assets/
        ├── css/style.css         ← gesamtes Design
        ├── js/main.js            ← Scroll-Effekte & Liniengraph
        ├── fonts/                ← lokale Schriften (woff2)
        └── img/
            ├── favicon.svg
            ├── portrait-navy.jpg ← Porträt (aktuell)
            └── input_file_1.png  ← Original-Foto
```

---

## 3. Schnellstart: Was du jetzt tun musst

### Schritt 1: Porträt einfügen ⚠️

Dein Foto liegt aktuell als `input_file_1.png` auf deinem Webspace. Kopiere es nach

```
public/assets/img/portrait.png
```

Danach kannst du `public/assets/img/HIER-BILDER-ABLEGEN.txt` löschen.

> Tipp: Das Bild ist 1024 × 1024 px groß. Auf <https://squoosh.app> kannst du es als
> WebP mit ~600 px speichern (spart ~80 % Ladezeit). Dann in `index.html` den
> Dateinamen auf `portrait.webp` ändern.

### Schritt 2: GitHub-Repository anlegen

1. Auf <https://github.com/new> ein neues Repository anlegen, z. B. `todorotech-website`.
   - Für **GitHub Pages im kostenlosen Plan** muss das Repo **Public** sein.
     Mit GitHub Pro geht auch Private.
   - **Kein** README, keine .gitignore anhaken, beides ist schon vorhanden.
2. Im entpackten Projektordner im Terminal:

```bash
cd todorotech
git init
git add .
git commit -m "Neues Design mit Scroll-Liniengraph"
git branch -M main
git remote add origin https://github.com/DEIN-NAME/todorotech-website.git
git push -u origin main
```

> Ohne Terminal: Installiere **GitHub Desktop** (<https://desktop.github.com>), dann
> *File → Add local repository* → Ordner wählen → *Publish repository*.
> Oder im Browser auf GitHub: *Add file → Upload files* und den gesamten Inhalt hineinziehen.
> **Achtung:** Der Ordner `.github` ist versteckt. Auf dem Mac blendest du ihn im Finder mit `Cmd + Shift + .` ein.

### Schritt 3: Deployment-Ziel wählen

Du hast zwei Möglichkeiten. Beide Workflows sind schon fertig im Repo, es läuft aber
immer nur einer:

| | **A: GitHub Pages** | **B: Bisheriger Webhoster** |
|---|---|---|
| Kosten | kostenlos | wie bisher |
| HTTPS | automatisch | wie bisher |
| Was du tun musst | DNS-Einträge bei deinem Domain-Anbieter ändern | FTP-Zugangsdaten als Secrets in GitHub hinterlegen |
| Server-Standort | GitHub / Microsoft (USA, weltweites CDN) | wie bisher (vermutlich Deutschland) |
| Aktivieren | Standard, nichts einstellen | Variable `DEPLOY_TARGET = ftp` setzen |

**Empfehlung:** Wenn dir ein deutscher Serverstandort wichtig ist oder dein Hoster
ohnehin bezahlt ist, nimm **B**. Sonst ist **A** die einfachste und robusteste Lösung.

---

## 4. Variante A: GitHub Pages (empfohlen)

### 4.1 Pages aktivieren

1. Im Repo: **Settings → Pages**
2. Unter **Build and deployment → Source** wählst du **GitHub Actions**.
3. Unter **Actions** (oben im Repo) sollte jetzt „Deploy → GitHub Pages“ laufen.
   Falls nicht: *Actions → Deploy → GitHub Pages → Run workflow*.
4. Nach ~1 Minute ist die Seite unter `https://DEIN-NAME.github.io/todorotech-website/`
   erreichbar. Zum Testen bitte die Domain aus 4.2 verwenden, weil Pfade wie `/404.html`
   unter der Unteradresse nicht ganz stimmen.

### 4.2 Eigene Domain todorotech.de verbinden

**a) Domain bei GitHub verifizieren** (schützt vor Domain-Übernahme):
GitHub → dein Profilbild → **Settings → Pages → Add a domain** → `todorotech.de` eintragen.
GitHub zeigt einen **TXT-Eintrag**, den du beim Domain-Anbieter anlegst. Danach auf *Verify* klicken.

**b) DNS-Einträge bei deinem Domain-Anbieter ändern** (z. B. IONOS, Strato, All-Inkl, Netcup …):

Lösche die bisherigen **A**- und **AAAA**-Einträge für `@` (bzw. `todorotech.de`) und `www`
und lege diese an:

| Typ | Name / Host | Wert |
|---|---|---|
| A | @ | `185.199.108.153` |
| A | @ | `185.199.109.153` |
| A | @ | `185.199.110.153` |
| A | @ | `185.199.111.153` |
| AAAA | @ | `2606:50c0:8000::153` |
| AAAA | @ | `2606:50c0:8001::153` |
| AAAA | @ | `2606:50c0:8002::153` |
| AAAA | @ | `2606:50c0:8003::153` |
| CNAME | www | `DEIN-NAME.github.io` |

> ⚠️ **MX-Einträge NICHT anfassen!** Die sind für deine E-Mail `info@todorotech.de`
> zuständig. Wenn du dort etwas änderst, kommen keine Mails mehr an.

**c) Domain im Repo eintragen:** Repo → **Settings → Pages → Custom domain** →
`todorotech.de` → *Save*. Nach erfolgreichem DNS-Check setzt du den Haken bei
**Enforce HTTPS**. Das kann wegen DNS-Laufzeit bis zu 24 Stunden dauern.

> Die Datei `public/CNAME` enthält bereits `todorotech.de`. Beim Deployment über
> GitHub Actions zählt allerdings nur die Einstellung aus Schritt c.

**d) Alten Hoster:** Erst kündigen, wenn die neue Seite unter todorotech.de mit HTTPS
läuft und deine E-Mail weiter funktioniert. E-Mail hängt oft am Hosting-Paket.

### 4.3 Ab jetzt

Jede Änderung, die du auf `main` pushst, ist nach ~1 Minute live.

---

## 5. Variante B: Bisheriger Webhoster per FTP

### 5.1 Zugangsdaten besorgen

Im Kundenbereich deines Hosters findest du unter „FTP-Zugänge“:

- **Server**, z. B. `ftp.todorotech.de` oder `w0123456.kasserver.com`
- **Benutzername**
- **Passwort**
- **Zielordner**, in dem die aktuelle `index.html` liegt, z. B. `./` oder `./todorotech.de/`

> Tipp: Lege beim Hoster einen **eigenen FTP-Benutzer nur für GitHub** an, der nur auf
> den Website-Ordner zugreifen darf.

### 5.2 In GitHub hinterlegen

Repo → **Settings → Secrets and variables → Actions**

Tab **Secrets** → *New repository secret* (dreimal):

| Name | Wert |
|---|---|
| `FTP_SERVER` | dein FTP-Server |
| `FTP_USERNAME` | dein FTP-Benutzer |
| `FTP_PASSWORD` | dein FTP-Passwort |

Tab **Variables** → *New repository variable*:

| Name | Wert |
|---|---|
| `DEPLOY_TARGET` | `ftp` |
| `FTP_SERVER_DIR` | Zielordner mit `/` am Ende, z. B. `./` oder `./todorotech.de/` (optional, Standard `./`) |

Damit ist der GitHub-Pages-Workflow automatisch aus und der FTP-Workflow an.

### 5.3 Erster Lauf

*Actions → Deploy → Webhoster (FTP) → Run workflow*. Der erste Lauf überträgt alles,
danach nur noch geänderte Dateien.

- Kann dein Hoster kein FTPS, stellst du in `.github/workflows/deploy-ftp.yml`
  `protocol: ftps` auf `protocol: ftp` um. Dann wird das Passwort aber unverschlüsselt übertragen.
- Die alten Dateien `input_file_0.png` und `input_file_1.png` bleiben auf dem Server liegen
  und stören nicht. Du kannst sie per FTP löschen, sobald alles läuft.

---

## 6. Lokal ansehen

Am einfachsten öffnest du `public/index.html` per Doppelklick im Browser.

Ganz realistisch, mit lokalem Server:

```bash
cd public
python3 -m http.server 8080
# → http://localhost:8080
```

---

## 7. Inhalte & Design ändern

### Texte
Alle Texte stehen direkt in `public/index.html`. Die Sektionen sind mit Kommentaren
markiert (`<!-- 02 LEISTUNGEN -->` usw.).

### Farben je Scroll-Phase
In `public/assets/js/main.js` ganz oben, Konstante `THEMES`. Jede Zeile ist eine Sektion:

```js
{ bg: "#0B1120", fg: "#F1F5F9", muted: "#94A3B8", card: "#111A2E", line: "rgba(...)",
  accent: "#FB3B63", onAccent: "#FFFFFF", mark: "#FB3B63", chart: 0.55, fade: 0.55 }
```

| Schlüssel | Bedeutung |
|---|---|
| `bg` / `fg` | Hintergrund / Textfarbe |
| `muted` | Fließtext, Nebeninfos |
| `card` | Hintergrund der Karten |
| `accent` | Linie, Buttons, Hervorhebungen |
| `onAccent` | Textfarbe auf Buttons |
| `mark` | Farbe von „rotech.“ im Logo |
| `chart` | Deckkraft des Hintergrund-Graphen (0–1) |
| `fade` | Wie stark der Graph links hinter dem Text ausgeblendet wird (0–1) |

### Form des Graphen je Phase
Ebenfalls in `main.js`, Konstante `SHAPES`: fünf Funktionen, die für `x` von 0 bis 1
eine Höhe `y` von 0 bis 1 liefern.

### Neue Sektion hinzufügen
1. In `index.html` einen neuen `<section class="section" id="..." data-phase="Name">` einfügen.
2. In `THEMES` **und** `SHAPES` an derselben Position einen Eintrag ergänzen.
3. In der Phasen-Anzeige (`<span class="hud-sep">/ 05</span>`) die Gesamtzahl anpassen.

### Schriften
Liegen in `public/assets/fonts/` und werden in `style.css` oben per `@font-face` eingebunden.

---

## 8. Rechtliches (bitte lesen)

*Hinweis: Das hier ist keine Rechtsberatung. Lass die Texte im Zweifel prüfen, etwa mit
einem Generator wie eRecht24 oder durch eine Anwältin bzw. einen Anwalt.*

- **§ 5 TMG → § 5 DDG:** Das Telemediengesetz wurde im Mai 2024 durch das
  Digitale-Dienste-Gesetz ersetzt. Im neuen Impressum steht deshalb bereits
  „Angaben gemäß § 5 DDG“.
- **Keine externen Ressourcen mehr:** Die alte Seite lud Tailwind von `cdn.tailwindcss.com`.
  Dabei geht die IP-Adresse der Besucher an einen Drittserver. Die neue Seite lädt alles
  vom eigenen Server, setzt keine Cookies und verwendet kein Tracking. Das kannst du
  in der Datenschutzerklärung so festhalten.
- **Bei Variante A (GitHub Pages)** musst du Abschnitt *2. Hosting* in `impressum.html` anpassen:
  Hoster ist dann die **GitHub Inc.** (USA). Beim Aufruf verarbeitet GitHub technisch die
  IP-Adresse der Besucher. Nenne GitHub als Hoster, als Rechtsgrundlage Art. 6 Abs. 1 lit. f DSGVO
  und für die Datenübermittlung in die USA das EU-US Data Privacy Framework.
  Im Code ist die Stelle mit einem Kommentar markiert.
- **Bei Variante B** bleibt der Hosting-Abschnitt wie bisher.

---

## 9. Fehlerbehebung

| Problem | Lösung |
|---|---|
| Actions-Tab zeigt rotes ❌ | Auf den Lauf klicken → roten Schritt aufklappen → Fehlermeldung lesen |
| „Pflichtdateien prüfen“ schlägt fehl | Eine Datei in `public/` fehlt oder ist umbenannt |
| Warnung „portrait.png fehlt“ | Schritt 1 aus dem Schnellstart nachholen |
| Pages-Deploy: „Get Pages site failed“ | Settings → Pages → Source auf **GitHub Actions** stellen |
| Seite zeigt noch das alte Design | Browser-Cache leeren (`Strg + F5` bzw. `Cmd + Shift + R`), DNS braucht bis zu 24 h |
| „Enforce HTTPS“ ist ausgegraut | DNS-Einträge noch nicht überall angekommen, später erneut versuchen |
| FTP: „Login authentication failed“ | Secrets prüfen, auch auf Leerzeichen am Ende |
| FTP: Dateien landen im falschen Ordner | Bei Plesk liegt die Website in `httpdocs`. Zielordner steht fest in `deploy-ftp.yml` (`FTP_DIR: ./httpdocs/`). |
| FTP: `ECONNRESET (data socket)` | Hoster verlangt TLS-Session-Reuse. Gelöst durch lftp statt FTP-Deploy-Action (aktueller Workflow). |
| FTP: `certificate common name doesn't match` | Als `FTP_SERVER` den Servernamen des Hosters eintragen (bei Plesk: Adresse des Panels ohne `:8443`), nicht die eigene Domain. |
| E-Mails kommen nicht mehr an | MX-Einträge beim Domain-Anbieter wurden verändert → wiederherstellen |
| Animation zu unruhig | Im Betriebssystem „Bewegung reduzieren“ aktivieren, dann zeigt die Seite die ruhige Variante. Alternativ `chart`-Werte in `THEMES` verringern |

---

## 10. Whitepapers & Schulungsangebot

| Datei in `public/downloads/` | Inhalt | Verlinkt in |
|---|---|---|
| `whitepaper-ki-geschaeftsprozessmanagement.pdf` | Whitepaper 01: KI-gestütztes BPM (ARIS, BIC, LLMs) | Leistungen 01, Sektion „Wissen“, Folie 4 + 9 |
| `whitepaper-anforderungsmanagement-ki-projekte.pdf` | Whitepaper 02: Anforderungsmanagement für KI-Projekte | Leistungen 02, Workshop „Anforderungsmanagement“, „Wissen“, Folie 4 + 9 |
| `whitepaper-smart-logistics.pdf` | Whitepaper 03: Smart Logistics & Assistenzsysteme | Leistungen 03, „Wissen“, Folie 4 + 9 |
| `todorotech-schulungsangebot.pptx` / `.pdf` | 10-seitiger Schulungs-Teaser | Hero („Neu“), Workshops (Banner + „Agenda ansehen“), Kontakt |

**Texte ändern:** Die Whitepaper-Texte liegen als Markdown in `materials/whitepaper/*.md`. Nach einer Änderung die PDFs neu bauen:

```bash
pip install playwright markdown pypdf && playwright install chromium
python3 materials/whitepaper/build.py      # schreibt nach public/downloads/
```

Die PowerPoint-Datei kannst du direkt in PowerPoint bearbeiten. Danach exportierst du sie als PDF
(*Datei → Exportieren → PDF*) und legst beide Dateien unter demselben Namen in `public/downloads/` ab.

> **Bitte prüfen:** Agenden, Zielgruppen und Ergebnisse in den Workshops sind Vorschläge.
> Passe sie an dein tatsächliches Angebot an. Die Rechtsangaben zur EU-KI-Verordnung haben den Stand Dezember 2026.

---

## 11. Unterseiten, Kontakt & Auffindbarkeit

### Unterseiten
| Seite | Quelle |
|---|---|
| `public/wissen/*.html`: die drei Whitepapers als Webseiten (für Google besser lesbar als PDFs) | `materials/whitepaper/*.md` |
| `public/workshops/*.html`: Detailseiten der beiden Workshops | `materials/seiten/workshop-*.md` |

Nach einer Textänderung erzeugst du die Seiten neu mit `pip install markdown && python3 materials/seiten/build_pages.py`.

### Kontakt: optionaler Buchungslink
In `public/index.html` (Abschnitt Kontakt) steht ein versteckter Button
`<a class="btn btn-ghost btn-lg" id="booking" href="#" hidden>Termin direkt buchen</a>`.
Trag bei `href` den Link deiner Buchungsseite ein, z. B. Microsoft Bookings, und lösche `hidden`.
**Wichtig:** Dann den Dienst in der Datenschutzerklärung ergänzen.

Die Angaben „kostenlos & unverbindlich · ca. 30 Minuten · Video oder Telefon“ bitte prüfen, ob sie zu deinem Angebot passen.

### Auffindbarkeit – das musst du selbst erledigen (je ~10 Minuten)
1. **Google Search Console:** <https://search.google.com/search-console>, Property `todorotech.de` anlegen und per TXT-Eintrag bestätigen. Danach unter *Sitemaps* `https://todorotech.de/sitemap.xml` einreichen.
2. **Google Unternehmensprofil:** <https://business.google.com>, Todorotech mit Servicegebiet Karlsruhe, Heidelberg, Rhein-Neckar anlegen. Die Adresse kannst du ausblenden.
3. **Besucherstatistik ohne Cookies:** In Plesk unter *Hosting-Einstellungen → Webstatistiken* ein Tool (z. B. AWStats) aktivieren. Es wertet nur Server-Logs aus, auf der Website ist kein Code nötig. Prüfe, ob die Datenschutzerklärung die Server-Logfiles erwähnt.
4. **LinkedIn:** Im Profil die Website verlinken und die Whitepapers als Beiträge teilen.

---

## 12. Private Fitness-App (`/fit/`)

Eine installierbare Web-App (PWA) nur für dich unter **https://todorotech.de/fit/**. Sie ist mit eigenem Passwort geschützt, für Suchmaschinen gesperrt und von der Website nicht verlinkt.

| Bereich | Funktion |
|---|---|
| Heute | Tageswerte, Wochenkilometer, Fortschritt der Ziele |
| Erfassen | Sensor-Trainer für 14 Übungen (Winkel-, Bewegungs-, Sprung- und Zeitmessung, Sprachansage, automatisches Satzende, Pausentimer, Sprunghöhe über Flugzeit), Blutdruck per Bluetooth (Standard-Profil 0x1810) oder manuell, Puls und HRV (RMSSD) per Bluetooth-Brustgurt (0x180D) oder manuell, Gewicht, Krafttraining, Aktivitäten, Schritte |
| Ziele | Jahres-, Halbjahres- oder eigene Ziele mit automatischer Fortschrittsberechnung und Soll-Markierung |
| Verlauf | Diagramme und Einträge je Messgröße |
| Mehr | Strava-Anbindung, Import (Google-Takeout-CSV, eigene CSV), Export (JSON), Passwort |

**Technik:** `public/fit/` enthält die App (HTML/CSS/JS, Service Worker, Manifest) und die API (`api/index.php`, PHP 8 + SQLite).
**Die Datenbank liegt außerhalb des Webordners** in `fit-data/` neben `httpdocs` und wird vom Deployment nie überschrieben.

**Voraussetzungen in Plesk:** PHP 8 aktiviert, mit den Erweiterungen `pdo_sqlite` und `curl` (bei Plesk Standard).

**Einrichtung:** `/fit/` öffnen, den einmaligen Einrichtungscode eingeben und ein Passwort mit mindestens 12 Zeichen festlegen.
Der Code funktioniert nur, solange noch kein Konto existiert, und nur bis zum `setup_valid_until` in `api/config.php`.
Im Repo steht nur sein Hash. Für eine Neueinrichtung `fit-data/fit.sqlite` per FTP löschen und einen neuen Hash eintragen.

**Backup:** Unter „Mehr“ gibt es den Export als JSON. Zusätzlich sichert das Plesk-Backup den Ordner `fit-data/`.

### 12.x Ausbau „Pro“ (Dezember 2026)

Neue Bausteine: `pro.js` (Tagesform, Lauf-Analyse, Rekorde/Abzeichen, Wochenbericht, Trainingspläne,
Blutdruck-Protokoll, Passkey, verschlüsselte Sicherung), `pose.js` (Kamera-Zähler mit Haltungs-Check,
MediaPipe Pose liegt lokal unter `vendor/pose`, Apache-2.0) und `api/ext.php` (Speicher, Web-Push,
Geräte-Schlüssel, Cron, WebAuthn).

**Einmalig einrichten**

1. **Erinnerungen & tägliche Sicherung (Plesk):** In der Fit-App unter *Mehr → Erinnerungen* steht eine
   persönliche Cron-URL. In Plesk → *Geplante Aufgaben* → *Aufgabe hinzufügen* → *URL abrufen*, diese URL
   eintragen, Zeitplan `*/5 * * * *` (alle 5 Minuten). Die Sicherung liegt danach täglich in `fit-data/backups`
   (die letzten 14 Tage, außerhalb des Webroots).
2. **Benachrichtigungen:** Am Pixel in der installierten Fit-App unter *Mehr* „Benachrichtigungen aktivieren“
   und „Test senden“.
3. **Passkey / Fingerabdruck:** *Mehr → Passkey hinzufügen*. Danach auf der Anmeldeseite „Mit Fingerabdruck anmelden“.
   Das Passwort bleibt als Ersatz bestehen.
4. **Android-App (Health Connect):** *Mehr → Android-App → Schlüssel erzeugen*, dann
   `https://todorotech.de/fit/download/todorotech-fit.apk` am Pixel installieren (Installation aus unbekannter
   Quelle erlauben), Schlüssel einfügen, „Berechtigungen erteilen“ (inkl. *Im Hintergrund* und *Verlauf*),
   „Verlauf übertragen (30 Tage)“. Quellcode und Details: `android/README.md`. Die APK wird automatisch von
   `.github/workflows/android-apk.yml` gebaut und hochgeladen.
5. **Verschlüsselte Sicherung zum Mitnehmen:** *Mehr → Sicherung herunterladen* (eigenes Passwort, AES-GCM).
   Wiederherstellen ebendort. Ohne dieses Passwort lässt sich die Datei nicht öffnen.

Hinweis: Tagesform, VO₂max und Laufprognosen sind Schätzwerte aus Formeln (Banister, Karvonen, Riegel,
Uth-Sørensen) und keine medizinischen Messungen.

### 12.y Premium-Ausbau (Dezember 2026)

* **Startseite** (`plus.js`, Aussehen in `sport.css`): kleine Kacheln (Tagesform, Tagesziele, Messwerte), Zeile zum Eintragen der Liegestütze, Wochenringe, Aufgaben einzeilig.
  *Einstellungen → Darstellung → Startseite anpassen* (`#einstellungen/c-home`) blendet Kacheln und Bereiche aus. Der Speicher `home` enthält nur das Ausgeblendete (`hide`), Neues ist also von allein sichtbar.
  Karten aus anderen Dateien blendet `sport.css` über `data-hide` am `<html>` aus. Test: `tools/tests/fit/startseite.js`.
* `plus.js`: Tagesringe (Kraft = Liegestütze/Tag, Bewegung = Minuten/Tag, Check-in = einstellbar, siehe 12.ω),
  „Heute zu tun“ mit Schnell-Knöpfen (+10/+20/+25), KPI-Kacheln mit 14-Tage-Verlauf, Detailseiten `#d/<kpi>`
  (7T/30T/90T/1J/Alles, Kennzahlen, Erkenntnisse, Gewichtsprognose), Schnell-Erfassen `#q/<typ>`, Ziehen zum Aktualisieren.
* Tagesziele & Coach: *Mehr → Tagesziele & Coach*. Der Coach (in `api/ext.php`, `coach_messages`) schickt nur Push-Nachrichten,
  wenn etwas fehlt; abends mit Knopf „+N eingetragen“ direkt in der Benachrichtigung (Service Worker).
* App-Kürzel (Icon gedrückt halten): Liegestütze, Gewicht, Training mit Sensor, Blutdruck.
* Für pünktliche Coach-Nachrichten braucht es einen Zeitplan: Plesk-Aufgabe (alle 5 Min.) oder das GitHub-Secret
  `FIT_CRON_URL` für `.github/workflows/fit-cron.yml` (stündlich).

### 12.z Next Level (Dezember 2026) – `next.js`

* **Supplement-Stack** (`#supps`): Gruppen (Frühstück/Abend …) mit einem Tipp abhaken (Eintragstyp `supp`, eine pro Gruppe und Tag),
  Serie, Treue-Kalender, Vorrat mit Nachkauf-Warnung, Laborwerte (Typ `lab`). Coach erinnert zur Gruppen-Uhrzeit mit „✓ Genommen“.
* **Kraft-Logger** (`#w`): ~65 Übungen mit Muskelgruppen, Vorlagen (Push/Pull/Beine/Ganzkörper/Oberkörper + eigene),
  kg × Wdh. × RPE, Vorschläge (+2,5/+5 kg), Pausentimer, 1RM (Epley), Muskel-Heatmap; Analyse → „Kraft“.
* **Kopf & Erholung**: Abend-Check-in `#q/mood` (Typ `mood`), Atemübung `#atem`, Analyse → „Kopf“ mit Zusammenhängen.
* **XP/Level, Monats-Challenges, Abzeichen** (`#erfolge`), **Jahresrückblick** (`#rueckblick/<Jahr>`).
* **Laufplan** (`#lauf`): Wettkampfziel → Wochenplan (max. +8 %/Woche, jede 4. Woche Entlastung, Tapering), Tempi, Prognose.

### 12.α Mehrere Nutzer, Einladungen, Apple Health
- Jede Person hat eine eigene SQLite-Datei (`fit-data/fit.sqlite` = Oliver, `fit-data/users/u<ID>.sqlite` = weitere). Konten, Einladungen und Passkey-Zuordnung in `fit-data/accounts.sqlite`. Bestehende Daten wurden automatisch als Konto „oliver“ (Admin) übernommen.
- Einladen: Menü → „Freunde einladen“ (`#freunde`) → Code erzeugen (7 Tage gültig, einmalig). Link `https://todorotech.de/fit/?invite=CODE` öffnet direkt die Registrierung.
- Apple Health: iPhone-Kurzbefehl schickt JSON an `POST /fit/api/?r=ingest` (Header `X-Fit: 1`, `X-Fit-Token`). Felder: steps, restingHr, hrv, sleepH, weight, bpSys, bpDia, exerciseMin, activeKcal, optional date. Werte pro Tag werden überschrieben. Anleitung in der App.
- Geplante Aufgabe (Cron) läuft für alle Konten; die URL sieht nur der Admin.

### 12.β Intervallfasten & Mahlzeiten (`fasting.js`, Route `#fasten`)
- Eintragstypen `meal` (meta.kind: frueh/mittag/abend/snack) und `fast` (ausdrücklicher Fasten-Start). Fastenphase = Zeit seit letzter Mahlzeit bzw. letztem Start.
- **Nachtragen und Ändern:** Zeile „Mahlzeit nachtragen“ öffnet das Formular `#fLate` (Art, Schnellwahl, Tag, Uhrzeit, Notiz). Einträge von heute und gestern lassen sich antippen und ändern (Route `meal_update`, Nährwerte bleiben erhalten). **Test:** `node tools/tests/fit/mahlzeit.js`.
- Methoden 12:12, 14:10, 16:8, 18:6, 20:4, OMAD, „Abends ab 20 Uhr“, 5:2 und Individuell (eigenes Fenster und Tage). Einstellungen im Speicher `fasting`.
- Push-Erinnerungen über die geplante Aufgabe (`fasting_messages`): Fenster öffnet (mit Knopf „Mahlzeit eingetragen“), 30 Min. vor Ende, Fastenzeit beginnt, Ziel erreicht, 5:2-Fastentag.
- Auswertung: Live-Timer mit Phase, 14-Tage-Balken, Ø/Längste/Serie, Mahlzeiten-Zeitleiste, Gewicht seit Planstart; Analyse-Ansicht „Fasten“, Karte auf „Heute“.

### 12.γ Verletzungen, Tagesspruch
- `injury.js`, Route `#verletzung`: Beschwerden mit Körperregion, Seite, Beginn, Schmerzverlauf (0–10 pro Tag), „Wieder fit“. Speicher `injuries`. Pausierte Bereiche (Liegestütze, Oberkörper, Beine, Rumpf, Laufen, Komplettpause) blenden Ziele aus (Kraft-Ring gilt als erfüllt), stoppen Liegestütz-Erinnerungen des Coaches, pausieren den Laufplan auf „Heute“ und markieren betroffene Übungen im Kraft-Logger.
- `quotes.js`: täglicher Spruch oben auf „Heute“ (antippen = nächster). Nutzer mit „seven“ im Namen bekommen eine eigene, freche Sammlung.

### 12.δ Ernährungsplan (`nutrition.js`, Route `#ernaehrung`)
- Methoden: Moderates Defizit, Low Carb, High Protein (Recomp), Mediterran, Ausdauer & Laufen, Muskelaufbau (Lean Bulk).
- Bedarf: Mifflin-St Jeor × Aktivitätsfaktor (automatisch aus Trainingsminuten/Schritten der letzten 14 Tage oder manuell). Defizit max. 25 %, Untergrenze ≥ 1,1 × Grundumsatz bzw. 1500/1200 kcal. Makros nach Methode.
- Tagesplan mit Uhrzeiten, kcal/Eiweiß je Mahlzeit, Zusammensetzungsregel und täglich wechselnden Ideen; passt sich einem aktiven Fastenfenster an. Abhaken = `meal`-Eintrag.
- Push-Erinnerung je Mahlzeit (`nutrition_messages`), nur wenn noch nicht eingetragen; Karte „nächste Mahlzeit“ auf Heute.

### 12.ε Apple Health einfacher
- Eigener iPhone-Schlüssel (`ios_token`, getrennt vom Android-Schlüssel); persönlicher Link `api/?r=ingest&t=…` – keine Header nötig.
- `ingest` versteht zusätzlich das JSON der App „Health Auto Export“ (data.metrics/workouts): Schritte, Ruhepuls, HRV, Gewicht, Schlaf, Blutdruck, aktive Energie, Trainingsminuten, bis 90 Tage pro Aufruf; Workouts nur ohne Strava.

### 12.ζ Haltung & Mobilität (`posture.js`, Route `#haltung`)
- 5 geführte Routinen mit Timer, Sprachansage, Seitenwechsel und Fortschritt: Nacken und Haltung (eigene Kategorie, mit Takt „Halten/Lösen“ und Wiederholungen), Büro-Reset, Hüften öffnen, Aufrecht – Kraft, Rücken & Brustwirbelsäule. Abschluss = Eintrag `mobility` (Minuten; zählt zu den Bewegungsminuten).
- Wöchentlicher Haltungs-Check (4 Selbsttests, 0–8 Punkte, Verlauf), Arbeitsplatz-Tipps, Büro-Erinnerungen per Push (`posture_messages`, Aktion `mob:1`).
- Tägliche Routine: Haken „Jeden Tag machen“ bei jeder Routine (Speicher `posture.daily`), erscheint dann auf „Heute“ unter „Heute zu tun“ und gilt nach dem Durchlauf als erledigt. Nur „Nacken und Haltung“ ist im Hauptkonto voreingestellt, sonst ist alles aus.
- Testlauf-Fixes: Plausibilitätsgrenzen je Eintragstyp, Fehlermeldungen statt stiller Fehler, Offline-Puffer verwirft abgelehnte Einträge.

### 12.η Grafiken
- `figures.js`: animierte Strichfiguren (SVG, Seiten-/Frontansicht) für alle Haltungsübungen; im Player groß, in der Ablaufliste klein.
- `food.js`: Lebensmittel-Datenbank (~60 Einträge, Richtwerte/100 g), gezeichnete Teller/Schüsseln aus Zutaten, Erkennung von Zutaten in Ideen-Texten, Mengen an das Kalorienziel angepasst; Gerichte-Baukasten `#essen` (Speicher `recipes`), Einträge mit kcal/Makros.
- Diagramme: Zeitachse mit Wochentagen (≤ 16 Tage), Montagen (≤ 9 Wochen) bzw. Monaten; Ablesewert mit Wochentag.

### 12.θ Apple Health ohne Abo
- Menü → Geräte verbinden → Apple Health → **Datei-Import**: den Export aus der Health-App (Profilbild → „Alle Gesundheitsdaten exportieren“, `Export.zip` oder `export.xml`) auswählen.
- `healthimport.js` liest die Datei als Stream im Browser (ZIP über `vendor/fflate.min.js`, MIT-Lizenz), bildet Tageswerte (Schritte je Quelle, also iPhone/Uhr nicht doppelt, Ruhepuls, HRV, Schlaf ohne „im Bett“, Gewicht, Blutdruck) und Workouts. Nur diese gehen per `POST ingest` (`{"days":[…],"workouts":[…]}`, bis 400 Tage, angemeldet) an den Server. Ein erneuter Import aktualisiert die Tage, statt sie doppelt anzulegen.
- Der Kurzbefehl (kostenlos, automatisch) und „Health Auto Export“ (Abo) gibt es weiterhin als eigene Reiter.

### 12.ι Wettbewerbe
- Route `#wettbewerbe` (Menü → Fortschritt). Jede Person kann einen Wettbewerb anlegen (Liegestütze, Schritte, Lauf-km, aktive Minuten; Wertung: Summe bis Stichtag oder bester Einzeltag), alle anderen können sich einbuchen.
- Liegestütze zählen im Wettbewerb, wenn sie aus dem Kamera- oder Sensor-Zähler stammen (`source` camera/sensor/counter), egal wie dort gezählt wurde. Reine Handeingaben (Schnell-Erfassen, Kraft-Logger) zählen nicht; darauf weist die App vor und nach dem Eintragen hin, solange ein Liegestütz-Wettbewerb läuft. Der Admin kann bisherige Handeinträge einer Person je Wettbewerb einmalig nachzählen (`POST event_credit`, Tabelle `event_credits`: gewertet wird bis zur damaligen höchsten Eintrags-Nr.).
- Tabellen `events` und `event_members` in `accounts.sqlite`. Die Rangliste rechnet der Server aus den Einträgen der Teilnehmenden; für andere sichtbar ist nur der Tageswert dieser einen Kennzahl.
- Push: Einladung an alle beim Anlegen (abwählbar), Hinweis an den Ersteller beim Beitritt, „X hat dich überholt“ (höchstens alle 2 h, 8–22 Uhr) und das Ergebnis am Ende (`event_messages` im Cron).
- Umbenennen: Ersteller oder Admin auf der Seite des Wettbewerbs (`POST event_rename`). Es ändert sich nur `events.title`, Teilnehmende, Stand und Link bleiben.

### 12.κ Fasten-Meilensteine, Name ändern, Navigation, Aktivminuten
- Fasten: Push bei 3, 6, 12, 16, 18, 20, 24, 36 und 48 h der laufenden Fastenphase und bei neuem persönlichem Rekord (`fasting_milestone`, nicht zwischen 22 und 7 Uhr, Schalter „Meilensteine & Rekorde“).
- Einstellungen → „Name ändern“ (`POST rename`). Die Anmeldung läuft danach mit dem neuen Namen, Groß-/Kleinschreibung egal.
- `nav.js`: Jedes Overlay (Menü, Blätter, Dialoge, Sensor-/Kamera-Zähler) bekommt einen Verlaufseintrag. Die Android-Zurückgeste schließt es also zuerst. Der Zurück-Pfeil führt nie aus der App hinaus, Blätter lassen sich nach unten wegwischen, das Menü nach links. Das Wischen vom linken Rand zum Öffnen des Menüs ist entfernt, weil es mit der Android-Zurückgeste kollidierte. Ein laufendes Training steht auf „Heute“ mit „Weiter“.
- Aktivminuten = max(Workouts, Trainingsminuten von Uhr/Handy) + Mobilität + Sätze. Apple liefert `exerciseMin`; die Android-App liest jetzt Health-Connect-Trainings (`READ_EXERCISE`) und zählt zügiges Gehen (≥ 80 Schritte/Min.) als aktive Minuten.

### 12.λ Benachrichtigungen
- Route `#benachrichtigungen` (Menü → Benachrichtigungen). Es gibt einen Hauptschalter, eine Ruhezeit und Schalter je Rubrik (Coach, Supplements, Fasten, Ernährung, Haltung, Wettbewerbe, Wochenbericht, Erinnerungen) sowie je Einzelnachricht.
- Wo ein Bereich eigene Einstellungen hat, schreibt der Schalter direkt dorthin (`coach.enabled`, `fasting.remind`, `nutrition.remind`, `posture.remind`, `report.push`, `profile.notify`). Alles andere liegt im Speicher `notify` (`all`, `cat`, `off`, `quiet`). Der Server prüft das vor jedem Versand zentral in `push_all` → `notify_allowed`. Die Testnachricht kommt immer.

### 12.μ Aufteilung der Einstellungen
- Jede Funktion hat genau einen Platz, benannt wie im Seitenmenü: `#geraete` (Android-App, Apple Health, Strava, Blutdruckmessgerät, Datei-Import), `#benachrichtigungen` (Schalter, Ruhezeit, Wochenbericht per E-Mail, Server-Versand), `#freunde` (Admin) und `#einstellungen` (Name, Passwort, Fingerabdruck, Tagesziele & Coach, Export, Sicherung).
- Module hängen ihre Karten über `F.hook` ein: `geraete`, `notify`, `freunde`, `konto`, `training`, `daten` (früher alles `mehr`).

### 12.ν Vorlauf und Liegestütz-Erkennung
- Vorlauf vor jeder Aufnahme (Sensor und Kamera): 5, 10, 15 oder 20 s, Standard 10 s, gespeichert im Browser (`fitPrefs.prep`). Zwischen zwei Sätzen zählen die letzten Sekunden der Pause als Vorlauf.
- Kamera-Liegestütze (`pushTracker` in `pose.js`) erkennen die Handyposition selbst: `side` (Ellbogenwinkel und Körperlinie), `front` (Ellbogen und Abstand Schulter–Hand, relativ zur Startposition), `face` (Handy flach unter dem Gesicht, Größe des Gesichts). Winkel werden mit dem Seitenverhältnis des Bildes entzerrt.

### 12.ξ Schutz vor doppeltem Speichern
- Zentral in `app.js`: Der angetippte Knopf ist bis zur Antwort gesperrt (`data-busy`), gleiche laufende Anfragen werden zusammengefasst, und jeder Eintrag bekommt eine eindeutige `ext_id`. Beim Nachsenden aus dem Offline-Puffer legt der Server ihn deshalb nur einmal an.
- Der Server gibt die PHP-Sitzung sofort frei (`session_write_close`), damit Speichern nicht auf den Strava-Abgleich im Hintergrund wartet.
- `dupes.js`: findet mehrfach gespeicherte Einträge und bietet auf „Heute“ an, die überzähligen zu löschen (`POST entries_delete` mit `ids`).

### 12.ο Erscheinungsbild „Dunkel & sportlich“
- `sport.css` liegt über `app.css`: Farbvariablen für dunkel und hell, Schriften Barlow / Barlow Condensed (lokal, SIL OFL), Startseite mit Tagesform-Bogen, neuer Zähler.
- Lesbarkeit: Text mindestens 4,5:1 Kontrast in beiden Modi (große Schrift 3:1). Schrift auf Flächen in `--accent2` immer in `--on`.
- Zähler: Kamera, Tippen und Bewegung sind Reiter derselben Ansicht; der zuletzt genutzte Modus wird gemerkt (`fitPrefs.cmode`, `F.startCount`).

### 12.π Krafttraining im Vollbild
- `#w` zeigt ein laufendes Training als Vollbild (`.wfs`): eine Übung pro Seite, Gewicht/Wiederholungen/RPE, Pausen-Timer, Wischen zur nächsten Übung. „Übersicht“ führt zur bisherigen Liste (`ws.view = "list"`). Beide nutzen `toggleSet` zum Speichern und denselben Pausen-Zustand `rest`.
- Bilder: eigene animierte Figuren in `figures.js` (`GYM`, `F.gymFig`), Schlüssel wie in der Übungsliste `LIB`. Keine fremden Fotos (die Bilder in free-exercise-db sind laut Projekt nicht gesichert gemeinfrei).

### 12.ρ Jahresrückblick
- `rueckblick.js`: `#rueckblick` (im Januar automatisch das Vorjahr) oder `#rueckblick/<Jahr>`. Bilderstrecke mit einer Kennzahl pro Seite, am Ende ein Bild (1080 × 1920) mit bis zu 6 wählbaren Werten.
- Gewicht, Schlaf, Supplements und Laufstrecken werden nur in der App gezeigt und stehen nie im geteilten Bild (`shareItems`).
- Auf „Heute“ erscheint vom 15. Dezember bis 10. Januar ein wegtippbarer Hinweis.

### 12.ς Knöpfe
- **Eine Regel für alle** (Ende von `sport.css`): Hauptaktion `.btn` in Farbe und immer zuerst, Nebenaktion `.btn.ghost` als ruhige Fläche, Löschen `.btn.ghost.danger`. Nebeneinander immer in `.btns`, die Breiten ergeben sich von selbst. `.small` nur in Kopfzeilen und Listenzeilen.
- Seltene Aktionen (Umbenennen, Aussteigen, Löschen) stehen als Liste (`.sgrp-b > .navrow.asbtn`), nicht als Knopfreihe. Auswahlreihen mit gleich breiten Feldern: `.seg.eq`, `.chips.eq`.
- **Test:** `node tools/tests/fit/knoepfe.js`.

### 12.σ Kompaktes Menü und gruppierte Listen
- **Regel:** Jeder Bereich steht genau einmal. Leiste unten: Heute, Analyse, Ziele. „+“: Werte eintragen. Menü: alle übrigen Bereiche. Einstellungen: Darstellung, Verbindungen, Konto, Daten.
- **Menü** (`lean.js`, `MENU`): Blatt von unten statt Seitenleiste, passt auch auf 360×640 ohne Scrollen. Das zweite Menü-Symbol oben links entfällt.
- **Eintragen** (`#erfassen`): zwei Gruppen (Training, Messwerte). Kamera- und Sensor-Zähler liegen in einer Karte (`#c-train`, Hook `erf-cam`), das Blutdruck-Protokoll in der Blutdruck-Karte (Hook `erf-bp`), Krafttraining starten über Hook `erf-kraft`.
- **Gruppen:** `.sgrp > .sgrp-b` macht aus mehreren `details.card`/`.navrow` eine Karte mit Zeilen (mind. 52 px hoch). Abstände stehen gesammelt am Ende von `sport.css`.
- **Vibration:** `F.haptik` in `lean.js`, abschaltbar unter Einstellungen → Darstellung (Schlüssel `fitHaptik`, je Gerät). iPhones unterstützen das im Browser nicht, dort fehlt der Schalter.

### 12.τ Kamera-Zähler auf iPhones (Weitwinkel, Bilddrehung)
- **Bilddrehung:** iOS kann Format und Ausrichtung des Kamerabilds im laufenden Betrieb ändern. `fit()` in `pose.js` prüft das bei jedem Bild, setzt Zeichenfläche und Startposition neu (`track.rebase()`). Die Erkennung bekommt ein verkleinertes Bild (max. 640 px) statt des Videos.
- **Weitwinkel (iPhone 17):** Oben sind Schultern und Arme im Bild, unten nur noch das Gesicht. In der Ansicht `front` läuft deshalb die Nähe (Ohren- und Schulterabstand) als zweites Signal mit. Runter: eines der Signale. Hoch: alle messbaren zurück. Kopfdrehen allein zählt nicht.
- **Eine Erkennungs-Instanz** für alle Sätze (`getPose`), bei Absturz oder 8 s Stillstand einmal neu (`rebuild`). Nach Anruf oder App-Wechsel startet die Kamera neu (`revive`).
- **Ton:** `F.unlockAudio()` läuft direkt beim Antippen, sonst bleiben Piepen und Ansagen auf iPhones stumm.

### 12.υ Bewegtes Gewicht (Körpergewicht anteilig)
- `BW` in `app.js`: Anteil des Körpergewichts je Wiederholung. Liegestütze 72 % (Mittel aus oben 69 % und unten 75 %, Suprak 2011), Kniebeugen/Ausfallschritte/Burpees 75 %, Dips/Klimmzüge 95 %, Sit-ups 30 %. Außer bei Liegestützen sind das Richtwerte.
- Gerechnet wird beim Anzeigen (`F.moved(e)`), nicht gespeichert: `(Anteil × Körpergewicht zum Zeitpunkt + Zusatzgewicht) × Wdh.` Alte Sätze sind dadurch automatisch dabei.
- Anzeige: Zähler (Sensor, Tippen, Kamera), Speichermeldung, Analyse, Liegestütz-Detailseite, Krafttraining (Volumen), Jahresrückblick, Ziel „Bewegtes Gewicht“. Langhantel- und Maschinenübungen zählen nur das aufgelegte Gewicht. Hampelmann, Seil und Kettlebell haben keinen Körpergewichtsanteil.
- **Vergleiche:** `VGL` in `app.js` (Kasten Bier bis Eiffelturm, runde Richtwerte), `F.vergleich(kg, turn)` baut den Text, `F.nextVgl(kg)` die nächste Marke. Karte „Weggedrückt“ auf der Startseite (`movedCard` in `plus.js`, der Tagesvergleich wechselt täglich), dazu Analyse, Liegestütz-Detailseite und Jahresrückblick.

### 12.φ Ansporn (#ansporn, `ansporn.js`)
- **Startseite:** eine Karte mit höchstens vier Zeilen (`F.anspornCard`, von `plus.js` aufgerufen). Alles Weitere auf der Seite „Ansporn“ (Menü → Motivation).
- **Verletzungen gehen vor:** Ist Liegestütze oder Oberkörper pausiert (`F.injuryBlock`), schweigen Rekord-Ansporn, Zielvorschlag und Liegestütz-Duell. Aufgaben mit betroffener Region werden übersprungen. Nacken pausiert neu auch Liegestütze.
- **Serie mit Joker:** ein verpasster Tag je Woche (Mo–So) ist frei, Verletzungstage zählen nicht als verpasst. `streak()` in `pro.js` und `streak_until()` in `api/ext.php` müssen dasselbe ergeben.
- **Überraschungsaufgabe:** `QUESTS`, je Woche eine, 50 XP über `F.questXP`. **Zielvorschlag:** ab 5 von 7 Tagen geschafft +10 %, bei höchstens einem −20 %, nie automatisch.
- **Weltreise:** Luftlinie zwischen Etappen, Karte `karte.json` (Natural Earth, gemeinfrei). **Belohnungen, Reise, Aufgaben** liegen im kv-Schlüssel `motiv`.
- **Kumpels:** Tabellen `crew` und `cheers` in der Konten-Datenbank, beides freiwillig je Person. Teamziel zeigt nur das bewegte Gesamtgewicht, Anfeuern nur Art und Tatsache des heutigen Trainings. Routen `crew`, `crew_set`, `crew_cheer`, `crew_invite`, Push über `crew_messages()` im Cron (Rubrik „Kumpels“).
- **Rekord in Reichweite:** `F.recordHint(key, count)` ab 3 Wiederholungen vor dem Rekord, in allen Zählern.

### 12.χ Rumpf und Rücken mit Kamera
- **Übungen:** Plank (`hold`, Sekunden), Superman, Schulterbrücke (`bridge`) und Beinheben (`legraise`) stehen in `CAM` (`pose.js`) mit `lie: true`. Die drei letzten gibt es nur mit Kamera, deshalb `modes: []` in `EX` (`app.js`). Das Handy lehnt seitlich am Boden, 2–3 m entfernt.
- **Erkennung:** `holdTracker` misst den Abstand der Hüfte von der Linie Schulter–Knöchel. Die Zeit startet erst in der Plank, warnt nach 0,4 s und stoppt nach 1,5 s falscher Haltung (gewertet bis zum Beginn des Fehlers), unter 5 s wird nichts gespeichert. `liftTracker` vergleicht mit der eigenen Ruhelage; beim Superman müssen Arme und Beine hoch.
- **Handy quer:** Die App bleibt hochkant. Bei Übungen im Liegen dreht `pose.js` das Bild auf Android nach der Schwerkraft (`onTilt`), bevor es erkannt wird.
- **Allein:** Monats-Challenges „Starker Rücken“ (Superman + Schulterbrücke, 500) und „Plank-Duell gegen dich selbst“ (Bestzeit vor dem Monat + 5 s, mindestens 60 s) in `challenges()`.
- **Wettbewerb:** Kennzahlen `plank` (längste Zeit am Stück, Kamera oder Sensor, immer Wertung `day`) und `back` (Superman + Schulterbrücke, nur Kamera, Ziel in `events.goal`).
- **Test:** `node tools/tests/fit/rumpf.js` prüft die Zählung mit einem gerechneten Körper.

### 12.ψ Fehler per E-Mail (`api/fehler.php`)
- **Wohin:** `FEHLER_AN` (info@todorotech.de). Derselbe Fehler höchstens einmal am Tag, nach vier E-Mails einmal pro Woche, insgesamt höchstens 10 am Tag. Merkzettel: `fit-data/fehler.json` (bewusst keine Datenbank).
- **Gemeldet werden:** Abbrüche im Server, Fehler im Zeitplan (Erinnerungen, Sicherung, Wochenbericht), abgelehnte Push-Nachrichten, Strava nach 3 Stunden Ausfall, ein stehender Zeitplan (über 2 Stunden, geprüft beim Öffnen der App) und Programmfehler im Browser (`melde` in `app.js`, `POST client_error`, nur angemeldet).
- **Nicht gemeldet werden:** Eingabefehler, fehlendes Internet, Fehler, die die App selbst abfängt, und ein kompletter Ausfall des Servers.
- **Datenschutz:** `fehler_sauber()` entfernt Schlüssel, Links, Zitate und Messwerte. Neue Meldungen ohne Gesundheitswerte formulieren.
- Im Zeitplan wirft `fail()` eine Ausnahme (`FAIL_THROWS`), statt abzubrechen. Ein Strava-Fehler bei einer Person hält die anderen nicht mehr auf.
- **Test:** `node tools/tests/fit/fehler.js` stellt die Fehler nach, ohne etwas zu verschicken.

### 12.ω Check-in einstellbar (`plus.js`)
- **Einstellungen → Training → Check-in:** `CHECKS` listet alle Möglichkeiten, `CHECK_DEF` den Standard (Gewicht, Morgenmessung, Supplements, Abend-Check-in). Gespeichert je Person im kv-Schlüssel `checkin` (`{items: [...]}`), leer = Standard.
- Die Auswahl bestimmt Ring, Wochenringe, perfekte Tage (auch rückwirkend), „Heute zu tun“ und das Teilen-Bild (`F.checksToday`). Ohne Auswahl entfällt der Ring. XP, Serie, Erinnerungen und Wettbewerbe hängen nicht davon ab.
- **Test:** `node tools/tests/fit/checkin.js`.

### 12.κκ Kilometer zu Fuß (Training + Alltag)
- `F.footKm(Tageseinträge)` in `app.js`: Trainingsläufe plus Alltag. Gilt für die Kachel „Lauf/Woche“, das Wochenziel auf „Heute“, `#d/run` und das Diagramm „Laufen“ in der Analyse. Alles andere (Ziele, Challenges, XP, Weltreise, Rekorde, Laufplan, Wettbewerbe, Wochenbericht) nutzt weiter nur `isRun`.
- **Nicht doppelt:** Google Fit zeichnet jeden Strava-Lauf mit auf. Deshalb: Alltag = Handywert des Tages − Trainingsläufe des Tages, nie unter 0.
- **Quelle:** Meter von der Android-App (`meta.distM` am Schritte-Eintrag). Fehlen sie oder passen sie nicht zu den Schritten (Rad, Auto), wird geschätzt: (Schritte − 165 je Laufminute) × Schrittlänge (41,4 % der Körpergröße aus dem Ernährungsplan, sonst 70 cm).
- **Test:** `node tools/tests/fit/kilometer.js`.

### 12.λλ Nachtpuls (Langzeit-Pulsmessung mit Brustgurt)
- **Aufteilung:** Gemessen wird in der Android-App (`android/app/src/fit/`, nur Ausgabe „fit“), weil der Browser bei ausgeschaltetem Bildschirm anhält. Ausgewertet wird in `puls.js` (`#nachtpuls`, Einstellungen → Langzeit-Pulsmessung).
- **Messung:** `PulsService.kt` verbindet sich mit dem Standard-Pulsdienst 0x180D (Coospo, Polar, Garmin …), sucht nach einem Abbruch selbst weiter, sichert jede Minute auf dem Handy und überträgt alle 10 Minuten. Nach einem Neustart geht dieselbe Messung weiter (`PulsWecker`). Ende: Knopf, nach 12 Stunden, oder 90 Minuten ohne Puls (ab 3 Stunden Messung).
- **Eintrag:** `hr` mit `meta.context = "nacht"`, `v1` = Ruhepuls (ruhigste 30 Minuten), `meta.c` Puls je Minute, `meta.h` HRV je 5 Minuten, je zwei Zeichen hexadezimal. Mehr passt nicht: `meta` ist auf 4000 Zeichen begrenzt. Ohne brauchbare Abstände vom Gurt ist die HRV leer, die Seite sagt das dann. Nachtpuls und Nacht-HRV fließen bewusst nicht in „Ruhepuls“, „HRV“, Tagesform und Ziele ein.
- **Verbinden:** Der Knopf öffnet `todorotechfit://puls`. Fehlt die App oder ist sie zu alt, lädt Android die aktuelle APK.
- **Test:** `node tools/tests/fit/nachtpuls.js`, die Messung mit nachgestelltem Gurt: `cd android && gradle testFitReleaseUnitTest`.

## 13. Immerjung (todorotech.de/immerjung)
Private Familien-PWA für zwei Eltern und ein Kind, getrennt von der Fit-App (eigene Datenbank, eigene Konten, eigene Sitzung).
- **Dateien:** `public/immerjung/` – `app.js` (Daten, Speichern, Navigation, Heute), `seiten.js` (Seiten der Eltern), `kind.js` (Ansicht des Kindes), `bilder.js` (Zeichnungen, Diagramme, PDF), `api/` (PHP + SQLite). Daten liegen in `immerjung-data` neben `httpdocs`, für Tests per `IJ_DATA_DIR` umstellbar.
- **Konten:** Einmalige Einrichtung mit Code (nur Hash in `api/config.php`). Das Kind legt sein Konto an, die Elternkonten entstehen mit. Eltern melden sich über einen persönlichen Link an (einmal gültig, 14 Tage), kein Passwort. Ein Handy bleibt 400 Tage ab letzter Nutzung angemeldet.
- **Freigaben:** `SHARE_DEF` in `api/index.php`, je Wert 0 nur ich, 1 wir zwei, 2 alle. Der Server liefert nur Freigegebenes aus. Blutdruck und alle übrigen Gesundheitswerte starten auf „nur ich“. Das Kind darf Tablettenplan und Schritte-Ziel nur ändern, wenn der Elternteil „helfen“ erlaubt.
- **Speichern:** Jeder Eintrag hat eine feste `ext_id`, `UNIQUE(uid, ext_id)` verhindert Doppeltes. Ohne Internet landet er in der Warteschlange (`localStorage`).
- **Steine:** Tabelle `bricks`, höchstens einer je Aufgabe und Tag. Ältere Steine werden nie entfernt.
- **Erinnerungen:** `api/cron.php`, Tabelle `sent` verhindert doppelten Versand. Taktgeber ist eine geplante Aufgabe in Plesk: *PHP-Skript ausführen*, `httpdocs/immerjung/api/index.php`, `*/5 * * * *`. Zusätzlich prüft jede Nutzung der App und jeder Abgleich der Begleit-App. **GitHub Actions geht nicht:** Der Webserver sperrt Abrufe von dort mit 403 (geprüft am 26.12.2026, gilt auch für `/fit/`).
- **Google Fit:** Android-App „Immerjung Schritte“, Ausgabe `immerjung` des Projekts `android/` (liest Schritte, Schlaf, Gewicht, Blutdruck aus Health Connect, Abgleich alle 15 Minuten). Kopplung per Tipp über `immerjung://verbinden?t=…`. APK unter `/immerjung/download/immerjung-schritte.apk`.
- **Tabletten einzeln:** Stehen Tabletten im Plan, bekommt jede einen eigenen Haken (`ext_id` = `tabl:Tag:Zeit:ID`), sonst gilt ein gemeinsamer (`tabl:Tag:Zeit`). `slot_state()` (PHP) und `pills()` (JS) werten beides aus. Namen gehen nur an die Person selbst und an das Kind mit „helfen“.
- **Haken entfernen nur mit Rückfrage:** `pillWeg()` fragt auf „Heute“ und bei den letzten Tagen nach, „Behalten“ steht zuerst. Das Protokoll (`log`, `weg`) merkt sich dazu die Kennung.
- **Kind trägt Haken nach:** Knopf unter „Tabletten, letzte 7 Tage“ (Route `POST tabl_nach`, nur mit „helfen“ und ab dem ersten Haken überhaupt). Ergänzt nur Fehlendes, Uhrzeit laut Plan, `source` = `kind`, Anzeige „nachgetragen“. Prüft `t29`. Auch Nachträge der Eltern (`source` = `nachtrag`, ältere erkennt `NACH`) zählen als genommen, aber nie in den üblichen Uhrzeiten. Statistik, Tagesansicht und Wochenbericht nennen ihre Zahl.
- **Haken gehen nicht verloren:** `save()` legt jeden Eintrag zuerst in die Warteschlange (`ij.queue`) und nimmt ihn erst nach der Antwort des Servers heraus. `load()` zeigt Wartendes weiter an.
- **Planänderungen gelten ab heute:** `plan_merken()` hebt vor einer Änderung den alten Plan für die Tage bis gestern auf (kv `plan_alt`, ohne Namen). `plan_am()`/`slots_am()` (PHP) und `planAm()`/`slotsAm()` (JS) liefern den Plan eines Tages. Prüft `t27`.
- **Übungen (`ueben.js`):** 16 in `bilder.js` (`EX` Texte, `POSE` zwei Haltungen je Übung für die bewegte Figur), persönliche Auswahl in kv `uebungen`. Geführte Runden (`ROUND`, Plan je Wochentag in `WEEK`) mit Ansage über `speechSynthesis`, Medaillen nach 5/15/40 verschiedenen Tagen, Wochenziel 3× Gleichgewicht und 2× Kraft (WHO ab 65). **Heute-Seite:** zusätzliche Punkte in kv `extras`. **Lupe:** Kamera mit Zoom, Licht und Standbild, speichert nichts.
- **Gesund bleiben (`gesund.js`):** Ausdauer (Tagesziel kv `ziele.tag`, Vorgabe 45 Minuten, Extra-Ziel `ziele.extra`, Vorgabe 60; Wochenziel `ziele.min`, Vorgabe 150; Schritte über 4.000 zählen mit 100 je Minute), Blutwerte (`lab`, gespeichert in mg/dl, %, ml/min), Hörgerät (`hear`), Treffen (`treff`, feste Treffen kv `treffs`), Eiweiß (`prot`), Kopftraining (`quiz`), rauch- und alkoholfrei (`frei`). Neue Bereiche `labor`, `alltag`, `frei` starten auf „nur ich“. Die Liste „Sichere Wohnung“ gilt für die ganze Familie (Einstellung `wohnung`, Route `POST wohnung`).
- **Nahrungsergänzung (`NE`, `M`, `PAIR` in `gesund.js`):** Höchstmengen (BfR), wenige häufige Wechselwirkungen anhand der Namen im Plan, Warnung bei doppelt oder fast gleich eingetragenen Mitteln (`dupes`). Bewusst als unvollständig gekennzeichnet.
- **Blutdruck senken** (`senken.js`, `#senken`, Karte auf „Heute“ der Eltern mit wechselndem Kurztipp): Tipps nach der Nationalen VersorgungsLeitlinie Hypertonie und gesundheitsinformation.de, speichert nichts. Bewusst klar: Tabletten nie selbst weglassen, nur mit dem Arzt; Kaliumsalz nur nach Rücksprache. Prüft `t32`.
- **Hilfe und Sturz-Alarm:** `hilfe.js` (Hilfe-Knopf der Eltern, Karte beim Kind), Route `alarm` (Zustand in kv `alarm`, Mitteilung an das Kind, Wiederholung bis „Ich kümmere mich“). In der Android-App: `SturzService.kt` (Vordergrunddienst, Nachfrage, Wiederholung ohne Netz), `FallDetector.java` (Erkennung ohne Android-Abhängigkeit), `AlarmActivity.kt`. Deutlicher Sturz wird sofort gemeldet, unklarer erst nach 30 Sekunden ohne Antwort. Prüfung mit dem MobiFall-Datensatz: `tools/sturz/Pruefen.java` (259 von 288 Stürzen erkannt, 9 Fehlalarme in 342 Alltagsaufnahmen, alle beim Einsteigen ins Auto; junge Testpersonen). Ablauf im Emulator: Workflow `android-test.yml` (Zweig `sturz-test` oder von Hand).
- **Ansicht des Kindes:** Klasse `kid` am `<html>` macht sie kompakter (Ende von `app.css`), die Eltern behalten die große Ansicht. `aktivitaet.js` zeigt je Elternteil, was zuletzt eingetragen oder übertragen wurde (Route `protokoll`, Tabelle `log` für Übertragungen und gelöschte Einträge, 30 Tage). Es gelten die Freigaben der Eltern. Route `speicher`: Größe auf dem Server.
- **Statistik für das Kind** (`statistik.js`, `#statistik/<id>`, `#tag/<id>/<Datum>`): Kennzahlen (letzte 7 volle Tage gegen die 28 Tage davor), Verlauf über Woche, Monat, 3 Monate, Jahr, übliche Uhrzeiten, jeder Tag im Detail. Gerechnet wird auf dem Handy aus `GET data`, also nur mit Freigegebenem. Schritte je Stunde kommen aus der Tabelle `log` (Route `GET tagesgang`, 30 Tage).
- **Meldungen an das Kind** (`api/melden.php`, `melden.js`): jede neue Blutdruckmessung (`messung_melden()`, aus `save_entries()`), jeder volle Kilometer je Elternteil und Tag (`km_melden()`), Tabletten am Abend, kaum Schritte bis mittags, 24 Stunden keine Daten vom Handy, 30 % weniger Schritte, mehrmals erhöhter Blutdruck, Gewichtsabnahme, sonntags ab 18 Uhr der Wochenbericht (auch `#bericht`, Route `bericht`). Aufruf aus `run_due()`. Nur was für alle freigegeben ist; Schalter je Art in kv `melden` des Kindes (Route `POST melden`). `selten()` hält Pausen zwischen gleichen Trend-Meldungen ein. Vergleich wie in `statistik.js`: 7 volle Tage gegen die 28 davor. Regeln prüft `tools/tests/immerjung/melden_test.php` (Teil von `t25`).
- **E-Mail bei Störungen** (`api/pruefen.php`, Karte in `melden.js`): läuft in `run_due()` mit, von 8 bis 22 Uhr. Meldet dem Kind je Störung einmal: 6 Stunden keine gespeicherte Übertragung (die Zeit bis 7 Uhr zählt nicht), Handy meldet sich, aber nichts wird gespeichert, Zusatz-App veraltet, Hintergrund oder Akku-Ausnahme nicht erlaubt. Adresse nur in der Datenbank (kv `pruefmail`), nur bei freigegebener Bewegung, keine Gesundheitswerte in der E-Mail. `GET status` liefert `takt`: ob die geplante Aufgabe in den letzten 30 Minuten lief.
- **Zustellung prüfen** (`#ankunft`): Tabelle `pushlog` (14 Tage) hält je Mitteilung Zeit und Antwort des Push-Dienstes fest, `sw.js` bestätigt den Empfang (`POST push_da`). `POST push_probe` bestellt eine Probe, die nur die geplante Aufgabe verschickt (`probe_faellig()`).
- **Challenges:** `reise.js` (Wochen-Duell, längster Spaziergang, Karte der Reise), `api/reise.php` (Orte Stuttgart-Vaihingen bis Breslau, Kilometer als Luftlinie von Ort zu Ort, Mitteilungen bei neuem Ort und montags ab 9 Uhr mit dem Wochensieger). Startdatum in kv `reise` (uid 0). Der längste Spaziergang kommt aus `meta.langMin` der Schritte (`Spaziergang.java`, ab App-Version 13) oder aus eingetragenen Spaziergängen. Kartenumrisse: Natural Earth (gemeinfrei).
- **Übertragung:** `Takt.kt` überträgt alle 15 Minuten auch bei ruhendem Handy, zusätzlich zur normalen Hintergrundaufgabe.
- **Diagramme in den PDFs** (`druck.js`, gezeichnet über `zeichne` in `B.pdf`): Blutdruck und Puls je Tag (bis etwa 3 Monate), Kalenderwoche und Monat, bis 14 Zeitpunkte mit Zahlen darunter; Blutwerte, Gewicht und Schritte als kleine Diagramme. Längere Messpausen sind gepunktet. Gilt für „PDF für den Arzt“, die Ausgabe des Kindes und die Werte-Tafel. Prüft `t30`.
- **Werte-Tafel:** `tafel.js` (Tage als Spalten, Kurven mit Normalbereich, PDF, Excel). Unwahrscheinliche Blutwerte fragt `seltsam()` in `labor.js` nach.
- **Bei Änderungen** an der Oberfläche `CACHE` in `public/immerjung/sw.js` hochzählen.

- **Schritte und Kilometer** (`schritte.js`): Tag, Woche, Monat, Jahr mit Vergleichen ab Stuttgart (Luftlinie aus Koordinaten, 70 cm je Schritt). Monatssummen ohne heute liefert `GET data` als `gang`.
- **Bewegen** zeigt nur die Runde für heute; Weiteres liegt unter `#runden`, `#einzeln`, `#fortschritt`, `#schritte`.
- **Messgerät fotografieren** (`foto.js`, `leser.js`, `leser.bin`): liest Blutdruck-Displays komplett auf dem Handy (eigenes kleines Netz als Web Worker, kein Cloud-Dienst, Foto wird nicht gespeichert). Gespeichert wird erst nach „Stimmt, speichern", Quelle `foto`. Trainingsskripte in `tools/leser`; echte Beispielfotos: „blood_pressure_monitors" von lixiaoqing (Roboflow, CC BY 4.0), Code-Repo `lixiaoqingnnz/Blood-pressure-monitor-OCR` (MIT).
- **Messwerte für das Kind** (`werte.js`, `#werte/<id>`): Blutdruck, Puls, Blutwerte. Nicht Freigegebenes liefert der Server nicht; das Kind kann höchstens einmal am Tag fragen (`POST bitte`), freigeben kann nur der Elternteil (`POST bitte_antwort` oder „Wer sieht was?").
- **Laborzettel** (`labor.js`, `zettel.js`, `ocr/`): 12 Blutwerte von Hand oder per Foto. Texterkennung läuft auf dem Handy (tesseract.js 7 und tesseract.js-core 7, Apache-2.0; Sprachdaten `@tesseract.js-data/deu`), wird erst beim ersten Foto geladen. Jeder Wert wird mehrfach gelesen und auf Plausibilität geprüft; Unsicheres muss bestätigt werden. Das Kind darf Laborwerte nur eintragen, wenn der Elternteil „Einrichten" erlaubt und Blutwerte freigegeben hat.
- **Laborzettel mit mehreren Tagen:** Jede Datumsspalte wird einzeln erkannt, der Nutzer wählt die Tage. Schon eingetragene Tage sind abgewählt; ein nicht lesbares Datum muss eingetippt werden.
- **Schritte-App:** überträgt alle 15 Minuten und meldet Version, Hintergrund-Erlaubnis und Akku-Ausnahme (`device_app`). Eltern und Kind sehen, was noch fehlt.

---

## 14. Hausverbrauch (todorotech.de/verbrauch)

Eigenständige PWA für Strom, Wärme und Wasser. Eigener Ordner `public/verbrauch/`, eigener Datenordner `verbrauch-data/` neben `httpdocs`, eigenes Cookie (`hv_session`, Pfad `/verbrauch/`), eigener Zwischenspeicher (`verbrauch-…`) und eigene `localStorage`-Schlüssel (`hv_…`). Nichts davon wird mit den anderen Apps geteilt.

- **Aufbau:** vier Bereiche (Zähler, Statistiken, Objekt, Tipps) und Einstellungen. `app.js` Oberfläche, `texte.js` Zeichnungen, Vergleichswerte und Tipps mit Quellen, `charts.js` Diagramme, `app.css`.
- **Rechnen:** `calc.js` bildet aus Zählerständen Verbrauch, Kosten und Hochrechnung (tageweise verteilt, mit Zählerwechsel und Preisänderungen) und erkennt Ablesungen in CSV, Tabellen und JSON. `xlsx.js` liest Excel ohne Fremdbibliothek. Test: `node tools/tests/verbrauch/calc.test.js`.
- **Kamera:** `scan.js` liest Ziffern auf dem Gerät, Gewichte in `ziffern.bin`. Selbst trainiert auf künstlich erzeugten Ziffern (`tools/ziffern/`), kein Bild verlässt das Handy.
- **Ohne Netz:** Ablesungen landen in einer Warteschlange und werden später übertragen.
- **Server:** `api/index.php` (alle Routen `?a=…`), `api/lib.php` (Datenbank, Anmeldung, Erinnerungen, Wetter, Web Push). `migrate()` erweitert ältere Datenbanken und legt vorher `vor-version-1.sqlite` an.
- **Einrichten:** einmalig mit Code. Im Repository liegt nur der Hash (`api/config.php`), danach ist die Route gesperrt.
- **Home Assistant** sendet stündlich per `rest_command` an `?a=ingest` (Kopfzeile `X-Token`), dazu einmalig den Verlauf aus der Langzeitstatistik per Skript. Den fertigen Block zeigt die App in den Einstellungen. Kleinere Stände als der letzte werden abgelehnt.
- **Außentemperatur:** Tageswerte von Open-Meteo (CC BY 4.0), Ort auf eine Nachkommastelle gerundet.
- **Erinnerungen:** `run_reminders()` läuft bei jeder Sendung von Home Assistant mit, auch für Kündigungsfristen. Ohne Home Assistant in Plesk eine geplante Aufgabe anlegen: *PHP-Skript ausführen*, `httpdocs/verbrauch/api/cron.php`, stündlich.

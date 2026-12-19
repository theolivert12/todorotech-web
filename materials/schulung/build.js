// Todorotech – Schulungs-Teaser (10 Folien), gebaut mit pptxgenjs
// Neu bauen: node build.js ../../public/downloads/todorotech-schulungsangebot.pptx
// Benötigt pptxgenjs, react, react-dom, react-icons, sharp. applyTheme() stammt aus dem pptx-Skill von Claude
// (Umgebungsvariable SKILL) – am einfachsten Claude bitten, die Folien neu zu bauen.
const pptxgen = require("pptxgenjs");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const sharp = require("sharp");
const Lu = require("react-icons/lu");
const { applyTheme } = require(process.env.SKILL + "/scripts/apply_theme.js");

const OUT = process.argv[2] || "todorotech-schulungsangebot.pptx";
const SITE = "https://todorotech.de";

const THEME = {
  name: "Todorotech",
  headFontFace: "Arial",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "0F172A", lt1: "FFFFFF", dk2: "1E293B", lt2: "F1F5F9",
    accent1: "E11D48", accent2: "FB3B63", accent3: "64748B", accent4: "FFE4E6",
    accent5: "94A3B8", accent6: "BE123C", hlink: "E11D48", folHlink: "BE123C",
  },
};
const HEX = THEME.colors;

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 x 5.625 in
pres.author = "Oliver Todorovic";
pres.company = "Todorotech";
pres.title = "Todorotech – Schulungs- und Beratungsangebot";
pres.subject = "KI im Geschäftsprozessmanagement, Anforderungsmanagement für KI-Projekte, Smart Logistics";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

// ---------- Hilfen: Icons & Liniengraph als PNG ----------
async function icon(Comp, color, px = 256) {
  const svg = renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: px }));
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}
async function lineArt(kind, w = 1600, h = 700, dark = true) {
  const paths = {
    chaos: "M0 600 C90 470 150 650 230 520 S360 600 420 440 S560 500 620 330 S760 300 840 200 S1000 160 1100 120 L1600 60",
    steps: "M0 620 L260 620 L260 500 L560 500 L560 360 L860 360 L860 210 L1600 70",
    curve: "M0 640 C300 640 460 610 680 440 S1100 110 1600 70",
  };
  const grid = dark ? "#1E293B" : "#E2E8F0";
  let g = "";
  for (let x = 100; x < w; x += 100) g += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${grid}" stroke-width="2"/>`;
  for (let y = 70; y < h; y += 110) g += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${grid}" stroke-width="2"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${g}
    <path d="M0 650 C500 640 1000 330 1600 70" fill="none" stroke="${dark ? "#94A3B8" : "#64748B"}" stroke-width="4" stroke-dasharray="16 18"/>
    <path d="${paths[kind]}" fill="none" stroke="#FB3B63" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="1590" cy="68" r="16" fill="#FB3B63"/></svg>`;
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}

// ---------- Layouts ----------
const FOOT = { x: 0.6, y: 5.22, w: 6, h: 0.25, fontSize: 9 };
pres.defineSlideMaster({
  title: "TITLE_DARK",
  background: { color: HEX.dk1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 1.45, w: 6.4, h: 1.6, fontSize: 40, bold: true, color: C.background1, valign: "top", align: "left", fontFace: THEME.headFontFace }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.6, y: 3.15, w: 5.6, h: 0.9, fontSize: 16, color: C.accent5, valign: "top", align: "left" }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTENT_LIGHT",
  background: { color: HEX.lt1 },
  margin: [0.5, 0.6, 0.5, 0.6],
  objects: [
    { placeholder: { options: { name: "kicker", type: "body", x: 0.6, y: 0.38, w: 6, h: 0.3, fontSize: 10, bold: true, color: C.accent1, charSpacing: 2, align: "left" }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.66, w: 8.8, h: 0.75, fontSize: 30, bold: true, color: C.text1, valign: "top", align: "left", fontFace: THEME.headFontFace }, text: "" } },
    { text: { text: "Todorotech · todorotech.de", options: { ...FOOT, color: C.accent3 } } },
  ],
  slideNumber: { x: 9.0, y: 5.22, w: 0.4, h: 0.25, fontSize: 9, color: C.accent3, align: "right" },
});
pres.defineSlideMaster({
  title: "CONTENT_DARK",
  background: { color: HEX.dk1 },
  objects: [
    { placeholder: { options: { name: "kicker", type: "body", x: 0.6, y: 0.38, w: 6, h: 0.3, fontSize: 10, bold: true, color: C.accent2, charSpacing: 2, align: "left" }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.66, w: 8.8, h: 0.75, fontSize: 30, bold: true, color: C.background1, valign: "top", align: "left", fontFace: THEME.headFontFace }, text: "" } },
    { text: { text: "Todorotech · todorotech.de", options: { ...FOOT, color: C.accent5 } } },
  ],
  slideNumber: { x: 9.0, y: 5.22, w: 0.4, h: 0.25, fontSize: 9, color: C.accent5, align: "right" },
});

const T = (opts) => ({ isTextBox: true, margin: 0, valign: "top", ...opts });
const numLabel = (s, text, x, y, color) =>
  s.addText(text, T({ x, y, w: 0.6, h: 0.3, fontSize: 12, bold: true, color, fontFace: "Courier New", objectName: "Nummer " + text }));

(async () => {
  const icons = {
    map: await icon(Lu.LuMap, HEX.accent1), puzzle: await icon(Lu.LuPuzzle, HEX.accent1), scale: await icon(Lu.LuScale, HEX.accent1),
    search: await icon(Lu.LuSearch, HEX.lt1), shapes: await icon(Lu.LuWorkflow, HEX.lt1), grad: await icon(Lu.LuGraduationCap, HEX.lt1), rocket: await icon(Lu.LuRocket, HEX.lt1),
    bpm: await icon(Lu.LuWorkflow, HEX.accent1), req: await icon(Lu.LuClipboardList, HEX.accent1), log: await icon(Lu.LuTruck, HEX.accent1),
    file: await icon(Lu.LuFileText, HEX.accent1), mail: await icon(Lu.LuMail, HEX.lt1), link: await icon(Lu.LuLinkedin, HEX.lt1), globe: await icon(Lu.LuGlobe, HEX.lt1),
    o1: await icon(Lu.LuBrainCircuit, HEX.accent1), o2: await icon(Lu.LuListChecks, HEX.accent1), o3: await icon(Lu.LuTarget, HEX.accent1),
    o4: await icon(Lu.LuUsers, HEX.accent1), o5: await icon(Lu.LuShieldCheck, HEX.accent1), o6: await icon(Lu.LuFileCheck, HEX.accent1),
  };
  const artChaos = await lineArt("chaos");
  const artCurve = await lineArt("curve");

  // ---- 1 Titel ----
  pres.addSection({ title: "Einstieg" });
  let s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Einstieg" });
  s.addImage({ data: artChaos, x: 3.6, y: 2.55, w: 6.4, h: 2.8, objectName: "Liniengraph Ist zu Soll" });
  s.addText([{ text: "Todo", options: { color: C.background1 } }, { text: "rotech.", options: { color: C.accent2 } }],
    T({ x: 0.6, y: 0.5, w: 4, h: 0.5, fontSize: 22, bold: true, fontFace: THEME.headFontFace, objectName: "Wortmarke" }));
  s.addText("SCHULUNGS- & BERATUNGSANGEBOT", T({ x: 0.6, y: 1.12, w: 6, h: 0.3, fontSize: 11, bold: true, color: C.accent2, charSpacing: 3, objectName: "Kicker" }));
  s.addText([{ text: "Prozesse optimieren.", options: { breakLine: true } }, { text: "Mit KI & System.", options: { color: C.accent2 } }], { placeholder: "title" });
  s.addText("Praxisnahe Workshops und Beratung für KI im Geschäftsprozessmanagement, Anforderungsmanagement und Smart Logistics.", { placeholder: "body" });
  s.addText("Oliver Todorovic · todorotech.de", T({ x: 0.6, y: 4.95, w: 4, h: 0.3, fontSize: 11, color: C.accent5, objectName: "Autor" }));
  s.addNotes("Kurzer Einstieg: Wer ich bin und worum es in dieser Übersicht geht – Schulungen und Beratung rund um KI, Prozesse und Logistik. Die rote Linie im Hintergrund steht für den Ist-Prozess, der sich der gestrichelten Soll-Linie annähert.");

  // ---- 2 Warum jetzt ----
  pres.addSection({ title: "Ausgangslage" });
  s = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: "Ausgangslage" });
  s.addText("01 — AUSGANGSLAGE", { placeholder: "kicker" });
  s.addText("Warum gerade jetzt?", { placeholder: "title" });
  const why = [
    ["map", "Modelle ohne Wirkung", "Prozesslandkarten in ARIS oder BIC sind vorhanden, werden aber als Dokumentation gepflegt statt als Steuerungsinstrument genutzt."],
    ["puzzle", "KI als Insellösung", "Fachbereiche testen KI-Tools, ohne Bezug zu Prozessen, Daten und Verantwortlichkeiten. Der Nutzen bleibt zufällig."],
    ["scale", "KI-Kompetenz gefragt", "Die EU-KI-Verordnung verpflichtet Unternehmen, die KI einsetzen, zu Maßnahmen für die KI-Kompetenz ihres Personals."],
  ];
  why.forEach(([ic, h, t], i) => {
    const x = 0.6 + i * 3.0;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.75, w: 2.8, h: 3.05, fill: { color: C.background2 }, rectRadius: 0.12, line: { type: "none" }, objectName: "Karte " + h });
    s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: 2.05, w: 0.62, h: 0.62, fill: { color: C.accent4 }, line: { type: "none" }, objectName: "Icon-Kreis " + h });
    s.addImage({ data: icons[ic], x: x + 0.44, y: 2.19, w: 0.34, h: 0.34, objectName: "Icon " + h });
    s.addText(h, T({ x: x + 0.3, y: 2.9, w: 2.25, h: 0.6, fontSize: 16, bold: true, color: C.text1, fontFace: THEME.headFontFace, objectName: "Titel " + h }));
    s.addText(t, T({ x: x + 0.3, y: 3.55, w: 2.25, h: 1.15, fontSize: 12, color: C.text2, objectName: "Text " + h }));
  });
  s.addNotes("Drei typische Beobachtungen aus Unternehmen. Punkt 3: Art. 4 der KI-Verordnung (KI-Kompetenz) gilt seit 2. Februar 2025; seit der Omnibus-Änderung vom 27. Juli 2026 muss kein bestimmtes Kompetenzniveau garantiert werden – Maßnahmen bleiben aber Pflicht. Keine Rechtsberatung.");

  // ---- 3 Ansatz ----
  s = pres.addSlide({ masterName: "CONTENT_DARK", sectionTitle: "Ausgangslage" });
  s.addText("02 — MEIN ANSATZ", { placeholder: "kicker" });
  s.addText("Vom Ist-Prozess zur gelebten Lösung", { placeholder: "title" });
  s.addShape(pres.shapes.LINE, { x: 1.15, y: 2.55, w: 7.5, h: 0, line: { color: C.accent2, width: 2.5 }, objectName: "Verbindungslinie" });
  const steps = [
    ["search", "Analyse", "Prozesse, Daten und Schwachstellen verstehen"],
    ["shapes", "Modellierung", "Soll-Prozess mit KI-Schritten in ARIS oder BIC abbilden"],
    ["grad", "Befähigung", "Teams in Workshops praxisnah qualifizieren"],
    ["rocket", "Umsetzung", "Pilotieren, messen und im Alltag verankern"],
  ];
  steps.forEach(([ic, h, t], i) => {
    const x = 0.6 + i * 2.25;
    s.addShape(pres.shapes.OVAL, { x: x + 0.15, y: 2.1, w: 0.9, h: 0.9, fill: { color: C.accent1 }, line: { color: C.text1, width: 4 }, objectName: "Schritt-Kreis " + h });
    s.addImage({ data: icons[ic], x: x + 0.38, y: 2.33, w: 0.44, h: 0.44, objectName: "Icon " + h });
    numLabel(s, "0" + (i + 1), x + 0.15, 1.65, C.accent5);
    s.addText(h, T({ x: x + 0.15, y: 3.2, w: 2.0, h: 0.4, fontSize: 18, bold: true, color: C.background1, fontFace: THEME.headFontFace, objectName: "Titel " + h }));
    s.addText(t, T({ x: x + 0.15, y: 3.65, w: 1.95, h: 0.9, fontSize: 12, color: C.accent5, objectName: "Text " + h }));
  });
  s.addNotes("Die vier Phasen ziehen sich durch Beratung und Workshops – und auch durch die Website. Wichtig: Es geht nicht um Technologie um ihrer selbst willen, sondern um Prozesse, die danach messbar besser laufen.");

  // ---- 4 Kompetenzfelder ----
  pres.addSection({ title: "Angebot" });
  s = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: "Angebot" });
  s.addText("03 — EXPERTISE & BERATUNG", { placeholder: "kicker" });
  s.addText("Drei Kompetenzfelder", { placeholder: "title" });
  const fields = [
    ["bpm", "01", "KI-gestütztes BPM", "Prozessmodellierung mit ARIS & BIC, kombiniert mit LLMs und KI-Automatisierungen zur Ineffizienzbehebung.", "whitepaper-ki-geschaeftsprozessmanagement.pdf"],
    ["req", "02", "IT Business Consulting", "Strukturiertes Requirements Engineering an der Schnittstelle zwischen Fachbereichen, IT-Betrieb und Management.", "whitepaper-anforderungsmanagement-ki-projekte.pdf"],
    ["log", "03", "Smart Logistics & Digital", "Wertstromanalysen, Prozessplanung und die Integration ergonomischer sowie digitaler Assistenzsysteme.", "whitepaper-smart-logistics.pdf"],
  ];
  fields.forEach(([ic, n, h, t, pdf], i) => {
    const x = 0.6 + i * 3.0;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.75, w: 2.8, h: 3.15, fill: { color: C.background1 }, line: { color: "E2E8F0", width: 1 }, rectRadius: 0.12, shadow: { type: "outer", color: "0F172A", opacity: 0.08, blur: 8, offset: 2, angle: 90 }, objectName: "Karte " + h });
    numLabel(s, n, x + 0.3, 2.0, C.accent1);
    s.addImage({ data: icons[ic], x: x + 2.1, y: 1.97, w: 0.38, h: 0.38, objectName: "Icon " + h });
    s.addText(h, T({ x: x + 0.3, y: 2.55, w: 2.3, h: 0.6, fontSize: 16, bold: true, color: C.text1, fontFace: THEME.headFontFace, objectName: "Titel " + h }));
    s.addText(t, T({ x: x + 0.3, y: 3.2, w: 2.25, h: 1.15, fontSize: 12, color: C.text2, objectName: "Text " + h }));
    s.addText([{ text: "Whitepaper lesen →", options: { hyperlink: { url: `${SITE}/downloads/${pdf}`, tooltip: "Whitepaper als PDF" } } }],
      T({ x: x + 0.3, y: 4.42, w: 2.2, h: 0.3, fontSize: 12, bold: true, color: C.accent1, objectName: "Link Whitepaper " + n }));
  });
  s.addNotes("Die drei Felder der Beratung. Zu jedem Feld gibt es ein kostenloses Whitepaper auf todorotech.de – die Links auf der Folie führen direkt dorthin.");

  // ---- 5 Workshop KI im BPM ----
  s = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: "Angebot" });
  s.addText("04 — WORKSHOP · 1–2 TAGE", { placeholder: "kicker" });
  s.addText("KI im Geschäftsprozessmanagement", { placeholder: "title" });
  s.addText("Lernen Sie, wie Sie KI-Tools zur Automatisierung von Prozessschritten und Dokumentenanalyse praktisch in bestehende Workflows einbinden.",
    T({ x: 0.6, y: 1.65, w: 3.4, h: 1.3, fontSize: 15, color: C.text2, objectName: "Beschreibung" }));
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 3.25, w: 3.4, h: 1.55, fill: { color: C.accent4 }, line: { type: "none" }, rectRadius: 0.12, objectName: "Zielgruppe Box" });
  s.addText([{ text: "Für wen?", options: { bold: true, color: C.accent6, breakLine: true } },
    { text: "Prozessverantwortliche, BPM-Teams, Fachbereichsleitungen und IT-Koordination." }],
    T({ x: 0.85, y: 3.45, w: 2.95, h: 1.2, fontSize: 13, color: C.text1, paraSpaceAfter: 4, objectName: "Zielgruppe" }));
  const agenda1 = [
    ["Grundlagen", "Was LLMs und KI-Automatisierung in Prozessen leisten können – und was nicht"],
    ["Potenziale finden", "Prozesslandkarte nach KI-Kandidaten durchsuchen und bewerten"],
    ["Modellieren mit KI", "Vom Interview zum Modellentwurf in ARIS oder BIC"],
    ["Dokumente & Daten", "KI zur Dokumentenanalyse in bestehende Workflows einbinden"],
    ["Governance & Transfer", "Review-Schritte, Datenrichtlinie und eigener Pilot-Fahrplan"],
  ];
  agenda1.forEach(([h, t], i) => {
    const y = 1.65 + i * 0.66;
    s.addShape(pres.shapes.OVAL, { x: 4.45, y: y + 0.04, w: 0.42, h: 0.42, fill: { color: C.text1 }, line: { type: "none" }, objectName: "Modul-Punkt " + (i + 1) });
    s.addText(String(i + 1), T({ x: 4.45, y: y + 0.04, w: 0.42, h: 0.42, fontSize: 12, bold: true, color: C.background1, align: "center", valign: "middle", objectName: "Modul-Nr " + (i + 1) }));
    s.addText([{ text: h, options: { bold: true, color: C.text1, breakLine: true } }, { text: t, options: { color: C.text2 } }],
      T({ x: 5.05, y, w: 4.35, h: 0.62, fontSize: 12, objectName: "Modul " + h }));
  });
  s.addNotes("Mögliche Agenda – wird im Vorgespräch an Ihre Prozesse, Werkzeuge und Ziele angepasst. Bei der zweitägigen Variante arbeiten die Teilnehmenden an einem eigenen Prozess.");

  // ---- 6 Seminar Anforderungsmanagement ----
  s = pres.addSlide({ masterName: "CONTENT_DARK", sectionTitle: "Angebot" });
  s.addText("05 — PRAXIS-SEMINAR", { placeholder: "kicker" });
  s.addText("Anforderungsmanagement für KI-Projekte", { placeholder: "title" });
  s.addText("Von der Idee zum technischen Pflichtenheft: Wie Fachbereiche und IT gemeinsam funktionierende KI-Lösungen konzipieren.",
    T({ x: 0.6, y: 1.6, w: 8.6, h: 0.6, fontSize: 15, color: C.accent5, objectName: "Beschreibung" }));
  const mods = [
    ["Warum KI anders ist", "Probabilistische Ergebnisse, Daten als Teil der Lösung"],
    ["7 Dimensionen", "Zweck, Daten, Qualität, Mensch, Betrieb, Recht, Nutzen"],
    ["Akzeptanz-kriterien", "Testdatensatz, Fehlerarten, Vergleich mit Status quo"],
    ["Pflichtenheft", "Gliederung und Formulierungsmuster zum Mitnehmen"],
  ];
  mods.forEach(([h, t], i) => {
    const x = 0.6 + i * 2.25;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 2.45, w: 2.05, h: 2.35, fill: { color: C.text2 }, line: { type: "none" }, rectRadius: 0.12, objectName: "Modul-Karte " + h });
    numLabel(s, "0" + (i + 1), x + 0.25, 2.7, C.accent2);
    s.addText(h, T({ x: x + 0.25, y: 3.15, w: 1.65, h: 0.65, fontSize: 15, bold: true, color: C.background1, fontFace: THEME.headFontFace, objectName: "Modul " + h }));
    s.addText(t, T({ x: x + 0.25, y: 3.85, w: 1.6, h: 0.85, fontSize: 12, color: C.accent5, objectName: "Modul-Text " + h }));
  });
  s.addNotes("Ein Praxis-Seminar mit vielen Übungen an echten Beispielen. Ergebnis ist eine Vorlage, die das Team direkt im nächsten KI-Projekt einsetzen kann. Vertiefung im Whitepaper 'Anforderungsmanagement für KI-Projekte'.");

  // ---- 7 Ergebnisse ----
  pres.addSection({ title: "Nutzen" });
  s = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: "Nutzen" });
  s.addText("06 — ERGEBNISSE", { placeholder: "kicker" });
  s.addText("Was Ihr Team mitnimmt", { placeholder: "title" });
  const outs = [
    ["o1", "Realistisches KI-Verständnis", "Möglichkeiten und Grenzen von KI in Prozessen einschätzen"],
    ["o2", "Bewertete Use Cases", "Eine priorisierte Liste konkreter Kandidaten"],
    ["o3", "Klares Zielbild", "Soll-Prozess mit dokumentierten KI-Schritten"],
    ["o4", "Gemeinsame Sprache", "Fachbereich und IT sprechen über dieselben Anforderungen"],
    ["o5", "Governance-Grundlagen", "Review, Datenregeln und Bezug zur KI-Verordnung"],
    ["o6", "Vorlagen", "Checklisten und Pflichtenheft-Gliederung zum Weiterarbeiten"],
  ];
  outs.forEach(([ic, h, t], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 0.6 + col * 3.0, y = 1.7 + row * 1.6;
    s.addShape(pres.shapes.OVAL, { x, y: y + 0.05, w: 0.6, h: 0.6, fill: { color: C.accent4 }, line: { type: "none" }, objectName: "Icon-Kreis " + h });
    s.addImage({ data: icons[ic], x: x + 0.14, y: y + 0.19, w: 0.32, h: 0.32, objectName: "Icon " + h });
    s.addText(h, T({ x: x + 0.8, y: y + 0.02, w: 2.05, h: 0.5, fontSize: 14, bold: true, color: C.text1, fontFace: THEME.headFontFace, objectName: "Titel " + h }));
    s.addText(t, T({ x: x + 0.8, y: y + 0.55, w: 2.05, h: 0.8, fontSize: 12, color: C.text2, objectName: "Text " + h }));
  });
  s.addNotes("Konkrete Ergebnisse statt Folienwissen: Jede Schulung endet mit Material, das im Alltag weiterverwendet wird.");

  // ---- 8 KI-Verordnung Zeitstrahl ----
  s = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: "Nutzen" });
  s.addText("07 — EU-KI-VERORDNUNG", { placeholder: "kicker" });
  s.addText("Die wichtigsten Termine im Blick", { placeholder: "title" });
  s.addShape(pres.shapes.LINE, { x: 0.8, y: 2.6, w: 8.4, h: 0, line: { color: C.text1, width: 2 }, objectName: "Zeitachse" });
  const dates = [
    ["02.02.2025", ["Verbote &", "KI-Kompetenz"], "Verbotene Praktiken und Art. 4 (KI-Kompetenz) gelten", true],
    ["27.07.2026", ["Omnibus-", "Änderung"], "VO (EU) 2026/1744 in Kraft: Fristen verschoben, Art. 4 neu gefasst", true],
    ["02.12.2027", ["Hochrisiko-KI", "Anhang III"], "Pflichten für eigenständige Hochrisiko-KI-Systeme", false],
    ["02.08.2028", ["Hochrisiko-KI", "Anhang I"], "Pflichten für KI in regulierten Produkten", false],
  ];
  dates.forEach(([d, h, t, past], i) => {
    const x = 0.8 + i * 2.2;
    s.addShape(pres.shapes.OVAL, { x: x - 0.01, y: 2.45, w: 0.3, h: 0.3, fill: { color: past ? C.accent1 : C.background1 }, line: { color: C.accent1, width: 2.5 }, objectName: "Termin-Punkt " + d });
    s.addText(d, T({ x, y: 1.85, w: 2.0, h: 0.35, fontSize: 14, bold: true, color: C.accent1, fontFace: "Courier New", objectName: "Datum " + d }));
    s.addText([{ text: h[0], options: { breakLine: true } }, { text: h[1] }], T({ x, y: 3.0, w: 2.0, h: 0.55, fontSize: 14, bold: true, color: C.text1, fontFace: THEME.headFontFace, objectName: "Termin " + h.join(" ") }));
    s.addText(t, T({ x, y: 3.65, w: 1.95, h: 0.95, fontSize: 12, color: C.text2, objectName: "Termin-Text " + d }));
  });
  s.addText("Allgemeine Information, keine Rechtsberatung. Maßgeblich ist der aktuelle Verordnungstext (VO (EU) 2024/1689 i. d. F. der VO (EU) 2026/1744).",
    T({ x: 0.6, y: 4.75, w: 8.8, h: 0.3, fontSize: 10, italic: true, color: C.accent3, objectName: "Hinweis" }));
  s.addNotes("Gefüllte Punkte = bereits geltend, leere = kommend. Die Workshops unterstützen beim Aufbau von KI-Kompetenz und bei der Einordnung von Use Cases.");

  // ---- 9 Whitepapers ----
  pres.addSection({ title: "Abschluss" });
  s = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle: "Abschluss" });
  s.addText("08 — VERTIEFEN", { placeholder: "kicker" });
  s.addText("Kostenlose Whitepapers zum Weiterlesen", { placeholder: "title" });
  const wps = [
    ["01", "KI-gestütztes Geschäftsprozessmanagement", "Vom Prozessmodell zur Automatisierung mit ARIS, BIC und LLMs", "whitepaper-ki-geschaeftsprozessmanagement.pdf"],
    ["02", "Anforderungsmanagement für KI-Projekte", "Von der Idee zum belastbaren Pflichtenheft", "whitepaper-anforderungsmanagement-ki-projekte.pdf"],
    ["03", "Smart Logistics & digitale Assistenzsysteme", "Wertstromanalyse trifft ergonomische Assistenz", "whitepaper-smart-logistics.pdf"],
  ];
  wps.forEach(([n, h, t, pdf], i) => {
    const y = 1.7 + i * 1.07;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y, w: 8.8, h: 0.92, fill: { color: C.background2 }, line: { type: "none" }, rectRadius: 0.1, objectName: "Whitepaper-Zeile " + n });
    s.addImage({ data: icons.file, x: 0.9, y: y + 0.27, w: 0.38, h: 0.38, objectName: "Icon Whitepaper " + n });
    s.addText([{ text: "WHITEPAPER " + n, options: { fontSize: 10, bold: true, color: C.accent1, breakLine: true, charSpacing: 2 } },
      { text: h, options: { fontSize: 15, bold: true, color: C.text1, fontFace: THEME.headFontFace } }],
      T({ x: 1.55, y: y + 0.14, w: 4.6, h: 0.65, objectName: "Whitepaper-Titel " + n }));
    s.addText(t, T({ x: 6.1, y: y + 0.17, w: 2.1, h: 0.6, fontSize: 11, color: C.text2, objectName: "Whitepaper-Text " + n }));
    s.addText([{ text: "PDF →", options: { hyperlink: { url: `${SITE}/downloads/${pdf}`, tooltip: "Whitepaper öffnen" } } }],
      T({ x: 8.35, y: y + 0.3, w: 0.85, h: 0.35, fontSize: 13, bold: true, color: C.accent1, align: "right", objectName: "Link Whitepaper " + n }));
  });
  s.addNotes("Alle drei Whitepapers stehen kostenlos auf todorotech.de im Bereich 'Wissen' zum Download bereit.");

  // ---- 10 Kontakt ----
  s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Abschluss" });
  s.addImage({ data: artCurve, x: 4.4, y: 2.6, w: 5.6, h: 2.45, objectName: "Liniengraph Ziel" });
  s.addText("UNVERBINDLICHES ERSTGESPRÄCH", T({ x: 0.6, y: 1.12, w: 6, h: 0.3, fontSize: 11, bold: true, color: C.accent2, charSpacing: 3, objectName: "Kicker" }));
  s.addText([{ text: "Lassen Sie uns", options: { breakLine: true } }, { text: "zusammenarbeiten.", options: { color: C.accent2 } }], { placeholder: "title" });
  const contacts = [
    ["mail", "info@todorotech.de", "mailto:info@todorotech.de?subject=Anfrage%20Schulung"],
    ["globe", "todorotech.de", SITE],
    ["link", "LinkedIn: Oliver Todorovic", "https://www.linkedin.com/in/oliver-todorovic-526699aa"],
  ];
  contacts.forEach(([ic, label, url], i) => {
    const y = 3.35 + i * 0.5;
    s.addShape(pres.shapes.OVAL, { x: 0.6, y, w: 0.4, h: 0.4, fill: { color: C.accent1 }, line: { type: "none" }, objectName: "Kontakt-Kreis " + label });
    s.addImage({ data: icons[ic], x: 0.69, y: y + 0.09, w: 0.22, h: 0.22, objectName: "Icon " + label });
    s.addText([{ text: label, options: { hyperlink: { url } } }], T({ x: 1.15, y: y + 0.04, w: 3.4, h: 0.35, fontSize: 15, color: C.background1, objectName: "Kontakt " + label }));
  });
  s.addText("Oliver Todorovic · Todorotech · Bad Schönborn", T({ x: 0.6, y: 4.95, w: 4, h: 0.3, fontSize: 11, color: C.accent5, objectName: "Autor" }));
  s.addNotes("Abschluss mit Kontaktmöglichkeiten. Erstgespräch: Ziele, Ausgangslage und passendes Format klären – Workshop, Seminar oder Beratung.");

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("written", OUT);
})();

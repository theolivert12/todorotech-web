/* Todorotech Fit – Lebensmittel, gezeichnete Teller/Schüsseln und Gerichte-Baukasten
   Nährwerte: Richtwerte pro 100 g (gegart, wo üblich). Speicher "recipes" für eigene Gerichte. */
(() => {
  const F = window.FIT; if (!F) return;
  const { esc, fmt, toast, isoLocal, dayKey, today } = F;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // key: [Name, Gruppe, kcal, Eiweiß, Kohlenhydrate, Fett, Standard-g, Zeichenart, Farbe, Stichwörter]
  const D = {
    haehnchen: ["Hähnchenbrust", "protein", 110, 23, 0, 1.5, 150, "meat", "#E6C08F", "hähnchen|hähnchenbrust|hähnchenschenkel|huhn|chicken"],
    pute: ["Pute", "protein", 105, 24, 0, 1, 150, "meat", "#EDCFA6", "pute|putensteak|putengeschnetzeltes|pute,"],
    rinderhack: ["Rinderhack", "protein", 175, 20, 0, 10, 125, "mince", "#8A4B32", "rinderhack|hackfleisch|hack|chili con carne"],
    steak: ["Rindersteak", "protein", 150, 22, 0, 7, 180, "steak", "#8E3B2E", "steak|rindersteak"],
    lachs: ["Lachs", "protein", 200, 20, 0, 13, 125, "fish", "#F2895C", "lachs"],
    fisch: ["Weißfisch", "protein", 85, 18, 0, 1, 150, "fish", "#EBD6B5", "ofenfisch|fisch|kabeljau"],
    thunfisch: ["Thunfisch", "protein", 110, 25, 0, 1, 100, "flakes", "#D9A98F", "thunfisch"],
    garnelen: ["Garnelen", "protein", 85, 18, 0, 1, 120, "shrimp", "#F7A07E", "garnelen|shrimps"],
    ei: ["Eier", "protein", 145, 12.5, 0.7, 10, 120, "egg", "#FFFFFF", "ei|eier|rührei|omelett|frittata|shakshuka|gekochtes ei"],
    tofu: ["Tofu", "protein", 125, 13, 2, 7, 150, "tofu", "#EFE3C4", "tofu"],
    linsen: ["Linsen", "protein", 115, 9, 17, 0.5, 150, "legume", "#9A6B3F", "linsen|linsensuppe|linsensalat"],
    kichererbsen: ["Kichererbsen", "protein", 140, 7.5, 20, 2.5, 120, "chickpea", "#E0BC7E", "kichererbsen|kichererbsensalat"],
    bohnen: ["Kidneybohnen", "protein", 115, 8, 16, 0.5, 120, "bean", "#7B2A2F", "kidneybohnen|bohnen|chili con carne"],
    edamame: ["Edamame", "protein", 120, 11, 9, 5, 100, "pea", "#7FB65A", "edamame"],
    huettenkaese: ["Hüttenkäse", "protein", 98, 12, 2.5, 4.3, 150, "curd", "#FAF8F0", "hüttenkäse"],
    feta: ["Feta", "protein", 265, 17, 0.5, 21, 50, "cube", "#F7F5EC", "feta"],
    kaese: ["Käse", "protein", 356, 25, 0, 28, 30, "cube", "#F4D27A", "käse|käsewürfel|gouda"],
    parmesan: ["Parmesan", "extra", 400, 33, 0, 29, 15, "shave", "#F1DFA6", "parmesan"],
    skyr: ["Skyr", "base", 63, 11, 4, 0.2, 250, "base", "#F6F6F2", "skyr|skyr-bowl"],
    quark: ["Magerquark", "base", 67, 12, 4, 0.3, 250, "base", "#F8F7F1", "quark|magerquark|quark-bowl"],
    joghurt: ["Joghurt", "base", 90, 5, 4.5, 5, 200, "base", "#FBFAF6", "joghurt|naturjoghurt|griechischer joghurt|proteinjoghurt"],
    haferflocken: ["Haferflocken", "base", 370, 13.5, 59, 7, 60, "oats", "#DCC59B", "haferflocken|porridge|proteinporridge|overnight oats|oats"],
    muesli: ["Müsli", "carb", 400, 9, 62, 12, 50, "granola", "#C99A5B", "müsli|granola"],
    milch: ["Milch", "base", 64, 3.4, 4.8, 3.5, 200, "base", "#F9F7F2", "milch|kakao"],
    whey: ["Whey-Protein", "protein", 380, 75, 8, 6, 30, "powder", "#E9DCC7", "whey|proteinshake|shake|protein-pancakes"],
    reis: ["Reis", "carb", 130, 2.7, 28, 0.3, 180, "rice", "#FBF8EF", "reis|risotto|reis-bowl|burrito-bowl"],
    quinoa: ["Quinoa", "carb", 120, 4.4, 21, 1.9, 160, "grain", "#E8D7A8", "quinoa"],
    couscous: ["Couscous", "carb", 115, 4, 23, 0.5, 160, "grain", "#EDD48E", "couscous|bulgur"],
    nudeln: ["Vollkornnudeln", "carb", 150, 6, 28, 1.5, 200, "pasta", "#D9B26A", "nudeln|vollkornnudeln|pasta|vollkornpasta|spaghetti"],
    kartoffeln: ["Kartoffeln", "carb", 77, 2, 17, 0.1, 250, "potato", "#EBC66A", "kartoffeln|kartoffel"],
    suesskartoffel: ["Süßkartoffel", "carb", 86, 1.6, 20, 0.1, 250, "potato", "#E98B3A", "süßkartoffel|süßkartoffeln"],
    brot: ["Vollkornbrot", "carb", 220, 8, 40, 2, 80, "bread", "#9C6B3E", "brot|vollkornbrot|toast|bagel"],
    wrap: ["Wrap", "carb", 300, 8, 50, 7, 60, "wrap", "#EBCF96", "wrap|tortilla"],
    reiswaffel: ["Reiswaffeln", "carb", 385, 8, 80, 3, 20, "cracker", "#F1E5C8", "reiswaffeln|reiswaffel"],
    pancakes: ["Pancakes", "carb", 220, 8, 30, 7, 150, "pancake", "#E2A75B", "pancakes|pfannkuchen"],
    brokkoli: ["Brokkoli", "veg", 34, 2.8, 7, 0.4, 150, "broccoli", "#4E9A3E", "brokkoli"],
    salat: ["Blattsalat", "veg", 15, 1.3, 2, 0.2, 80, "leaf", "#7DC45A", "salat|caesar|blattsalat"],
    spinat: ["Spinat", "veg", 23, 2.9, 3.6, 0.4, 100, "leaf", "#2F7A3A", "spinat"],
    tomate: ["Tomaten", "veg", 18, 0.9, 3.9, 0.2, 120, "tomato", "#E2483D", "tomate|tomaten|shakshuka"],
    gurke: ["Gurke", "veg", 15, 0.6, 3.6, 0.1, 100, "cucumber", "#9ECF6B", "gurke|gemüsesticks"],
    paprika: ["Paprika", "veg", 31, 1, 6, 0.3, 120, "strips", "#E8452F", "paprika|gefüllte paprika|gemüsesticks"],
    zucchini: ["Zucchini", "veg", 17, 1.2, 3, 0.3, 150, "zucchini", "#5E9B45", "zucchini|zucchininudeln"],
    karotte: ["Karotten", "veg", 41, 0.9, 10, 0.2, 100, "sticks", "#F08C2A", "karotte|karotten|möhre|möhren|gemüsesticks"],
    ofengemuese: ["Ofengemüse", "veg", 55, 1.5, 8, 2, 200, "mixveg", "#C9772F", "ofengemüse|gemüsepfanne|gemüse"],
    blumenkohl: ["Blumenkohl", "veg", 25, 1.9, 5, 0.3, 200, "cauli", "#F4EFDE", "blumenkohl|blumenkohlreis"],
    spargel: ["Spargel", "veg", 20, 2.2, 3.9, 0.1, 150, "spear", "#86B45A", "spargel"],
    gruenebohnen: ["Grüne Bohnen", "veg", 31, 1.8, 7, 0.2, 150, "spear", "#4F8F3A", "grüne bohnen"],
    erbsen: ["Erbsen", "veg", 81, 5, 14, 0.4, 80, "pea", "#77B84A", "erbsen"],
    pilze: ["Champignons", "veg", 22, 3, 3, 0.3, 100, "mushroom", "#CBB79B", "pilze|champignons"],
    beeren: ["Beeren", "fruit", 50, 0.7, 12, 0.3, 100, "berry", "#4B4FA8", "beeren|heidelbeeren|himbeeren"],
    banane: ["Banane", "fruit", 89, 1.1, 23, 0.3, 120, "banana", "#F6E7A1", "banane"],
    apfel: ["Apfel", "fruit", 52, 0.3, 14, 0.2, 150, "apple", "#E9E0B3", "apfel"],
    orange: ["Orange", "fruit", 47, 0.9, 12, 0.1, 150, "orange", "#F59A23", "orange"],
    feige: ["Feigen", "fruit", 74, 0.8, 19, 0.3, 80, "fig", "#7A3F64", "feigen|feige"],
    nuesse: ["Nüsse", "fat", 600, 20, 10, 52, 25, "nut", "#A8713F", "nüsse|nuss|mandeln|walnüssen|walnüsse|studentenfutter|handvoll mandeln"],
    avocado: ["Avocado", "fat", 160, 2, 9, 15, 70, "avocado", "#9BC255", "avocado"],
    olivenoel: ["Olivenöl", "fat", 884, 0, 0, 100, 10, "drizzle", "#D7B640", "olivenöl|leinöl|öl"],
    erdnussbutter: ["Erdnussbutter", "fat", 590, 25, 15, 50, 20, "dollop", "#B87A3D", "erdnussbutter|nussmus"],
    hummus: ["Hummus", "fat", 170, 8, 14, 10, 50, "dip", "#E3C98F", "hummus"],
    pesto: ["Pesto", "fat", 450, 5, 6, 45, 20, "drizzle", "#5C8F2F", "pesto"],
    oliven: ["Oliven", "fat", 145, 1, 4, 15, 30, "olive", "#3E4A26", "oliven"],
    honig: ["Honig", "extra", 304, 0.3, 82, 0, 15, "drizzle", "#E9A92B", "honig"],
    tomatensauce: ["Tomatensauce", "extra", 40, 1.5, 7, 1, 120, "sauce", "#C8382B", "tomatensauce|tomatensoße|bolognese|sauce|chili con carne"],
    curry: ["Currysauce", "extra", 100, 2, 8, 7, 120, "sauce", "#E2A23A", "curry"],
    speck: ["Speck", "protein", 400, 13, 1, 38, 30, "bacon", "#B8473F", "speck|bacon"],
  };
  const GROUP = { protein: "Eiweiß", carb: "Beilage", veg: "Gemüse", fruit: "Obst", fat: "Fette & Toppings", extra: "Saucen & Extras", base: "Basis (Schüssel)" };
  const kcalOf = (it) => (D[it.k][2] * it.g) / 100;
  F.FOODS = D;

  /* ---------- Zutaten aus einem Ideen-Text erkennen ---------- */
  const RX = Object.entries(D).map(([k, d]) => [k, d[9].split("|").sort((a, b) => b.length - a.length)]);
  function parse(text) {
    let t = " " + String(text).toLowerCase().replace(/[(),.+\-–]/g, " ") + " ";
    const out = [];
    const words = RX.flatMap(([k, kws]) => kws.map((w) => [k, w])).sort((a, b) => b[1].length - a[1].length);
    for (const [k, w] of words) {
      const re = new RegExp(`(^|[^a-zäöüß])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-zäöüß]|$)`);
      if (re.test(t) && !out.some((x) => x.k === k)) out.push({ k, g: D[k][6] });
    }
    return out.length ? out : [{ k: "ofengemuese", g: 200 }];
  }
  function totals(items) {
    return items.reduce((a, it) => { const d = D[it.k]; if (!d) return a; const f = it.g / 100; a.kcal += d[2] * f; a.p += d[3] * f; a.c += d[4] * f; a.f += d[5] * f; return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
  }
  // Mengen an ein Kalorienziel anpassen (Toppings und Öl bleiben fast gleich)
  function scaleTo(items, kcal) {
    const t = totals(items).kcal; if (!kcal || !t) return items;
    const fac = Math.max(0.5, Math.min(1.8, kcal / t));
    return items.map((it) => { const fixed = ["fat", "extra"].includes(D[it.k][1]) && D[it.k][7] !== "avocado"; const g = it.g * (fixed ? Math.sqrt(fac) : fac); return { ...it, g: Math.max(5, Math.round(g / 5) * 5) }; });
  }
  F.food = { parse, totals, scaleTo };

  /* ---------- Zeichnen ---------- */
  const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const m = (c) => Math.max(0, Math.min(255, Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f))); return `rgb(${m(r)},${m(g)},${m(b)})`; };
  const n2 = (v) => Math.round(v * 10) / 10;

  // eine Form an Position x,y (Größe s, Drehung rot)
  function shape(kind, col, x, y, s, rot, R) {
    const dk = shade(col, -0.28), lt = shade(col, 0.35), T = `transform="translate(${n2(x)} ${n2(y)}) rotate(${n2(rot)}) scale(${n2(s)})"`;
    switch (kind) {
      case "rice": return `<ellipse ${T} rx="${n2(2.6 * s)}" ry="${n2(1.1 * s)}" fill="${col}" stroke="${shade(col, -0.12)}" stroke-width=".4"/>`;
      case "grain": return `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(1.4 * s)}" fill="${R() > 0.5 ? col : shade(col, -0.1)}"/>`;
      case "pasta": return `<g ${T}><rect x="-6" y="-2.4" width="12" height="4.8" rx="2.2" fill="${col}" stroke="${dk}" stroke-width=".6"/><path d="M-4 -1.6l1 3.2M-1 -1.6l1 3.2M2 -1.6l1 3.2" stroke="${dk}" stroke-width=".5" opacity=".6"/></g>`;
      case "potato": return `<g ${T}><path d="M-7 -3q1-5 7-5 6 0 7 5 1 6-7 7-8-1-7-7z" fill="${col}" stroke="${dk}" stroke-width=".7"/><ellipse cx="-2" cy="-3" rx="3" ry="1.3" fill="${lt}" opacity=".7"/></g>`;
      case "bread": return `<g ${T}><path d="M-16 8V-6q0-9 8-9h16q8 0 8 9V8z" fill="${col}"/><path d="M-13 6V-5q0-7 6-7h14q6 0 6 7V6z" fill="${shade(col, 0.45)}"/><circle cx="-4" cy="0" r=".9" fill="${dk}"/><circle cx="4" cy="-3" r=".8" fill="${dk}"/><circle cx="2" cy="3" r=".8" fill="${dk}"/></g>`;
      case "wrap": return `<g ${T}><path d="M-18 6q18-22 36 0z" fill="${col}" stroke="${dk}" stroke-width=".8"/><path d="M-10 4q10-12 20 0" fill="none" stroke="${shade(col, -0.2)}" stroke-width=".8" stroke-dasharray="2 3"/></g>`;
      case "cracker": return `<g ${T}><circle r="11" fill="${col}" stroke="${dk}" stroke-width=".8"/><circle r="8" fill="none" stroke="${dk}" stroke-width=".4" stroke-dasharray="1 2"/></g>`;
      case "pancake": return `<g ${T}><ellipse rx="22" ry="20" fill="${dk}"/><ellipse rx="21" ry="19" cy="-2" fill="${col}"/><ellipse rx="14" ry="11" cy="-4" fill="${lt}" opacity=".5"/></g>`;
      case "meat": return `<g ${T}><rect x="-11" y="-4.5" width="22" height="9" rx="4" fill="${col}" stroke="${shade(col, -0.18)}" stroke-width=".7"/><path d="M-6 -4.5l-2 9M0 -4.5l-2 9M6 -4.5l-2 9" stroke="${shade(col, -0.45)}" stroke-width="1.2" opacity=".55"/></g>`;
      case "steak": return `<g ${T}><path d="M-20 -6q2-10 18-9 20 1 22 10 2 12-20 13-22 1-20-14z" fill="${col}" stroke="${shade(col, 0.5)}" stroke-width="2.5"/><path d="M-12 -8l-6 16M-2 -9l-6 18M8 -8l-6 16" stroke="${shade(col, -0.45)}" stroke-width="2" opacity=".5"/></g>`;
      case "mince": return `<path d="M${n2(x)} ${n2(y)}m-3 0a3 2.6 0 1 0 6 0a3 2.6 0 1 0-6 0" fill="${R() > 0.4 ? col : shade(col, -0.2)}"/>`;
      case "fish": return `<g ${T}><rect x="-17" y="-9" width="34" height="18" rx="8" fill="${col}" stroke="${shade(col, -0.15)}" stroke-width=".8"/><path d="M-10 -8q4 8 0 16M-2 -9q4 9 0 18M6 -9q4 9 0 18M13 -7q3 7 0 14" stroke="${shade(col, 0.55)}" stroke-width="1.3" fill="none" opacity=".8"/></g>`;
      case "flakes": return `<path ${T} d="M-4 -2q3-3 7 0 2 3-2 4-6 1-5-4z" fill="${R() > 0.5 ? col : shade(col, -0.12)}"/>`;
      case "shrimp": return `<g ${T}><path d="M-6 4a7 7 0 1 1 10-1" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round"/><path d="M-6 4a7 7 0 1 1 10-1" fill="none" stroke="${shade(col, 0.4)}" stroke-width="1" stroke-dasharray="1.5 2"/></g>`;
      case "egg": return `<g ${T}><path d="M-12 -2q0-11 12-10 13 1 12 11-1 11-12 10-13 0-12-11z" fill="#FFFFFF" stroke="#E8E2D6" stroke-width=".8"/><circle r="5.2" cx="1" cy="0" fill="#F5B21E"/><circle r="1.6" cx="-.5" cy="-1.5" fill="#FBD86A"/></g>`;
      case "tofu": return `<g ${T}><rect x="-5" y="-5" width="10" height="10" rx="1.6" fill="${col}" stroke="${shade(col, -0.2)}" stroke-width=".7"/><path d="M-5 -2h10" stroke="${shade(col, -0.25)}" stroke-width=".6" opacity=".5"/></g>`;
      case "cube": return `<g ${T}><rect x="-3.8" y="-3.8" width="7.6" height="7.6" rx="1" fill="${col}" stroke="${shade(col, -0.15)}" stroke-width=".6"/></g>`;
      case "shave": return `<path ${T} d="M-5 -1q5-3 10 0-5 3-10 0z" fill="${col}"/>`;
      case "curd": return `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(2.4 * s)}" fill="${col}" stroke="#E7E1D3" stroke-width=".5"/>`;
      case "legume": return `<ellipse ${T} rx="${n2(2 * s)}" ry="${n2(1.6 * s)}" fill="${R() > 0.5 ? col : shade(col, -0.12)}"/>`;
      case "chickpea": return `<g ${T}><circle r="3.4" fill="${col}" stroke="${shade(col, -0.2)}" stroke-width=".5"/><path d="M-1 -3q2 3 0 6" stroke="${shade(col, -0.25)}" stroke-width=".5" fill="none"/></g>`;
      case "bean": return `<g ${T}><ellipse rx="4.4" ry="2.3" fill="${col}"/><ellipse rx="1.6" ry=".6" cx="-1" cy="-.8" fill="${shade(col, 0.4)}"/></g>`;
      case "pea": return `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(2.6 * s)}" fill="${R() > 0.5 ? col : shade(col, 0.12)}" stroke="${shade(col, -0.2)}" stroke-width=".4"/>`;
      case "broccoli": return `<g ${T}><path d="M-1 3l-1 9h4l-1-9z" fill="${shade(col, 0.35)}"/><circle cx="-5" cy="-1" r="5" fill="${col}"/><circle cx="5" cy="-1" r="5" fill="${shade(col, -0.1)}"/><circle cx="0" cy="-6" r="5.5" fill="${shade(col, 0.08)}"/><circle cx="-1" cy="-7" r="1.3" fill="${lt}" opacity=".6"/></g>`;
      case "cauli": return `<g ${T}><circle cx="-4" cy="0" r="4.6" fill="${col}" stroke="${shade(col, -0.12)}" stroke-width=".6"/><circle cx="4" cy="0" r="4.6" fill="${col}" stroke="${shade(col, -0.12)}" stroke-width=".6"/><circle cx="0" cy="-5" r="5" fill="${col}" stroke="${shade(col, -0.12)}" stroke-width=".6"/></g>`;
      case "leaf": return `<g ${T}><path d="M-11 0q6-9 22 0-16 9-22 0z" fill="${R() > 0.5 ? col : shade(col, 0.15)}" stroke="${shade(col, -0.2)}" stroke-width=".5"/><path d="M-10 0h20" stroke="${lt}" stroke-width=".7" opacity=".8"/></g>`;
      case "tomato": return `<g ${T}><circle r="6.4" fill="${col}"/><circle r="4.4" fill="${shade(col, 0.25)}"/><path d="M-2 -1.5l.6.6M1.5 -1.5l.6.6M-1.6 1.6l.6.6M1.6 1.4l.6.6" stroke="#F6E08A" stroke-width="1.1" stroke-linecap="round"/></g>`;
      case "cucumber": return `<g ${T}><circle r="6" fill="#3F7A2E"/><circle r="5" fill="${col}"/><circle r="2.2" fill="${shade(col, 0.4)}"/></g>`;
      case "zucchini": return `<g ${T}><circle r="6" fill="${col}"/><circle r="4.8" fill="#E4E8B4"/><circle r="1.8" fill="#C9D38E"/></g>`;
      case "strips": return `<path ${T} d="M-9 -1.4q9-3 18 0v2.8q-9-3-18 0z" fill="${R() > 0.5 ? col : "#F2C22E"}"/>`;
      case "sticks": return `<rect ${T} x="-9" y="-1.7" width="18" height="3.4" rx="1.6" fill="${col}" stroke="${shade(col, -0.2)}" stroke-width=".5"/>`;
      case "spear": return `<g ${T}><rect x="-14" y="-1.8" width="28" height="3.6" rx="1.8" fill="${col}"/><path d="M10 -2.4q5 2.4 0 4.8" fill="${shade(col, -0.2)}"/></g>`;
      case "mixveg": { const c = ["#C9452F", "#E9A13A", "#5E9B45", "#8A5BA0", "#D6B54A"][Math.floor(R() * 5)]; return `<g ${T}><path d="M-5 -4q6-3 10 1 2 6-4 7-7 0-6-8z" fill="${c}" stroke="${shade(c, -0.25)}" stroke-width=".6"/><path d="M-3 -2q3-1 5 1" stroke="${shade(c, 0.4)}" stroke-width="1" fill="none"/></g>`; }
      case "mushroom": return `<g ${T}><path d="M-6 0q0-7 6-7t6 7z" fill="${col}"/><rect x="-2" y="0" width="4" height="5" fill="${shade(col, 0.3)}"/></g>`;
      case "berry": { const c = ["#3E3F96", "#C53A57", "#5A2D7A", "#2C3E8A"][Math.floor(R() * 4)]; return `<g><circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(3.4 * s)}" fill="${c}"/><circle cx="${n2(x - 1)}" cy="${n2(y - 1)}" r="1" fill="#fff" opacity=".45"/></g>`; }
      case "banana": return `<g ${T}><circle r="6" fill="${col}" stroke="#E3CF7A" stroke-width=".8"/><circle r="1.4" fill="#C9B062"/><circle r=".6" cx="2" cy="1" fill="#C9B062"/><circle r=".6" cx="-2" cy="1" fill="#C9B062"/></g>`;
      case "apple": return `<g ${T}><path d="M-9 4q9-14 18 0z" fill="${col}"/><path d="M-9 4q9-14 18 0" fill="none" stroke="#C3392C" stroke-width="2"/></g>`;
      case "orange": return `<g ${T}><path d="M0 0L-7 -9q7-4 14 0z" fill="${col}" stroke="#F7C46A" stroke-width=".8"/></g>`;
      case "fig": return `<g ${T}><circle r="7" fill="${col}"/><circle r="5" fill="#D4626B"/><circle r="2" fill="#F1C7A8"/></g>`;
      case "nut": return `<g ${T}><path d="M0 -6q5 3 3 8-3 4-6 0-2-5 3-8z" fill="${col}" stroke="${shade(col, -0.3)}" stroke-width=".6"/><path d="M0 -4v7" stroke="${shade(col, -0.3)}" stroke-width=".5" opacity=".6"/></g>`;
      case "avocado": return `<g ${T}><path d="M-12 2q12-14 24 0-12 6-24 0z" fill="#3C6B2A"/><path d="M-10 1.5q10-11 20 0-10 4.5-20 0z" fill="${col}"/><path d="M-8 1q8-7 16 0" fill="none" stroke="#E2E7A2" stroke-width="1.4" opacity=".8"/></g>`;
      case "olive": return `<g><ellipse cx="${n2(x)}" cy="${n2(y)}" rx="3.8" ry="3" fill="${col}"/><ellipse cx="${n2(x - 1)}" cy="${n2(y - 1)}" rx="1.1" ry=".7" fill="#fff" opacity=".35"/></g>`;
      case "bacon": return `<path ${T} d="M-12 -3q6-3 12 0t12 0v6q-6-3-12 0t-12 0z" fill="${col}" stroke="#F1C9B8" stroke-width="1.2"/>`;
      case "granola": return `<path ${T} d="M-3 -2q3-2 6 0 1 3-3 4-4-1-3-4z" fill="${R() > 0.5 ? col : shade(col, -0.18)}"/>`;
      case "oats": return `<ellipse ${T} rx="${n2(2.4 * s)}" ry="${n2(1.5 * s)}" fill="${R() > 0.5 ? col : shade(col, 0.15)}" stroke="${shade(col, -0.15)}" stroke-width=".4"/>`;
      case "dollop": return `<g ${T}><path d="M-8 3q-2-9 8-9 10 0 8 9-8 3-16 0z" fill="${col}" stroke="${shade(col, -0.25)}" stroke-width=".7"/><path d="M-3 -3q3-1 5 1" stroke="${lt}" stroke-width="1.2" fill="none"/></g>`;
      default: return `<circle cx="${n2(x)}" cy="${n2(y)}" r="3" fill="${col}"/>`;
    }
  }
  // Wie viele Stücke pro Gramm und Größe
  const DENS = { rice: [2.2, 40, 260, 1], grain: [3, 40, 320, 1], pasta: [9, 6, 26, 1], potato: [22, 4, 16, 1], bread: [40, 1, 3, 1], wrap: [60, 1, 2, 1], cracker: [10, 1, 4, 1], pancake: [70, 1, 3, 1],
    meat: [16, 4, 10, 1], steak: [180, 1, 2, 1], mince: [1.5, 20, 110, 1], fish: [110, 1, 3, 1], flakes: [5, 8, 30, 1], shrimp: [12, 4, 14, 1], egg: [60, 1, 4, 1], tofu: [10, 5, 18, 1], cube: [6, 4, 14, 1], shave: [3, 3, 10, 1], curd: [3, 12, 60, 1],
    legume: [2, 20, 110, 1], chickpea: [5, 10, 40, 1], bean: [5, 10, 36, 1], pea: [3, 12, 50, 1], broccoli: [16, 4, 10, 1], cauli: [22, 3, 12, 1], leaf: [5, 8, 18, 1], tomato: [18, 3, 12, 1], cucumber: [12, 4, 14, 1], zucchini: [14, 4, 14, 1],
    strips: [10, 4, 16, 1], sticks: [10, 4, 14, 1], spear: [18, 3, 10, 1], mixveg: [9, 8, 22, 1], mushroom: [10, 4, 14, 1], berry: [4, 8, 40, 1], banana: [12, 4, 14, 1], apple: [18, 3, 10, 1], orange: [16, 3, 10, 1], fig: [25, 2, 6, 1],
    nut: [2, 5, 20, 1], avocado: [14, 2, 8, 1], olive: [3, 4, 14, 1], bacon: [10, 2, 6, 1], granola: [1.2, 10, 60, 1], oats: [1, 20, 80, 1], dollop: [20, 1, 2, 1] };

  // Teller (oben) oder Schüssel; Speisen in Sektoren je Gruppe
  function plate(items, { size = 160, seed = "" } = {}) {
    items = items.filter((it) => D[it.k] && it.g > 0);
    const R = rng(hash(seed + items.map((i) => i.k + i.g).join()));
    const main = items.some((it) => (["protein", "carb", "veg"].includes(D[it.k][1]) && !["whey", "muesli"].includes(it.k)));
    const hint = /suppe|bowl|porridge|müsli|shake|eintopf|curry/i.test(seed);
    const bowl = (!main && items.some((it) => D[it.k][1] === "base")) || hint;
    const soup = /suppe|eintopf/i.test(seed), curryB = /curry/i.test(seed);
    const id = "p" + hash(seed + Math.random()).toString(36);
    let defs = `<radialGradient id="${id}w" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#EDEBE6"/></radialGradient>`, body = "";
    const C = 100, WELL = bowl ? 70 : 66;
    const inSector = (a0, a1, rmin, rmax) => { const a = a0 + (a1 - a0) * (0.08 + 0.84 * R()), r = rmin + (rmax - rmin) * Math.sqrt(R()); return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
    // Portion als gefüllte Fläche (Reis, Linsen …), darauf Textur
    const mound = (a0, a1, rmin, rmax, col) => {
      // weiches Häufchen in der Mitte des Sektors (geglättete, leicht unregelmäßige Form)
      const am = (a0 + a1) / 2, rm = (rmin + rmax) / 2, cx = C + rm * Math.cos(am), cy = C + rm * Math.sin(am);
      const rad = Math.min((rmax - rmin) / 2 + 4, (rm * (a1 - a0)) / 2 + 2), N = 10, pts = [];
      for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, r = rad * (0.82 + R() * 0.22); pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      let d = `M${mid(pts[N - 1], pts[0]).map(n2).join(" ")}`;
      for (let i = 0; i < N; i++) { const p = pts[i], q = pts[(i + 1) % N]; d += `Q${n2(p[0])} ${n2(p[1])} ${mid(p, q).map(n2).join(" ")}`; }
      return `<path d="${d}Z" fill="${col}" stroke="${shade(col, -0.16)}" stroke-width="1.2"/><path d="${d}Z" fill="#fff" opacity=".12" transform="translate(-2 -2)"/>`;
    };
    // Textur-Stücke einer Portion bleiben innerhalb des Häufchens
    const inMound = (a0, a1, rmin, rmax) => { const am = (a0 + a1) / 2, rm = (rmin + rmax) / 2, rad = Math.min((rmax - rmin) / 2 + 4, (rm * (a1 - a0)) / 2 + 2) * 0.72, a = R() * Math.PI * 2, r = rad * Math.sqrt(R()); return [C + rm * Math.cos(am) + r * Math.cos(a), C + rm * Math.sin(am) + r * Math.sin(a)]; };
    const MOUND = { rice: 0, grain: 0, mince: 0, legume: 0, flakes: 0, curd: 0, oats: 1, granola: 1 };
    const SC = { steak: 1.15, bread: 1.05, wrap: 1, pancake: 1, fish: 1.25, egg: 1.35, broccoli: 1.5, cauli: 1.5, leaf: 1.6, pasta: 1.5, potato: 1.55, meat: 1.6, tomato: 1.45, cucumber: 1.45, zucchini: 1.45, banana: 1.4, avocado: 1.3, nut: 1.4, shrimp: 1.5, tofu: 1.6, cube: 1.6, mixveg: 1.7, strips: 1.4, sticks: 1.35, spear: 1.2, mushroom: 1.6, apple: 1.5, orange: 1.4, fig: 1.4, bacon: 1.3, dollop: 1.4, cracker: 1.3, chickpea: 1.25, bean: 1.25, berry: 1.25, pea: 1.15, olive: 1.2, grain: 1.2, rice: 1.15, legume: 1.2, curd: 1.15, mince: 1.25 };
    const draw = (it, a0, a1, rmin, rmax, scaleN = 1) => {
      const d = D[it.k], [per, mn, mx] = DENS[d[7]] || [10, 3, 12];
      if (["drizzle", "sauce", "dip", "base", "powder"].includes(d[7])) return "";
      let s = "";
      if (d[7] in MOUND && !(bowl && MOUND[d[7]])) s += mound(a0 + 0.04, a1 - 0.04, Math.max(6, rmin - 4), rmax + 2, shade(d[8], d[7] === "rice" || d[7] === "curd" ? -0.04 : 0.08));
      const n = Math.round(Math.max(mn, Math.min(mx, (it.g / per) * scaleN)) * (d[7] in MOUND ? 0.7 : 1));
      const useMound = d[7] in MOUND && !(bowl && MOUND[d[7]]);
      for (let i = 0; i < n; i++) { const [x, y] = useMound ? inMound(a0, a1, rmin, rmax) : inSector(a0, a1, rmin, rmax); s += shape(d[7], d[8], x, y, SC[d[7]] || 1.4, R() * 360, R); } return s;
    };
    const pools = items.filter((it) => ["sauce", "dip"].includes(D[it.k][7]) || (!bowl && D[it.k][1] === "base" && D[it.k][7] === "base"));
    const drizzles = items.filter((it) => D[it.k][7] === "drizzle");
    if (bowl) {
      const baseIt = items.find((it) => D[it.k][1] === "base") || { k: "joghurt", g: 0 };
      const bc = soup ? "#C98A4B" : curryB ? "#E2A23A" : items.some((it) => D[it.k][1] === "base") ? D[baseIt.k][8] : "#EFE6D2", oatsIn = items.find((it) => D[it.k][7] === "oats");
      defs += `<radialGradient id="${id}b" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="${shade(oatsIn && baseIt.k !== "haferflocken" ? "#EADBB8" : bc, 0.2)}"/><stop offset="1" stop-color="${shade(oatsIn ? "#D9C597" : bc, -0.08)}"/></radialGradient>`;
      body += `<ellipse cx="103" cy="106" rx="92" ry="88" fill="#000" opacity=".18"/><circle cx="100" cy="100" r="90" fill="#E7E1D6"/><circle cx="100" cy="100" r="86" fill="#F3EEE6"/><circle cx="100" cy="100" r="${WELL + 4}" fill="#D9D2C5"/><circle cx="100" cy="100" r="${WELL}" fill="url(#${id}b)"/>`;
      body += `<path d="M64 92q18-12 36 0t36 0" stroke="#fff" stroke-width="3" fill="none" opacity=".35"/>`;
      if (oatsIn) body += draw(oatsIn, 0, Math.PI * 2, 0, WELL - 6, 1);
      const tops = items.filter((it) => !["base"].includes(D[it.k][1]) && D[it.k][7] !== "oats" && !(curryB && it.k === "curry"));
      tops.forEach((it, i) => { const span = (Math.PI * 2) / Math.max(1, tops.length), a0 = -Math.PI / 2 + i * span; body += draw(it, a0, a0 + span * 0.92, 18, WELL - 10, 0.8); });
    } else {
      body += `<ellipse cx="104" cy="107" rx="94" ry="92" fill="#000" opacity=".2"/><circle cx="100" cy="100" r="94" fill="#ECE9E3"/><circle cx="100" cy="100" r="92" fill="url(#${id}w)"/><circle cx="100" cy="100" r="${WELL + 6}" fill="none" stroke="#DDD9D1" stroke-width="1.2"/>`;
      const grp = (g) => items.filter((it) => D[it.k][1] === g || (g === "veg" && D[it.k][1] === "fruit"));
      const parts = [["veg", 0.5], ["protein", 0.25], ["carb", 0.25]].map(([g, w]) => [g, grp(g), w]).filter(([, L]) => L.length);
      const sum = parts.reduce((a, [, , w]) => a + w, 0);
      let a = -Math.PI / 2 + 0.2;
      if (pools.length) pools.forEach((it, i) => { const c = D[it.k][8]; body += `<path d="M${C - 34 + i * 24} ${C + 10}q14-30 46-8 16 26-12 34-40 4-34-26z" fill="${c}" opacity="${D[it.k][7] === "sauce" ? 0.85 : 0.95}" stroke="${shade(c, -0.12)}" stroke-width="1"/>`; if (D[it.k][7] !== "sauce") body += `<path d="M${C - 18 + i * 24} ${C + 18}q10-8 20 0" stroke="${shade(c, -0.2)}" stroke-width="1.5" fill="none"/><circle cx="${C - 6 + i * 24}" cy="${C + 14}" r="3" fill="#D7B640" opacity=".8"/>`; });
      for (const [g, L, w] of parts) {
        const span = (Math.PI * 2 * w) / sum;
        L.forEach((it, i) => { const s0 = a + (span / L.length) * i, s1 = s0 + span / L.length; body += draw(it, s0, s1 - 0.05, 10, WELL - 6, L.length > 1 ? 0.75 : 1); });
        a += span;
      }
      const tops = items.filter((it) => ["fat", "extra"].includes(D[it.k][1]) && !["drizzle", "sauce", "dip"].includes(D[it.k][7]));
      tops.forEach((it) => { body += draw(it, -Math.PI / 2, Math.PI * 1.5, 14, WELL - 10, 0.9); });
    }
    drizzles.forEach((it, i) => { const c = D[it.k][8]; body += `<path d="M${60 + i * 6} ${80 + i * 10}q12-12 24 0t24 0 24 0" stroke="${c}" stroke-width="${it.k === "honig" ? 3 : 2.4}" fill="none" stroke-linecap="round" opacity=".85"/>`; });
    if (items.some((it) => D[it.k][7] === "powder") && !bowl) body += `<rect x="150" y="30" width="26" height="40" rx="6" fill="#E9DCC7" stroke="#C9B89C"/>`;
    return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" class="plate" role="img" aria-label="${esc(items.map((i) => D[i.k][0]).join(", "))}"><defs>${defs}</defs>${body}</svg>`;
  }
  F.plate = plate;

  /* ---------- Detailansicht eines Gerichts (Blatt) ---------- */
  let dlg = null;
  F.showMeal = ({ title, items, kind, onEat, id }) => {
    if (!dlg) { dlg = document.createElement("dialog"); dlg.className = "sheet mealsheet"; document.body.appendChild(dlg); dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); }
    const t = totals(items);
    dlg.innerHTML = `<div class="sheet-head"><h2>${esc(title)}</h2><button class="x" data-x aria-label="Schließen">✕</button></div>
      <div class="ms-plate">${plate(items, { size: 230, seed: title })}</div>
      <div class="ms-mac"><span><b>${fmt(t.kcal)}</b> kcal</span><span><b>${fmt(t.p)}</b> g Eiweiß</span><span><b>${fmt(t.c)}</b> g KH</span><span><b>${fmt(t.f)}</b> g Fett</span></div>
      <ul class="ms-list">${items.map((it) => `<li><span>${esc(D[it.k][0])}</span><span class="mono">${fmt(it.g)} g</span></li>`).join("")}</ul>
      <p class="small muted" style="margin:6px 0 0">${id ? "Dein Gericht" : "Mengen an dein Kalorienziel angepasst"} · Nährwerte sind Richtwerte.</p>
      <div class="btns sheet-btns">${onEat ? `<button class="btn" data-eat>Gegessen</button>` : ""}<button class="btn ghost" data-edit>Im Baukasten anpassen</button></div>`;
    $("[data-x]", dlg).onclick = () => dlg.close();
    $("[data-eat]", dlg) && ($("[data-eat]", dlg).onclick = async () => { dlg.close(); await onEat(t); });
    $("[data-edit]", dlg).onclick = () => { dlg.close(); F.state.draftMeal = { id, name: title, items: items.map((x) => ({ ...x })), kind }; location.hash = "#essen"; };
    dlg.showModal();
  };

  /* ---------- Baukasten #essen ---------- */
  const KL = { frueh: "Frühstück", mittag: "Mittagessen", snack: "Snack", abend: "Abendessen" };
  async function recipes() { return (await F.kv()).recipes || []; }
  F.recipes = recipes;
  F.ROUTES.essen = { tab: "heute", title: () => "Gericht bauen", render: async (root, id) => {
    const list = await recipes(), plan = (await F.kv()).nutrition;
    let m = id ? list.find((r) => r.id === id) : null;
    m = m ? JSON.parse(JSON.stringify(m)) : (F.state.draftMeal || { name: "", items: [], kind: "mittag" }); F.state.draftMeal = null;
    let cat = "protein", q = "";
    const target = (k) => plan?.meals?.find((x) => x.kind === k);
    const draw = () => {
      const t = totals(m.items), tg = target(m.kind);
      $("#bPlate", root).innerHTML = m.items.length ? plate(m.items, { size: 220, seed: m.name || "x" }) : `<div class="b-empty">Wähle unten Zutaten –<br>dein Teller entsteht hier.</div>`;
      const bar = (v, g) => g ? `<i style="width:${Math.min(100, (v / g) * 100)}%"></i>` : "";
      $("#bMac", root).innerHTML = `<div><b>${fmt(t.kcal)}</b><span>kcal${tg ? ` / ${fmt(tg.kcal)}` : ""}</span><em class="b-bar">${bar(t.kcal, tg?.kcal)}</em></div><div><b>${fmt(t.p)} g</b><span>Eiweiß${tg ? ` / ${tg.protein} g` : ""}</span><em class="b-bar">${bar(t.p, tg?.protein)}</em></div><div><b>${fmt(t.c)} g</b><span>Kohlenh.</span></div><div><b>${fmt(t.f)} g</b><span>Fett</span></div>`;
      $("#bItems", root).innerHTML = m.items.map((it, i) => `<div class="b-it"><span>${esc(D[it.k][0])}</span><div class="b-step"><button data-dec="${i}" aria-label="weniger">−</button><b>${fmt(it.g)} g</b><button data-inc="${i}" aria-label="mehr">+</button></div><button class="x" data-rm="${i}" aria-label="Entfernen">✕</button></div>`).join("") || `<p class="small muted" style="margin:0">Noch keine Zutaten.</p>`;
      const step = (k) => (D[k][6] >= 100 ? 25 : D[k][6] >= 40 ? 10 : 5);
      $$("[data-inc]", root).forEach((b) => b.onclick = () => { const it = m.items[+b.dataset.inc]; it.g = Math.min(1000, it.g + step(it.k)); draw(); });
      $$("[data-dec]", root).forEach((b) => b.onclick = () => { const it = m.items[+b.dataset.dec]; it.g = Math.max(5, it.g - step(it.k)); draw(); });
      $$("[data-rm]", root).forEach((b) => b.onclick = () => { m.items.splice(+b.dataset.rm, 1); draw(); drawPick(); });
    };
    const drawPick = () => {
      const L = Object.entries(D).filter(([k, d]) => (q ? d[0].toLowerCase().includes(q) || d[9].includes(q) : d[1] === cat));
      $("#bPick", root).innerHTML = L.map(([k, d]) => `<button class="chip ${m.items.some((x) => x.k === k) ? "on" : ""}" data-food="${k}">${esc(d[0])} <span class="muted">${fmt(d[2])}</span></button>`).join("") || `<p class="small muted">Nichts gefunden.</p>`;
      $$("[data-food]", root).forEach((b) => b.onclick = () => { const k = b.dataset.food, ex = m.items.find((x) => x.k === k); if (ex) m.items = m.items.filter((x) => x !== ex); else m.items.push({ k, g: D[k][6] }); draw(); drawPick(); });
    };
    root.innerHTML = `<section class="card bwrap">
        <div class="b-plate" id="bPlate"></div>
        <div class="b-mac" id="bMac"></div>
        <div class="row" style="gap:10px;margin-top:10px"><label style="flex:2">Name<input id="bName" maxlength="60" placeholder="z. B. Mein Power-Bowl" value="${esc(m.name)}"></label>
          <label style="flex:1">Mahlzeit<select id="bKind">${Object.entries(KL).map(([k, l]) => `<option value="${k}" ${m.kind === k ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
        <div id="bItems" class="b-items"></div>
      </section>
      <section class="card"><h2>Zutaten</h2>
        <input id="bQ" placeholder="Suchen, z. B. Lachs, Reis, Beeren …" style="margin-bottom:10px">
        <div class="seg b-cats">${Object.entries(GROUP).map(([k, l]) => `<button data-cat="${k}" class="${k === cat ? "on" : ""}">${l}</button>`).join("")}</div>
        <div class="chips b-pick" id="bPick"></div>
        <p class="small muted" style="margin:8px 0 0">Zahl = kcal pro 100 g. Nährwerte sind Richtwerte.</p></section>
      <section class="btns" style="padding:0 4px"><button class="btn" id="bEat">Jetzt essen</button><button class="btn ghost" id="bSave">${id ? "Änderungen speichern" : "Als Gericht speichern"}</button>${id ? `<button class="btn ghost" id="bDel">Löschen</button>` : ""}</section>`;
    $("#bName", root).oninput = (e) => { m.name = e.target.value; };
    $("#bKind", root).onchange = (e) => { m.kind = e.target.value; draw(); };
    $("#bQ", root).oninput = (e) => { q = e.target.value.trim().toLowerCase(); drawPick(); };
    $$("[data-cat]", root).forEach((b) => b.onclick = () => { cat = b.dataset.cat; q = ""; $("#bQ", root).value = ""; $$("[data-cat]", root).forEach((x) => x.classList.toggle("on", x === b)); drawPick(); });
    const valid = () => { if (!m.items.length) { toast("Bitte mindestens eine Zutat wählen.", "err"); return false; } return true; };
    $("#bSave", root).onclick = async () => {
      if (!valid()) return; if (!m.name.trim()) { toast("Bitte einen Namen vergeben.", "err"); $("#bName", root).focus(); return; }
      const L = await recipes(); const rec = { id: m.id || Math.random().toString(36).slice(2, 10), name: m.name.trim(), kind: m.kind, items: m.items.map(({ k, g }) => ({ k, g })) };
      const next = [...L.filter((r) => r.id !== rec.id), rec].slice(-60); await F.kvSet("recipes", next); m.id = rec.id;
      toast(`„${rec.name}“ gespeichert ✓`, "ok"); location.hash = "#ernaehrung";
    };
    $("#bEat", root).onclick = async () => { if (!valid()) return; await F.logRecipe(m); location.hash = "#ernaehrung"; };
    $("#bDel", root) && ($("#bDel", root).onclick = async () => { if (!confirm("Gericht löschen?")) return; await F.kvSet("recipes", (await recipes()).filter((r) => r.id !== id)); location.hash = "#ernaehrung"; });
    draw(); drawPick();
  } };
  F.logRecipe = async (m) => {
    const t = totals(m.items);
    try { await F.addEntries([{ type: "meal", ts: isoLocal(), v1: 1, note: m.name || null, source: "recipe", meta: { kind: m.kind || "snack", kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f), items: m.items.map(({ k, g }) => ({ k, g })) } }]); }
    catch (e) { return toast(e.message, "err"); }
    toast(`${m.name || "Gericht"} eingetragen · ${fmt(t.kcal)} kcal`, "ok");
  };
})();

/* Zeichnungen (SVG), Diagramme und PDF für Immerjung */
(() => {
  const P = {
    ear: "M7 9a5 5 0 0 1 10 0c0 4-4 4.500-4 8a3 3 0 0 1-5.500 1.500M9.500 9.500a2.500 2.500 0 0 1 5 0c0 1.500-1.500 2-2 3", egg: "M12 3c3.500 0 6 5.500 6 10a6 6 0 0 1-12 0c0-4.500 2.500-10 6-10z", brain: "M9 18h6M10 21h4M8.500 15.500a6.500 6.500 0 1 1 7 0V18h-7z", cup: "M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 9.500h1.500a2.500 2.500 0 0 1 0 5H17M9 2.500v2.500M13 2.500v2.500", free: "M5 19C4 10 10 4 20 4c0 10-6 16-15 15zM5 19l8-8",
    trophy: "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.500v2A3.500 3.500 0 0 0 8 11.500M16 6h3.500v2A3.500 3.500 0 0 1 16 11.500M12 14v4M8 20.500h8M9.500 18h5", sound: "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11", mute: "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5",
    salz: "M8 9h8l1.500 12h-11zM8 9a4 4 0 0 1 8 0M10.500 6.500v.1M13.500 6.500v.1M10 14h4", lupe: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20.500 20.500M10.500 8v5M8 10.500h5",
    pill: "M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7zM8.5 8.500l7 7", bp: "M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11zM6.500 12H10l1.500-3 2 5 1.500-2h2.500",
    walk: "M13 5.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM12 8l-2 6 4 3v5M10 14l-3 7M12 8l4 3h3M12 8L8 10v3", move: "M3 9v6M6 6v12M6 12h12M18 6v12M21 9v6",
    call: "M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z", home: "M3 11l9-8 9 8v10h-6v-6H9v6H3z",
    heart: "M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11z", shield: "M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM12 8.500v7M8.500 12h7",
    back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", tick: "M5 12.500l4.500 4.500L19 7.500", gear: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5", plus: "M12 5v14M5 12h14",
    mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21", cam: "M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z",
    pen: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", smile: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.500 14.500a4.500 4.500 0 0 0 7 0M9 9.500v.5M15 9.500v.5", bike: "M6 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM18 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM6 17l4-8h6l2 8M10 9l4 8M8 9h3M15 6h2l-1 3",
    scale: "M4 4h16v16H4zM8 9a5.500 5.500 0 0 1 8 0l-2 2.500h-4z", moon: "M20 14a8.500 8.500 0 1 1-10-10 7 7 0 0 0 10 10z", glass: "M6 4h12l-1.500 16h-9zM7 11h10", pain: "M13 3L5 14h6l-1 7 8-11h-6z", dizzy: "M12 4a8 8 0 1 1-8 8M12 8a4 4 0 1 0 4 4M4 5v4h4",
    sync: "M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5", uhr: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.500 2",
    drop: "M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z", card: "M4 5h16v14H4zM12 9v6M9 12h6", eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", phone: "M7 3h10v18H7zM11 18h2", clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2", bell: "M6 17V11a6 6 0 0 1 12 0v6l1.500 2h-15zM10 21h4", file: "M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6", users: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20a6.500 6.500 0 0 1 13 0M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500a6.500 6.500 0 0 1 3.500 5.500",
  };
  const ic = (n, s = 32, w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"></path></svg>`;

  /* Mauer mit den Steinen von heute */
  const brickCard = (n, max) => {
    const pos = [[2, 68], [47, 68], [92, 68], [24, 37], [69, 37], [47, 6]].slice(0, Math.max(max, n));
    return `<svg viewBox="0 0 136 104" aria-hidden="true"><rect x="0" y="98" width="136" height="6" rx="3" fill="#123A28"></rect>${pos.map(([x, y], i) => `<rect x="${x}" y="${y}" width="42" height="28" rx="4" fill="${i < n ? "#F2B33D" : "none"}" stroke="${i < n ? "#F2B33D" : "#8FB9A0"}" stroke-width="2" ${i < n ? "" : 'stroke-dasharray="5 4"'}></rect>`).join("")}</svg>`;
  };

  /* Haus: 100 Steine, Garten: 100 Blumen. Danach beginnt das nächste. */
  const wall = [];
  for (let r = 0; r < 8; r++) for (let i = -1; i < 8; i++) { let x = 60 + i * 30 + (r % 2 ? 15 : 0), e = x + 28; x = Math.max(60, x); e = Math.min(290, e); if (e - x >= 6) wall.push([x, 249 - r * 15, e - x, (r * 3 + i + 9) % 4 === 0 ? "#C9653F" : "#D97B52"]); }
  const W = wall.length;
  const HM = [[W, "sind die Mauern hoch"], [W + 4, "kommt die Tür rein"], [W + 9, "kommen die Fenster rein"], [W + 16, "ist das Dach drauf"], [W + 20, "steht der Schornstein"], [W + 24, "steht der Zaun"], [100, "wächst der Baum und das Haus ist fertig"]];
  const GM = [[10, "steht der Apfelbaum"], [25, "kommt die Bank"], [40, "ist der Teich da"], [55, "trägt der Baum Äpfel"], [70, "blüht der Rosenbogen"], [85, "steht das Vogelhaus"], [100, "steht das Gartenhaus und der Garten ist fertig"]];
  const next = (n, g) => { const m = (g ? GM : HM).find((x) => n < x[0]); return m ? [m[0] - n, m[1]] : null; };
  const sky = `<rect width="350" height="330" rx="24" fill="#CFE4EE"></rect><circle cx="300" cy="50" r="24" fill="#F2B33D"></circle>`;
  function haus(n) {
    const ok = (i) => n >= HM[i][0], dash = 'fill="none" stroke="#5E7F8D" stroke-width="3" stroke-dasharray="7 6"';
    return `<svg class="svgw" viewBox="0 0 350 330" role="img" aria-label="Haus im Bau, ${n} von 100 Steinen">${sky}
      <path d="M0 270h350v36a24 24 0 0 1-24 24H24a24 24 0 0 1-24-24z" fill="#8DBB8F"></path>
      ${ok(4) ? '<rect x="225" y="62" width="26" height="50" fill="#A44A28"></rect><rect x="220" y="56" width="36" height="9" rx="2" fill="#7E3719"></rect>' : ""}
      ${ok(3) ? '<path d="M34 144L175 50l141 94z" fill="#8C3B22"></path><path d="M62 126h226M90 107h170M118 88h114M146 69h58" stroke="#A9583D" stroke-width="3"></path>' : `<path d="M40 142L175 52l135 90" ${dash}></path>`}
      ${n < W ? `<path d="M60 142V264M290 142V264" ${dash}></path>` : ""}
      <rect x="52" y="264" width="246" height="12" rx="3" fill="#6E7C74"></rect>
      ${wall.slice(0, Math.min(n, W)).map((b) => `<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="13" rx="2" fill="${b[3]}"></rect>`).join("")}
      ${ok(1) ? '<rect x="152" y="198" width="46" height="66" rx="3" fill="#1F5B3F"></rect><circle cx="188" cy="233" r="3.500" fill="#F2B33D"></circle>' : n > 14 ? '<rect x="152" y="198" width="46" height="66" fill="#CFE4EE"></rect>' + `<rect x="152" y="198" width="46" height="66" ${dash}></rect>` : ""}
      ${[88, 220].map((x) => ok(2) ? `<rect x="${x}" y="174" width="44" height="42" rx="2" fill="#FBE3B0" stroke="#fff" stroke-width="5"></rect><path d="M${x + 22} 174v42M${x} 195h44" stroke="#fff" stroke-width="4"></path>` : n > 40 ? `<rect x="${x}" y="174" width="44" height="42" fill="#CFE4EE"></rect><rect x="${x}" y="174" width="44" height="42" ${dash}></rect>` : "").join("")}
      ${ok(5) ? `<g stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M8 292h118M224 292h118M8 306h118M224 306h118"></path>${[14, 36, 58, 80, 102, 124, 228, 250, 272, 294, 316, 338].map((x) => `<path d="M${x} 284v32"></path>`).join("")}</g>` : ""}
      ${ok(6) ? '<path d="M326 276v-46" stroke="#7A5A2E" stroke-width="9" stroke-linecap="round"></path><circle cx="326" cy="212" r="25" fill="#256647"></circle><circle cx="312" cy="226" r="16" fill="#2F7551"></circle><path d="M238 48q-10-12 2-20t0-18" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"></path>' : ""}</svg>`;
  }
  const spots = []; for (let i = 0; i < 100; i++) spots.push([16 + ((i * 67) % 320), 262 + ((i * 23) % 58), ["#F2B33D", "#fff", "#C9653F", "#A8D3E6"][i % 4]]);
  function garten(n) {
    const ok = (i) => n >= GM[i][0];
    return `<svg class="svgw" viewBox="0 0 350 330" role="img" aria-label="Garten, ${n} von 100 Blumen">${sky}
      <path d="M0 236q90-26 180-8t170-8v86a24 24 0 0 1-24 24H24a24 24 0 0 1-24-24z" fill="#8DBB8F"></path>
      ${ok(6) ? '<rect x="226" y="164" width="84" height="64" fill="#D9A25F"></rect><path d="M214 168l54-40 54 40z" fill="#8C3B22"></path><rect x="256" y="186" width="26" height="42" fill="#1F5B3F"></rect>' : ""}
      ${ok(0) ? '<path d="M82 250V150M82 190l-24-24M82 176l24-22" stroke="#7A5A2E" stroke-width="12" stroke-linecap="round"></path><circle cx="54" cy="138" r="34" fill="#1F5B3F"></circle><circle cx="112" cy="134" r="36" fill="#2F7551"></circle><circle cx="82" cy="102" r="38" fill="#256647"></circle>' : ""}
      ${ok(3) ? '<g fill="#D9482B"><circle cx="58" cy="142" r="8"></circle><circle cx="90" cy="104" r="8"></circle><circle cx="122" cy="146" r="8"></circle><circle cx="72" cy="122" r="7"></circle></g>' : ""}
      ${ok(1) ? '<path d="M126 236h66M126 222h66M126 208h66M134 236v18M184 236v18" stroke="#A4703A" stroke-width="7" stroke-linecap="round"></path>' : ""}
      ${ok(4) ? '<path d="M196 250v-54a16 16 0 0 1 32 0v54" fill="none" stroke="#1F5B3F" stroke-width="7"></path><g fill="#D9576F"><circle cx="196" cy="230" r="6"></circle><circle cx="197" cy="206" r="7"></circle><circle cx="212" cy="181" r="7"></circle><circle cx="228" cy="200" r="6"></circle><circle cx="228" cy="226" r="7"></circle></g>' : ""}
      ${ok(5) ? '<path d="M170 236v-96" stroke="#7A5A2E" stroke-width="5"></path><rect x="154" y="112" width="32" height="30" fill="#F2B33D"></rect><path d="M148 114l22-18 22 18z" fill="#A44A28"></path><circle cx="170" cy="126" r="5" fill="#17251D"></circle>' : ""}
      ${spots.slice(0, n).map(([x, y, f]) => `<path d="M${x} ${y + 12}V${y}" stroke="#1F5B3F" stroke-width="3"></path><circle cx="${x}" cy="${y - 3}" r="6.500" fill="${f}"></circle>`).join("")}
      ${ok(2) ? '<ellipse cx="276" cy="284" rx="50" ry="20" fill="#5FA3C4"></ellipse><path d="M250 282q10-6 20 0t20 0" fill="none" stroke="#fff" stroke-width="3"></path>' : ""}</svg>`;
  }

  /* Übungen: zwei Haltungen nebeneinander */
  const EX = { // Kurzname, Name, Anleitung
    stuhl: ["Aufstehen", "Vom Stuhl aufstehen", "Steh langsam auf und setz dich wieder hin. Der Stuhl steht an der Wand. Festhalten ist erlaubt."],
    zehen: ["Waden", "Auf die Zehen stellen", "Halt dich an der Küchenzeile fest. Fersen hoch, kurz halten, langsam wieder runter."],
    bein: ["Balance", "Auf einem Bein stehen", "Eine Hand bleibt an der Küchenzeile. Nach der Hälfte der Zeit wechselst du das Bein."],
    knie: ["Kniebeuge", "Kleine Kniebeuge", "Halt dich an der Küchenzeile fest. Geh nur so tief, wie es angenehm ist, und wieder hoch."],
    wand: ["Wand", "Liegestütze an der Wand", "Hände auf Brusthöhe an die Wand. Arme beugen, Nase zur Wand, langsam zurück. Füße bleiben stehen."],
    marsch: ["Marsch", "Marschieren im Sitzen", "Setz dich gerade hin. Heb abwechselnd die Knie, wie beim Gehen. Die Arme schwingen mit."],
    fersen: ["Fersen", "Fußspitzen heben", "Halt dich an der Küchenzeile fest. Zehen hoch, das Gewicht auf den Fersen, langsam wieder runter."],
    tandem: ["Tandem", "Ein Fuß vor dem anderen", "Stell die Ferse direkt vor die Zehen, wie auf einem Seil. Eine Hand bleibt an der Küchenzeile. Nach der Hälfte der Zeit wechselst du."],
    seit: ["Seite", "Bein zur Seite heben", "Halt dich an der Küchenzeile fest. Heb ein Bein gestreckt zur Seite, der Oberkörper bleibt gerade. Nach der Hälfte der Zeit wechselst du."],
    hinten: ["Hinten", "Bein nach hinten heben", "Halt dich an der Küchenzeile fest. Führ ein Bein gestreckt nach hinten, ohne ins Hohlkreuz zu gehen. Nach der Hälfte der Zeit wechselst du."],
    stufe: ["Stufe", "Auf die Stufe steigen", "Unterste Treppenstufe, eine Hand am Geländer. Steig langsam rauf und wieder runter. Nach der Hälfte der Zeit beginnt das andere Bein."],
    rudern: ["Rudern", "Rudern im Sitzen", "Setz dich gerade hin, Arme nach vorn. Zieh die Ellenbogen nach hinten und die Schulterblätter zusammen, dann wieder vor."],
    arme: ["Arme hoch", "Arme heben", "Setz oder stell dich gerade hin. Heb beide Arme nach oben, so weit es ohne Schmerz geht, und senk sie langsam."],
    haende: ["Hände", "Hände kräftigen", "Drück ein zusammengerolltes Handtuch oder einen weichen Ball fest zusammen, kurz halten, loslassen."],
    strecken: ["Strecken", "Bein strecken im Sitzen", "Setz dich gerade hin. Streck ein Bein nach vorn, Zehen zu dir, kurz halten. Nach der Hälfte der Zeit wechselst du."],
    drehen: ["Drehen", "Oberkörper drehen", "Setz dich gerade hin, Arme vor der Brust. Dreh dich langsam nach rechts und nach links. Die Füße bleiben stehen."],
  };
  /* Bewegte Figur: Gelenkpunkte in zwei Haltungen, dazwischen wird weich gewechselt. 1 = vorderes, 2 = hinteres Bein bzw. Arm */
  const ST = { h: [120, 44], s: [120, 76], p: [120, 124], k1: [123, 155], a1: [122, 184], t1: [138, 186], k2: [117, 155], a2: [114, 184], t2: [130, 186], e1: [140, 100], w1: [174, 97], e2: [137, 98], w2: [170, 96] };
  const SI = { h: [110, 56], s: [110, 88], p: [110, 136], k1: [154, 136], a1: [154, 184], t1: [170, 186], k2: [149, 137], a2: [146, 184], t2: [162, 186], e1: [119, 114], w1: [142, 128], e2: [116, 112], w2: [138, 126] };
  const up = (o, dx, dy, keep = ["a1", "a2", "t1", "t2", "w1", "w2"]) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, keep.includes(k) ? v : [v[0] + dx, v[1] + dy]]));
  const REACH = { e1: [146, 78], w1: [174, 97], e2: [143, 80], w2: [170, 96] };
  const POSE = { // [Kulisse, Haltung A, Haltung B, Seiten wechseln]
    stuhl: ["chair", { ...SI, h: [130, 62], s: [122, 92], e1: [140, 112], w1: [160, 104], e2: [136, 112], w2: [156, 104] }, { h: [148, 44], s: [148, 76], p: [147, 124], k1: [153, 154], a1: [154, 184], t1: [170, 186], k2: [148, 155], a2: [146, 184], t2: [162, 186], e1: [160, 100], w1: [178, 92], e2: [157, 100], w2: [174, 92] }],
    zehen: ["table", ST, { ...up(ST, 2, -13), a1: [126, 171], a2: [118, 171], t1: ST.t1, t2: ST.t2 }],
    fersen: ["table", ST, { ...up(ST, -2, 0), t1: [136, 172], t2: [128, 172] }],
    knie: ["table", ST, { ...ST, h: [124, 62], s: [115, 93], p: [101, 139], k1: [136, 154], k2: [130, 155], e1: [144, 102], e2: [141, 100] }],
    hinten: ["table", ST, { ...ST, h: [126, 46], s: [124, 77], k2: [96, 148], a2: [70, 164], t2: [68, 180] }, 1],
    stufe: ["stairs", { ...ST, h: [112, 44], s: [112, 76], p: [112, 124], k1: [115, 155], a1: [114, 184], t1: [130, 186], k2: [109, 155], a2: [106, 184], t2: [122, 186], e1: [136, 98], w1: [164, 86], e2: [120, 102], w2: [124, 126] }, { h: [172, 22], s: [171, 54], p: [170, 102], k1: [174, 133], a1: [172, 162], t1: [188, 164], k2: [167, 133], a2: [164, 162], t2: [180, 164], e1: [190, 78], w1: [212, 66], e2: [176, 80], w2: [180, 104] }, 1],
    bein: ["table", ST, { ...ST, k2: [154, 130], a2: [144, 158], t2: [160, 162] }, 1],
    tandem: ["table", ST, { ...ST, k1: [132, 155], a1: [138, 184], t1: [154, 186], k2: [114, 155], a2: [112, 184], t2: [128, 186] }, 1],
    seit: ["table", { ...ST, t1: [130, 187], a2: [112, 184], t2: [106, 187] }, { ...ST, h: [123, 44], s: [122, 76], t1: [130, 187], k2: [94, 146], a2: [68, 164], t2: [58, 168] }, 1],
    wand: ["wall", { h: [146, 48], s: [140, 80], p: [126, 128], k1: [119, 157], a1: [110, 184], t1: [126, 186], k2: [115, 157], a2: [102, 184], t2: [118, 186], e1: [176, 84], w1: [210, 82], e2: [174, 82], w2: [210, 78] }, { h: [182, 58], s: [168, 87], p: [139, 131], k1: [126, 158], a1: [110, 184], t1: [126, 186], k2: [120, 158], a2: [102, 184], t2: [118, 186], e1: [184, 112], w1: [210, 82], e2: [188, 106], w2: [210, 78] }],
    rudern: ["chair", { ...SI, e1: [142, 94], w1: [174, 96], e2: [140, 92], w2: [170, 93] }, { ...SI, s: [108, 87], e1: [84, 112], w1: [116, 112], e2: [88, 108], w2: [120, 108] }],
    arme: ["chair", { ...SI, e1: [118, 114], w1: [124, 138], e2: [108, 114], w2: [112, 138] }, { ...SI, e1: [134, 62], w1: [136, 30], e2: [90, 60], w2: [90, 28] }],
    haende: ["chair", { ...SI, e1: [122, 114], w1: [150, 108], e2: [120, 110], w2: [150, 94] }, { ...SI, e1: [122, 114], w1: [150, 104], e2: [120, 110], w2: [150, 98] }],
    marsch: ["chair", { ...SI, e1: [124, 112], w1: [148, 106], e2: [100, 114], w2: [104, 136] }, { ...SI, k1: [150, 108], a1: [152, 156], t1: [168, 160], e1: [98, 114], w1: [104, 138], e2: [126, 110], w2: [150, 100] }, 1],
    strecken: ["chair", SI, { ...SI, k1: [156, 133], a1: [203, 130], t1: [208, 113] }, 1],
    drehen: ["chair", { ...SI, h: [114, 56], e1: [132, 110], w1: [150, 94], e2: [130, 106], w2: [146, 90] }, { ...SI, h: [106, 56], e1: [88, 110], w1: [72, 94], e2: [92, 106], w2: [76, 90] }],
  };
  const wood = "#C98F3C", SC = {
    chair: `<path d="M86 78V186M86 144H142V186" fill="none" stroke="${wood}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"></path>`,
    table: `<rect x="166" y="104" width="86" height="82" rx="4" fill="#EBD3A6"></rect><path d="M209 112V186" stroke="#D2B27A" stroke-width="3"></path><circle cx="201" cy="142" r="3" fill="#8A6426"></circle><circle cx="217" cy="142" r="3" fill="#8A6426"></circle><rect x="160" y="97" width="98" height="9" rx="4" fill="${wood}"></rect>`,
    wall: '<rect x="214" y="0" width="86" height="186" fill="#E8C9A8"></rect><path d="M214 0V186" stroke="#C08A58" stroke-width="5"></path>',
    stairs: `<path d="M150 186V166H222V146H300V186Z" fill="#EBD3A6"></path><path d="M146 166H222M218 146H300" stroke="${wood}" stroke-width="7" stroke-linecap="round"></path><path d="M158 166V88M218 146V66" stroke="${wood}" stroke-width="6"></path><path d="M152 90L232 60" stroke="#8A6426" stroke-width="8" stroke-linecap="round"></path>`,
  };
  const JN = ["h", "s", "p", "k1", "a1", "t1", "k2", "a2", "t2", "e1", "w1", "e2", "w2"], swap = (o) => ({ ...o, k1: o.k2, a1: o.a2, t1: o.t2, k2: o.k1, a2: o.a1, t2: o.t1 });
  const body = (o, mama) => {
    const c = mama ? ["#C9653F", "#A44A28"] : ["#1F5B3F", "#17462F"], hose = mama ? ["#5B4B7A", "#463A60"] : ["#2F5674", "#23435B"], sk = "#EBB893", P = (...k) => k.map((x) => o[x].map((v) => v.toFixed(1)).join(" ")).join("L"), [hx, hy] = o.h, l = (d, s, w) => `<path d="M${d}" stroke="${s}" stroke-width="${w}"></path>`;
    const leg = (n, i) => l(P("p", "k" + n, "a" + n), hose[i], 15) + l(P("a" + n, "t" + n), "#2B2B2B", 10), arm = (n, i) => l(P("e" + n, "w" + n), sk, 9) + l(P("s", "e" + n), c[i], 12) + `<circle cx="${o["w" + n][0].toFixed(1)}" cy="${o["w" + n][1].toFixed(1)}" r="6" fill="${sk}" stroke="none"></circle>`;
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${arm(2, 1)}${leg(2, 1)}${leg(1, 0)}${l(P("s", "p"), c[0], 27)}${l(`${((o.s[0] * 3 + hx) / 4).toFixed(1)} ${(o.s[1] - 10).toFixed(1)}L${hx.toFixed(1)} ${(hy + 8).toFixed(1)}`, sk, 10)}<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="17" fill="${sk}"></circle><g transform="translate(${hx.toFixed(1)} ${hy.toFixed(1)})">${mama ? '<path d="M-17 15C-24 -4 -16 -21 2 -20C14 -20 19 -11 16 -6C6 -5 -2 -9 -5 -10C-5 0 -8 8 -9 16Z" fill="#8A5A3A"></path>' : '<path d="M-17 4C-20 -12 -8 -21 4 -19C12 -18 17 -12 16 -7C6 -8 -2 -10 -8 -8C-9 -2 -12 2 -13 7Z" fill="#C9CEC9"></path>'}<circle cx="9" cy="-1" r="2" fill="#17251D"></circle><path d="M6 8Q10 11 13 7" stroke="#17251D" stroke-width="2"></path></g>${arm(1, 0)}</g>`;
  };
  const figAt = (k, t, odd, mama) => { const [, a, b, alt] = POSE[k], o = {}; for (const j of JN) o[j] = [a[j][0] + (b[j][0] - a[j][0]) * t, a[j][1] + (b[j][1] - a[j][1]) * t]; const ball = k === "haende" ? `<ellipse cx="156" cy="101" rx="${(11 + t * 3).toFixed(1)}" ry="${(9 - t * 4).toFixed(1)}" fill="#D9482B"></ellipse>` : ""; return ball + body(alt && odd ? swap(o) : o, mama); };
  const exSvg = (k, still) => { const m = window.IJ?.me?.()?.role === "mama"; return `<svg class="svgw${still ? "" : " fig"}" data-k="${k}" data-m="${m ? 1 : ""}" viewBox="${still ? "40 4 220 190" : "0 0 300 200"}" role="img" aria-label="Zeichnung: ${EX[k][1]}"><rect width="300" height="200" rx="18" fill="#DDEBF0"></rect><rect x="22" y="22" width="52" height="58" rx="5" fill="#BFDCE8" stroke="#fff" stroke-width="5"></rect><circle cx="56" cy="44" r="9" fill="#F2B33D"></circle><path d="M48 22V80M22 51H74" stroke="#fff" stroke-width="4"></path><path d="M0 186H300V182A18 18 0 0 1 282 200H18A18 18 0 0 1 0 182Z" fill="#B9CDBB"></path>${SC[POSE[k][0]]}<path d="M26 186V168H46V186Z" fill="#C9653F"></path><path d="M36 168V146M36 160Q24 156 24 142Q36 146 36 158M36 154Q48 150 49 136Q37 140 36 152" fill="#2F7551" stroke="#2F7551" stroke-width="3"></path><g class="fg">${figAt(k, still ? 1 : 0, 0, m)}</g></svg>`; };
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let lastF = 0; const loop = (now) => { requestAnimationFrame(loop); if (now - lastF < 32 || document.hidden) return; lastF = now; for (const s of document.querySelectorAll("svg.fig")) { const r = s.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !r.width) continue; const c = now / 3400, f = c % 1, e = f < 0.1 ? 0 : f < 0.45 ? (f - 0.1) / 0.35 : f < 0.62 ? 1 : f < 0.97 ? 1 - (f - 0.62) / 0.35 : 0, t = calm?.matches ? 1 : (1 - Math.cos(e * Math.PI)) / 2; s.lastElementChild.innerHTML = figAt(s.dataset.k, t, Math.floor(c) % 2, !!s.dataset.m); } }; requestAnimationFrame(loop);
  const medal = (n, s = 44) => { const c = [["#DCE6DE", "#8FA596"], ["#D9935A", "#8C4E1E"], ["#D3DADF", "#5F6E78"], ["#F2B33D", "#8A5A00"]][n]; return `<svg width="${s}" height="${s}" viewBox="0 0 44 44" aria-hidden="true"><path d="M12 2H20L24 16H16ZM32 2H24L20 16H28Z" fill="${n ? "#1F5B3F" : "#C5D2C8"}"></path><circle cx="22" cy="28" r="14" fill="${c[0]}" stroke="${c[1]}" stroke-width="3"></circle>${n ? `<path d="M22 19.500l2.600 5.400 5.900.8-4.300 4.100 1.100 5.900-5.300-2.900-5.300 2.900 1.100-5.900-4.300-4.100 5.900-.8z" fill="${c[1]}"></path>` : ""}</svg>`; };

  const face = (n) => { const m = { 5: "M14 27q8 11 16 0z", 4: "M14 27q8 8 16 0", 3: "M14 30h16", 2: "M14 32q8-7 16 0", 1: "M14 34q8-10 16 0" }[n], f = { 5: "#CFE6D6", 4: "#CFE6D6", 3: "#FBE3B0", 2: "#F9DB9C", 1: "#F3C3B2" }[n]; return `<svg width="48" height="48" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="${f}" stroke="#17251D" stroke-width="2"></circle><circle cx="15" cy="18" r="2.500" fill="#17251D"></circle><circle cx="29" cy="18" r="2.500" fill="#17251D"></circle><path d="${m}" fill="${n === 5 ? "#17251D" : "none"}" stroke="#17251D" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"></path></svg>`; };

  /* ---------- Diagramme: immer mit beschrifteten Achsen, Hilfslinien und Zahlen an den Werten ---------- */
  const zahl = (v, d = 0) => (+v).toLocaleString("de-DE", { maximumFractionDigits: d }), MUT = 'fill="#46574C"', INK = 'fill="#17251D"';
  /** Runde Teilstriche zwischen a und b, etwa n Stück */
  function striche(a, b, n = 4) { const r = (b - a || 1) / n, p = 10 ** Math.floor(Math.log10(r)), st = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= r - 1e-9), o = []; for (let v = Math.floor(a / st + 1e-6) * st; v <= Math.ceil(b / st - 1e-6) * st + st / 1e3; v += st) o.push(+v.toFixed(6)); return { o, d: st % 1 ? (String(+st.toFixed(6)).split(".")[1] || "").length : 0 }; }
  const legende = (l) => `<p class="leg">${l.map(([a, t]) => `<span>${a}${t}</span>`).join("")}</p>`, sq = (c, x = "") => `<i style="background:${c};${x}"></i>`;
  const achse = (T, Y, x1, d) => T.map((v) => `<path d="M52 ${Y(v).toFixed(1)}H${x1}" stroke="#D5DED7" stroke-width="1.5"></path><text x="47" y="${(Y(v) + 5).toFixed(1)}" text-anchor="end" font-size="14" ${MUT}>${zahl(v, d)}</text>`).join("");
  const rahmen = (H, x, y, aria, inh) => `<svg class="svgw" viewBox="0 0 330 ${H}" role="img" aria-label="${aria}"><text x="2" y="14" font-size="14" font-weight="700" ${MUT}>${y}</text>${inh}<text x="189" y="${H - 4}" text-anchor="middle" font-size="14" font-weight="700" ${MUT}>${x}</text></svg>`;

  /* Balken je Tag. series: [{ c, v:[…], n: Name }], o: { y: Beschriftung, x, ziel } */
  function bars(days, series, label, min = 1000, o = {}) {
    const { o: T, d } = striche(0, Math.max(min, o.ziel || 0, ...series.flatMap((s) => s.v))), top = T[T.length - 1], Y = (v) => 170 - (v / top) * 130, n = days.length, w = 270 / n, bw = Math.min(26, (w - 6) / series.length), ein = series.length === 1, eng = ein && Math.max(...series[0].v) >= 1e4 ? 12 : 13.5;
    return rahmen(212, o.x || "Tag", o.y || label, `${label}: ${series.map((s) => (s.n ? s.n + " " : "") + days.map((x, i) => `${x} ${zahl(s.v[i])}`).join(", ")).join("; ")}`, `${achse(T, Y, 326, d)}${o.ziel ? `<path d="M52 ${Y(o.ziel).toFixed(1)}H326" stroke="#A44A28" stroke-width="2" stroke-dasharray="6 5"></path>` : ""}${days.map((x, i) => { const m = 54 + i * w + w / 2; return series.map((s, j) => { const h = 170 - Y(s.v[i]); return s.v[i] ? `<rect x="${(m - (bw * series.length) / 2 + j * bw + 1).toFixed(1)}" y="${(170 - h).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${Math.max(2, h).toFixed(1)}" rx="${Math.min(4, h / 2).toFixed(1)}" fill="${s.c}"></rect>${ein ? `<text x="${m.toFixed(1)}" y="${(165 - h).toFixed(1)}" text-anchor="middle" font-size="${eng}" font-weight="700" ${INK} stroke="#fff" stroke-width="3" paint-order="stroke">${zahl(s.v[i])}</text>` : ""}` : ""; }).join("") + `<text x="${m.toFixed(1)}" y="189" text-anchor="middle" font-size="15" ${MUT}>${x}</text>`; }).join("")}`)
      + (ein && !o.ziel ? "" : legende([...(ein ? [] : series.map((s) => [sq(s.c), s.n])), ...(o.ziel ? [['<i class="ld"></i>', `Ziel ${zahl(o.ziel)}`]] : [])]));
  }
  /* Blutdruck: Tagesmittel als Balken von unterem zu oberem Wert, beide Zahlen stehen am Balken */
  function bpChart(l) {
    const { o: T } = striche(Math.min(60, ...l.map((p) => p.d - 8)), Math.max(150, ...l.map((p) => p.s + 8)), 5), a = T[0], b = T[T.length - 1], Y = (v) => 214 - ((v - a) / (b - a)) * 186, w = 270 / Math.max(3, l.length), e = Math.ceil(l.length / 7), bw = Math.min(18, w - 6), zeig = (i) => (l.length - 1 - i) % e === 0, t = (x, y, v) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" ${INK} stroke="#fff" stroke-width="3" paint-order="stroke">${zahl(v)}</text>`;
    return rahmen(256, "Tag", "mmHg", `Blutdruck: ${l.map((p) => `${p.t} ${p.s} zu ${p.d}`).join(", ")}`, `${achse(T, Y, 326, 0)}${[135, 85].map((v) => `<path d="M52 ${Y(v).toFixed(1)}H326" stroke="#A44A28" stroke-width="2" stroke-dasharray="6 5"></path>`).join("")}${l.map((p, i) => { const x = 54 + i * w + w / 2; return `<rect x="${(x - bw / 2).toFixed(1)}" y="${Y(p.s).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(4, Y(p.d) - Y(p.s)).toFixed(1)}" rx="5" fill="#1F5B3F"></rect>${zeig(i) ? `${t(x, Y(p.s) - 6, p.s)}${t(x, Y(p.d) + 17, p.d)}<text x="${x.toFixed(1)}" y="233" text-anchor="middle" font-size="14" ${MUT}>${p.t}</text>` : ""}`; }).join("")}`)
      + legende([[sq("#1F5B3F"), "oberer und unterer Wert"], ['<i class="ld"></i>', "Grenzen zu Hause: 135 und 85"]]);
  }
  /* Verlauf als Linie. l: [{ v, t: Datum, x: Zeit in ms (sonst gleicher Abstand) }], o: { y: Einheit, x, d: Nachkommastellen, lo, hi: Normalbereich } */
  function line(l, o = {}) {
    const { d = 0, lo = null, hi = null } = o, v = l.map((p) => p.v), g = [lo, hi].filter((x) => x != null), a0 = Math.min(...v, ...g), b0 = Math.max(...v, ...g), pad = (b0 - a0 || Math.abs(b0) * 0.1 || 1) * 0.12, { o: T, d: td } = striche(a0 >= 0 ? Math.max(0, a0 - pad) : a0 - pad, b0 + pad), a = T[0], b = T[T.length - 1], Y = (x) => 178 - ((x - a) / (b - a)) * 150;
    const zeit = l.every((p) => p.x > 0) && l[l.length - 1].x > l[0].x, X = (i) => (l.length === 1 ? 186 : 72 + (zeit ? (l[i].x - l[0].x) / (l[l.length - 1].x - l[0].x) : i / (l.length - 1)) * 230), aus = (p) => (hi != null && p.v > hi) || (lo != null && p.v < lo), box = l.map((p, i) => [X(i) - 7, Y(p.v) - 7, X(i) + 7, Y(p.v) + 7]);
    const n = l.length, rang = [...new Set([n - 1, 0, v.indexOf(Math.max(...v)), v.indexOf(Math.min(...v)), ...(n <= 8 ? v.keys() : [])])]; let txt = "";
    for (const i of rang) { const s = zahl(v[i], d), w = s.length * 8.4, x = Math.min(326 - w / 2, Math.max(54 + w / 2, X(i))), auf = i > 0 && i < n - 1 ? v[i] >= (v[i - 1] + v[i + 1]) / 2 : true;
      for (const y of auf ? [Y(v[i]) - 11, Y(v[i]) + 22] : [Y(v[i]) + 22, Y(v[i]) - 11]) { const q = [x - w / 2, y - 12, x + w / 2, y + 2]; if (y < 20 || y > 177 || box.some((r, k) => k !== i && q[0] < r[2] && q[2] > r[0] && q[1] < r[3] && q[3] > r[1])) continue; box.push(q); txt += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" font-size="15" font-weight="700" ${INK} stroke="#fff" stroke-width="3.500" paint-order="stroke">${s}</text>`; break; } }
    let xt = "", belegt = []; for (const i of [n - 1, 0, ...v.keys()]) { const t = l[i].t, w = t.length * 7.4, x = Math.min(326 - w / 2, Math.max(52 + w / 2, X(i))); if (belegt.some((r) => r[2] === t || (x - w / 2 < r[1] + 8 && x + w / 2 > r[0] - 8))) continue; belegt.push([x - w / 2, x + w / 2, t]); xt += `<path d="M${X(i).toFixed(1)} 178v5" stroke="#8FA596" stroke-width="2"></path><text x="${x.toFixed(1)}" y="198" text-anchor="middle" font-size="14" ${MUT}>${t}</text>`; }
    const y1 = Y(hi ?? b), y2 = Y(lo ?? a);
    return rahmen(222, o.x || "Datum", o.y || "", `${o.y || "Werte"}: ${l.map((p) => `${p.t} ${zahl(p.v, d)}`).join(", ")}`, `${g.length ? `<rect x="52" y="${y1.toFixed(1)}" width="274" height="${Math.max(2, y2 - y1).toFixed(1)}" fill="#DCEDE1"></rect>` : ""}${achse(T, Y, 326, td)}${n > 1 ? `<path d="M${l.map((p, i) => `${X(i).toFixed(1)} ${Y(p.v).toFixed(1)}`).join("L")}" fill="none" stroke="#1F5B3F" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"></path>` : ""}${l.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${n > 25 ? 3.5 : 6}" fill="${aus(p) ? "#A93220" : "#1F5B3F"}" stroke="#fff" stroke-width="2"></circle>`).join("")}${txt}${xt}`)
      + (g.length ? legende([[sq("#DCEDE1", "outline:1px solid #8FA596"), `Normalwert ${lo != null && hi != null ? `${zahl(lo, 2)} bis ${zahl(hi, 2)}` : hi != null ? `unter ${zahl(hi, 2)}` : `über ${zahl(lo, 2)}`}`], ...(l.some(aus) ? [[sq("#A93220", "border-radius:50%"), "außerhalb"]] : [])]) : "");
  }

  /** Text auf die Zeichen bringen, die die eingebaute PDF-Schrift kennt */
  const lat = (s) => String(s).replace(/[–—]/g, "-").replace(/[„“”]/g, '"').replace(/…/g, "...").replace(/ł/g, "l").replace(/Ł/g, "L").replace(/[^\x20-\xff]/g, (c) => c.normalize("NFD")[0]).replace(/[^\x20-\xff]/g, "?");
  /* Kleines PDF (A4, Helvetica) ohne Bibliothek. rows: {t, s, b, c: Farbe, x, cols:[[x,text]…], gap, kopf: Zeile, die auf jeder neuen Seite wiederholt wird} oder {h, zeichne(y)} für Diagramme (druck.js) */
  function pdf(rows, quer) {
    const farbe = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");
    const top = quer ? 545 : 790, W = quer ? 842 : 595, H = quer ? 595 : 842, pages = [[]]; let y = top;
    const neu = () => { pages.push([]); y = top; }, zeile = (r) => {
      const s = r.s || 11, h = r.h || (r.gap || 0) + s * 1.45; if (y - Math.max(h, r.frei || 0) < 50 && y < top) { neu(); if (r.kopf) zeile(r.kopf); } y -= h; const S = pages[pages.length - 1];
      if (r.zeichne) { S.push(...r.zeichne(y)); return; }
      if (r.streif) S.push(`0.945 0.965 0.949 rg 46 ${(y - 4).toFixed(1)} ${W - 92} ${h.toFixed(1)} re f 0 g`);
      for (const [x, w] of r.fill || []) S.push(`0.973 0.855 0.827 rg ${x} ${(y - 4).toFixed(1)} ${w} ${(s * 1.4).toFixed(1)} re f 0 g`);
      for (const [x, t, fett] of r.cols || [[r.x || 50, r.t]]) S.push(`BT ${r.c ? farbe(r.c) : "0 0 0"} rg /F${r.b || fett ? 2 : 1} ${s} Tf ${x} ${y.toFixed(1)} Td (${lat(t).replace(/[\\()]/g, "\\$&")}) Tj ET`);
      if (r.line) S.push(`0.6 w 50 ${(y - 5).toFixed(1)} m ${W - 50} ${(y - 5).toFixed(1)} l S`);
    };
    rows.forEach(zeile);
    const o = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] >>`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
    pages.forEach((p, i) => { p.push(`BT 0 g /F1 9 Tf 50 30 Td (Immerjung, Seite ${i + 1} von ${pages.length}) Tj ET`); const c = p.join("\n"); o.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${6 + i * 2} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`); });
    let out = "%PDF-1.4\n"; const off = []; o.forEach((x, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${x}\nendobj\n`; }); const at = out.length;
    out += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${off.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF`;
    return new Blob([Uint8Array.from(out, (c) => c.charCodeAt(0) & 255)], { type: "application/pdf" });
  }
  window.B = { ic, brickCard, haus, garten, next, EX, exSvg, medal, face, bars, bpChart, line, pdf, lat, striche };
})();

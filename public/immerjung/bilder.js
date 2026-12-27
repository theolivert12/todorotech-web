/* Zeichnungen (SVG), Diagramme und PDF für Immerjung */
(() => {
  const P = {
    lupe: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20.500 20.500M10.500 8v5M8 10.500h5",
    pill: "M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7zM8.5 8.500l7 7", bp: "M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11zM6.500 12H10l1.500-3 2 5 1.500-2h2.500",
    walk: "M13 5.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM12 8l-2 6 4 3v5M10 14l-3 7M12 8l4 3h3M12 8L8 10v3", move: "M3 9v6M6 6v12M6 12h12M18 6v12M21 9v6",
    call: "M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z", home: "M3 11l9-8 9 8v10h-6v-6H9v6H3z",
    heart: "M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11z", shield: "M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM12 8.500v7M8.500 12h7",
    back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", tick: "M5 12.500l4.500 4.500L19 7.500", gear: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5", plus: "M12 5v14M5 12h14",
    mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21", cam: "M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z",
    pen: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", smile: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.500 14.500a4.500 4.500 0 0 0 7 0M9 9.500v.5M15 9.500v.5", bike: "M6 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM18 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM6 17l4-8h6l2 8M10 9l4 8M8 9h3M15 6h2l-1 3",
    scale: "M4 4h16v16H4zM8 9a5.500 5.500 0 0 1 8 0l-2 2.500h-4z", moon: "M20 14a8.500 8.500 0 1 1-10-10 7 7 0 0 0 10 10z", glass: "M6 4h12l-1.500 16h-9zM7 11h10", pain: "M13 3L5 14h6l-1 7 8-11h-6z", dizzy: "M12 4a8 8 0 1 1-8 8M12 8a4 4 0 1 0 4 4M4 5v4h4",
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
  const EX = {
    stuhl: ["Aufstehen", "Vom Stuhl aufstehen", "Steh langsam auf und setz dich wieder hin. Der Stuhl steht an der Wand. Festhalten ist erlaubt.", "M50 62V156M50 112H94V156M208 62V156M208 112H252V156", "M68 64V106H104V152H116M70 74L100 90", "M240 58V104V152H252M240 70L262 92", [70, 40], [240, 34]],
    zehen: ["Waden", "Auf die Zehen stellen", "Halt dich an der Küchenzeile fest. Fersen hoch, kurz halten, langsam wieder runter.", "M118 90V156M104 90H134M284 90V156M270 90H296", "M68 60V106V152H82M68 72L104 88", "M230 48V94V138L242 152M230 60L270 86", [68, 36], [230, 24]],
    bein: ["Balance", "Auf einem Bein stehen", "Eine Hand bleibt an der Küchenzeile. Nach der Hälfte der Zeit wechselst du das Bein.", "M118 90V156M104 90H134M284 90V156M270 90H296", "M68 60V106V152H82M68 72L104 88", "M230 60V106V152H244M230 106L206 122L212 146M230 72L270 88", [68, 36], [230, 36]],
    knie: ["Kniebeuge", "Kleine Kniebeuge", "Halt dich an der Stuhllehne fest. Geh nur so tief, wie es angenehm ist, und wieder hoch.", "M118 84V156M118 118H142V156M284 84V156M284 118H306", "M68 60V106V152H82M68 72L112 86", "M222 74V112L246 128L230 152H244M222 86L278 88", [68, 36], [224, 50]],
    wand: ["Wand", "Liegestütze an der Wand", "Hände auf Brusthöhe an die Wand. Arme beugen, Nase zur Wand, langsam zurück. Füße bleiben stehen.", "M128 22V156M290 22V156", "M84 60L72 106L62 152H76M82 72L124 74", "M262 62L238 106L218 152H232M260 76L268 92L287 78", [88, 36], [270, 38]],
    marsch: ["Marsch", "Marschieren im Sitzen", "Setz dich gerade hin. Heb abwechselnd die Knie, wie beim Gehen. Die Arme schwingen mit.", "M50 62V156M50 112H94V156M208 62V156M208 112H252V156", "M68 64V106H104V152H116M70 74L92 92", "M226 64V106H262V152H274M226 106L260 86L266 122M228 74L252 78", [70, 40], [228, 40]],
    fersen: ["Fersen", "Fußspitzen heben", "Halt dich an der Küchenzeile fest. Zehen hoch, das Gewicht auf den Fersen, langsam wieder runter.", "M118 90V156M104 90H134M284 90V156M270 90H296", "M68 60V106V152H82M68 72L104 88", "M230 60V106V152L246 141M230 72L270 88", [68, 36], [230, 36]],
    tandem: ["Tandem", "Ein Fuß vor dem anderen", "Stell die Ferse direkt vor die Zehen, wie auf einem Seil. Eine Hand bleibt an der Küchenzeile. Nach der Hälfte der Zeit wechselst du.", "M118 90V156M104 90H134M284 90V156M270 90H296", "M68 60V106V152H82M68 72L104 88", "M230 60V106L216 152H230M230 106L242 152H258M230 72L270 88", [68, 36], [230, 36]],
    seit: ["Seite", "Bein zur Seite heben", "Halt dich an der Küchenzeile fest. Heb ein Bein gestreckt zur Seite, der Oberkörper bleibt gerade. Nach der Hälfte der Zeit wechselst du.", "M118 90V156M104 90H134M284 90V156M270 90H296", "M68 60V106V152H82M68 72L104 88", "M230 60V106V152H242M230 106L196 142M230 72L270 88", [68, 36], [230, 36]],
    hinten: ["Hinten", "Bein nach hinten heben", "Halt dich an der Küchenzeile fest. Führ ein Bein gestreckt nach hinten, ohne ins Hohlkreuz zu gehen. Nach der Hälfte der Zeit wechselst du.", "M118 90V156M104 90H134M284 90V156M270 90H296", "M68 60V106V152H82M68 72L104 88", "M234 60L230 106V152H244M230 106L194 132L188 122M234 72L270 88", [68, 36], [236, 36]],
    stufe: ["Stufe", "Auf die Stufe steigen", "Unterste Treppenstufe, eine Hand am Geländer. Steig langsam rauf und wieder runter. Nach der Hälfte der Zeit beginnt das andere Bein.", "M98 156V134H140M132 60V134M258 156V134H304M296 46V134", "M68 60V106V152H82M68 72L124 80", "M250 50V94L276 132H286M250 94L236 150M250 62L288 68", [68, 36], [250, 26]],
    rudern: ["Rudern", "Rudern im Sitzen", "Setz dich gerade hin, Arme nach vorn. Zieh die Ellenbogen nach hinten und die Schulterblätter zusammen, dann wieder vor.", "M50 62V156M50 112H94V156M208 62V156M208 112H252V156", "M68 64V106H104V152H116M70 76H110", "M226 64V106H262V152H274M228 76L202 92L224 96", [70, 40], [228, 40]],
    arme: ["Arme hoch", "Arme heben", "Setz oder stell dich gerade hin. Heb beide Arme nach oben, so weit es ohne Schmerz geht, und senk sie langsam.", "M50 62V156M50 112H94V156M208 62V156M208 112H252V156", "M68 64V106H104V152H116M70 74L90 102", "M226 64V106H262V152H274M228 74L252 60V24", [70, 40], [226, 40]],
    haende: ["Hände", "Hände kräftigen", "Drück ein zusammengerolltes Handtuch oder einen weichen Ball fest zusammen, kurz halten, loslassen.", "M50 62V156M50 112H94V156M208 62V156M208 112H252V156M102 82a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M262 82a6 4 0 1 0 12 0a6 4 0 1 0 -12 0", "M68 64V106H104V152H116M70 74L98 82", "M226 64V106H262V152H274M228 74L256 82", [70, 40], [228, 40]],
    strecken: ["Strecken", "Bein strecken im Sitzen", "Setz dich gerade hin. Streck ein Bein nach vorn, Zehen zu dir, kurz halten. Nach der Hälfte der Zeit wechselst du.", "M50 62V156M50 112H94V156M208 62V156M208 112H252V156", "M68 64V106H104V152H116M70 74L92 100", "M226 64V106H298V92M262 106V152H274M228 74L250 98", [70, 40], [228, 40]],
    drehen: ["Drehen", "Oberkörper drehen", "Setz dich gerade hin, Arme vor der Brust. Dreh dich langsam nach rechts und nach links. Die Füße bleiben stehen.", "M50 62V156M50 112H94V156M208 62V156M208 112H252V156", "M68 64V106H104V152H116M70 76L98 84L72 90", "M226 64V106H262V152H274M228 76L198 84L224 90", [70, 40], [228, 40]],
  };
  const exSvg = (k) => { const e = EX[k]; return `<svg class="svgw" viewBox="0 0 310 172" role="img" aria-label="Zeichnung: ${e[1]}"><rect width="310" height="172" rx="16" fill="#E3ECE4"></rect><path d="M14 156H296" stroke="#8FA596" stroke-width="4" stroke-linecap="round"></path><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${e[3]}" stroke="#B98519" stroke-width="7"></path><path d="${e[4]}" stroke="#1F5B3F" stroke-width="11"></path><path d="${e[5]}" stroke="#1F5B3F" stroke-width="11"></path><path d="M146 40H170M161 31l9 9-9 9" stroke="#46574C" stroke-width="4"></path></g><circle cx="${e[6][0]}" cy="${e[6][1]}" r="13" fill="#1F5B3F"></circle><circle cx="${e[7][0]}" cy="${e[7][1]}" r="13" fill="#1F5B3F"></circle></svg>`; };

  const face = (n) => { const m = { 5: "M14 27q8 11 16 0z", 4: "M14 27q8 8 16 0", 3: "M14 30h16", 2: "M14 32q8-7 16 0", 1: "M14 34q8-10 16 0" }[n], f = { 5: "#CFE6D6", 4: "#CFE6D6", 3: "#FBE3B0", 2: "#F9DB9C", 1: "#F3C3B2" }[n]; return `<svg width="48" height="48" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="${f}" stroke="#17251D" stroke-width="2"></circle><circle cx="15" cy="18" r="2.500" fill="#17251D"></circle><circle cx="29" cy="18" r="2.500" fill="#17251D"></circle><path d="${m}" fill="${n === 5 ? "#17251D" : "none"}" stroke="#17251D" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"></path></svg>`; };

  /* Balken: Schritte je Tag, eine oder zwei Personen */
  function bars(days, series, label) {
    const max = Math.max(1000, ...series.flatMap((s) => s.v)), n = days.length, w = 310 / n, bw = Math.min(19, (w - 8) / series.length);
    return `<svg class="svgw" viewBox="0 0 310 160" role="img" aria-label="${label}"><path d="M0 128H310" stroke="#8FA596" stroke-width="2"></path>${days.map((d, i) => series.map((s, j) => { const h = Math.round((s.v[i] / max) * 112); return h ? `<rect x="${(i * w + w / 2 - (bw * series.length) / 2 + j * bw + 1).toFixed(1)}" y="${128 - h}" width="${(bw - 2).toFixed(1)}" height="${h}" rx="4" fill="${s.c}"></rect>` : ""; }).join("") + `<text x="${(i * w + w / 2).toFixed(1)}" y="152" text-anchor="middle" font-size="17" fill="#46574C">${d}</text>`).join("")}</svg>`;
  }
  /* Blutdruck: Tagesmittel als Balken von unterem zu oberem Wert */
  function bpChart(l) {
    const y = (v) => 150 - (Math.max(50, Math.min(200, v)) - 50) * 0.93, w = 276 / Math.max(7, l.length);
    return `<svg class="svgw" viewBox="0 0 310 178" role="img" aria-label="Blutdruck der letzten Messtage"><g font-size="15" fill="#46574C">${[135, 85].map((v) => `<path d="M0 ${y(v)}H278" stroke="#A44A28" stroke-width="2" stroke-dasharray="6 5"></path><text x="282" y="${y(v) + 5}">${v}</text>`).join("")}</g>${l.map((p, i) => { const x = i * w + w / 2; return `<path d="M${x.toFixed(1)} ${y(p.s)}V${y(p.d)}" stroke="#1F5B3F" stroke-width="${Math.min(16, w - 5).toFixed(1)}" stroke-linecap="round"></path>${l.length <= 8 || i % Math.ceil(l.length / 6) === 0 ? `<text x="${x.toFixed(1)}" y="174" text-anchor="middle" font-size="15" fill="#46574C">${p.t}</text>` : ""}`; }).join("")}</svg>`;
  }
  /* Verlauf als Linie (Gewicht, Stuhl-Test …) */
  function line(l) {
    const v = l.map((p) => p.v), a = Math.min(...v), b = Math.max(...v), r = b - a || 1, w = 290 / Math.max(1, l.length - 1), X = (i) => (l.length === 1 ? 155 : 10 + i * w).toFixed(1), Y = (x) => (110 - ((x - a) / r) * 78).toFixed(1);
    return `<svg class="svgw" viewBox="0 0 310 140" role="img" aria-label="Verlauf"><path d="M${l.map((p, i) => `${X(i)} ${Y(p.v)}`).join("L")}" fill="none" stroke="#1F5B3F" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"></path>${l.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.v)}" r="5" fill="#1F5B3F"></circle>`).join("")}<g font-size="15" fill="#46574C"><text x="4" y="136">${l[0].t}</text>${l.length > 1 ? `<text x="306" y="136" text-anchor="end">${l[l.length - 1].t}</text>` : ""}</g></svg>`;
  }

  /* Kleines PDF (A4, Helvetica) ohne Bibliothek. rows: {t, s, b, x, cols:[[x,text]…], gap} */
  function pdf(rows) {
    const lat = (s) => String(s).replace(/[–—]/g, "-").replace(/[„“”]/g, '"').replace(/…/g, "...").replace(/[^\x20-\xff]/g, "?").replace(/[\\()]/g, "\\$&");
    const pages = [[]]; let y = 790;
    for (const r of rows) {
      const s = r.s || 11, h = (r.gap || 0) + s * 1.45; if (y - h < 50) { pages.push([]); y = 790; } y -= h;
      for (const [x, t] of r.cols || [[r.x || 50, r.t]]) pages[pages.length - 1].push(`BT /F${r.b ? 2 : 1} ${s} Tf ${x} ${y.toFixed(1)} Td (${lat(t)}) Tj ET`);
      if (r.line) pages[pages.length - 1].push(`0.6 w 50 ${(y - 5).toFixed(1)} m 545 ${(y - 5).toFixed(1)} l S`);
    }
    const o = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] >>`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
    pages.forEach((p, i) => { p.push(`BT /F1 9 Tf 50 30 Td (Immerjung, Seite ${i + 1} von ${pages.length}) Tj ET`); const c = p.join("\n"); o.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${6 + i * 2} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`); });
    let out = "%PDF-1.4\n"; const off = []; o.forEach((x, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${x}\nendobj\n`; }); const at = out.length;
    out += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${off.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF`;
    return new Blob([Uint8Array.from(out, (c) => c.charCodeAt(0) & 255)], { type: "application/pdf" });
  }
  window.B = { ic, brickCard, haus, garten, next, EX, exSvg, face, bars, bpChart, line, pdf };
})();

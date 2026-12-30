/* Immerjung – Tafel: alle Werte mit den Tagen als Spalten, Kurven mit Normalbereich, Ausgabe als PDF und Excel-Tabelle */
"use strict";
(() => {
  const { esc, day, num, dt, S, V, A, isKid, me, toast } = IJ, { LAB } = ZET;
  const GR = [["Blutfette", ["chol", "ldl", "hdl", "nhdl", "tri"]], ["Zucker", ["gluk", "hba1c"]], ["Nieren und Salze", ["egfr", "krea", "k", "na"]], ["Leber, Blut, Vitamine", ["gpt", "hb", "b12", "vitd", "psa"]]];
  const wer = (id) => (isKid() ? S.d.people.find((p) => p.id === +id) : me()), kurz = (d) => dt(d, { day: "2-digit", month: "2-digit", year: "2-digit" }), mon = (m) => dt(`${m}-15`, { month: "short", year: "2-digit" });
  const avg = (l) => l.reduce((a, x) => a + x, 0) / l.length;

  /** Blutwerte: Spalten sind die Untersuchungstage, alt nach neu */
  const blut = (p) => {
    const L = p.entries.filter((e) => e.type === "lab" && LAB[e.meta?.w]), T = [...new Set(L.map((e) => e.ts.slice(0, 10)))].sort();
    const G = GR.map(([t, K]) => ({ t, z: K.map((k) => { const E = L.filter((e) => e.meta.w === k).sort((a, b) => (a.ts < b.ts ? -1 : 1)); if (!E.length) return null; const r = [...E].reverse().find((e) => e.meta.r)?.meta.r || "";
      return { k, n: LAB[k].n, u: LAB[k].u[0][0], d: LAB[k].d, r, E, c: T.map((d) => { const e = E.filter((x) => x.ts.startsWith(d)).pop(); if (!e) return null; const x = IJ.raus(e, r); return { v: +e.v1, t: num(e.v1, LAB[k].d), x: x === "über" ? "hoch" : x === "unter" ? "niedrig" : "" }; }) }; }).filter(Boolean) })).filter((g) => g.z.length);
    return { T, kopf: T.map(kurz), G };
  };
  /** Selbst gemessen: Spalten sind Monate, Werte sind Durchschnitte */
  const selbst = (p) => {
    const E = p.entries, Y = {}, put = (z, ts, v) => { if (v > 0) ((Y[z] ||= {})[ts.slice(0, 7)] ||= []).push(v); };
    for (const e of E) { if (e.type === "bp") { put("o", e.ts, +e.v1); put("u", e.ts, +e.v2); put("p", e.ts, +e.v3); } else if (e.type === "hr") put("p", e.ts, +e.v1); else if (e.type === "weight") put("g", e.ts, +e.v1); }
    const tage = {}; for (const e of E) if (e.type === "steps" && e.ts.slice(0, 10) < day()) { const d = e.ts.slice(0, 10); tage[d] = Math.max(tage[d] || 0, +e.v1); } for (const d in tage) put("s", d, tage[d]);
    const M = [...new Set(Object.values(Y).flatMap((x) => Object.keys(x)))].sort().slice(-12);
    const R = [["o", "Blutdruck oben", "mmHg", 0, 135], ["u", "Blutdruck unten", "mmHg", 0, 85], ["p", "Puls", "pro Minute", 0], ["g", "Gewicht", "kg", 1], ["s", "Schritte am Tag", "", 0]];
    return { T: M, kopf: M.map(mon), G: M.length ? [{ t: "", z: R.filter((r) => Y[r[0]]).map(([k, n, u, d, g]) => ({ k, n, u, d, r: g ? `unter ${g}` : "", c: M.map((m) => { const l = Y[k][m]; if (!l) return null; const v = +avg(l).toFixed(d); return { v, t: num(v, d), x: g && v >= g ? "hoch" : "" }; }) })) }] : [] };
  };
  const tab = (X, titel, id) => `${X.T.length > 3 ? '<p class="mut sm">Für ältere Werte die Tabelle nach rechts schieben.</p>' : ""}<div class="tw" tabindex="0" role="region" aria-label="${titel}"><table class="tf"><thead><tr><th scope="col">${id ? "Wert" : "Durchschnitt"}</th>${X.T.map((t) => `<th scope="col">${t.length > 7 ? `${t.slice(8)}.${t.slice(5, 7)}.` : dt(`${t}-15`, { month: "short" })}<br>${t.slice(0, 4)}</th>`).join("")}</tr></thead>${X.G.map((g) => `<tbody>${g.t ? `<tr class="gr"><th scope="rowgroup" colspan="${X.T.length + 1}"><span>${g.t}</span></th></tr>` : ""}${g.z.map((z) => `<tr><th scope="row">${id ? `<a href="#laborwert/${z.k}${id === "x" ? "" : "-" + id}">${z.n.replace("Langzeitzucker", "Langzeit&shy;zucker").replace("cholesterin", "&shy;cholesterin")}</a>` : z.n}<small>${z.u}${z.r ? `<br>${id ? "normal" : "Richtwert"} <span style="white-space:nowrap">${esc(z.r.replace(" - ", "–"))}</span>` : ""}</small></th>${z.c.map((c) => (c ? `<td${c.x ? ' class="hi"' : ""}>${c.t}${c.x ? `<small>${c.x}</small>` : ""}</td>` : '<td class="mut">–</td>')).join("")}</tr>`).join("")}</tbody>`).join("")}</table></div>`;

  /** Kurve mit echtem Zeitabstand, der Normalbereich vom Zettel ist grün hinterlegt */
  IJ.kurve = (E, r, k) => { const [lo, hi] = IJ.grenze(r); return B.line(E.map((e) => ({ v: +e.v1, x: Date.parse(e.ts.slice(0, 10)), t: dt(e.ts, { day: "numeric", month: "numeric", year: "2-digit" }) })), { y: LAB[k].u[0][0], x: "Tag der Blutabnahme", d: LAB[k].d, lo, hi }); };

  V.tafel = (id) => {
    const p = wer(id); if (!p) return V.kind_heute(); const kid = isKid(), B1 = blut(p), M1 = selbst(p), Z = B1.G.flatMap((g) => g.z), last = (z) => z.c.filter(Boolean).pop(), hi = Z.filter((z) => last(z).x), W = Z.filter((z) => z.E.length > 1);
    return { tab: kid ? "heute" : "vorsorge", title: kid ? `Verlauf ${p.name}` : "Alle Werte im Verlauf", back: kid ? `werte/${p.id}` : "labor", on: () => document.querySelectorAll(".tw").forEach((x) => { x.scrollLeft = x.scrollWidth; }), html: !Z.length && !M1.T.length ? `<section class="card"><p>${kid ? "Noch keine Werte da, oder sie sind noch privat." : "Noch keine Werte eingetragen."}</p></section>` : `
      ${Z.length ? `<section class="card${hi.length ? " yl" : ""}"><h2>${hi.length ? `${hi.length} von ${Z.length} Blutwerten außerhalb des Normalwerts` : "Kein Blutwert außerhalb des Normalwerts"}</h2>${hi.length ? `<p>${hi.map((z) => `<b>${z.n}</b>: ${last(z).t} ${z.u}, ${last(z).x}`).join("<br>")}</p>` : ""}<p class="sm">Verglichen wird jeweils der letzte Wert mit dem Normalwert auf dem Zettel. Was das bedeutet, sagt der Arzt.</p></section>
      <h2>Blutwerte</h2>${tab(B1, "Blutwerte nach Tagen", kid ? p.id : "x")}` : ""}
      ${M1.T.length ? `<h2>Selbst gemessen, je Monat</h2>${tab(M1, "Selbst gemessene Werte nach Monaten", "")}` : ""}
      <button class="btn" data-a="tafpdf" data-id="${p.id}">Als PDF</button><button class="btn o" data-a="tafxls" data-id="${p.id}">Als Excel-Tabelle</button>
      ${W.length ? `<h2>Kurven</h2>${W.map((z) => `<section class="card"><h3>${z.n}</h3>${IJ.kurve(z.E, z.r, z.k)}</section>`).join("")}` : ""}` };
  }; V.tafel.kid = true;

  /* ---------- Ausgabe ---------- */
  const datei = (p, e) => `Werte-${p.name.normalize("NFD").replace(/[^A-Za-z0-9]+/g, "-")}-${day()}.${e}`;
  const name = (p) => (isKid() ? p.notfall : p.kv?.notfall)?.name || p.name;
  A.tafpdf = async (d) => {
    const p = wer(d.id), D = DRUCK, W = 842, R = [D.kopf(`Werte im Verlauf: ${name(p)}`, `Stand ${dt(day(), {})}. Eigene Angaben, Blutwerte vom Laborzettel übertragen.`, W)];
    /* Zuerst die Diagramme, danach die Tabellen */
    const ue = (t) => ({ t, s: 13, b: 1, c: D.GRUEN, gap: 12, frei: 185 }), G = D.verlaeufe(D.werte(p.entries), W, ["w", "m"], { w: 14, m: 12 }), tage = {}; for (const e of p.entries) if (e.type === "steps" && e.ts.slice(0, 10) < day()) { const t = e.ts.slice(0, 10); tage[t] = Math.max(tage[t] || 0, +e.v1); }
    if (G.length) R.push(...G, { t: "Grenze zu Hause: 135 oben und 85 unten, wenn der Arzt nichts anderes sagt. Gepunktete Linie: Pause ohne Messung.", s: 9, gap: 2 });
    const S1 = [...D.reihe(p.entries.filter((e) => e.type === "weight").map((e) => ({ ts: e.ts, v: +e.v1 })), { n: "Gewicht", u: "kg", d: 1 }), ...D.reihe(Object.entries(tage).map(([ts, v]) => ({ ts, v })), { n: "Schritte am Tag", u: "Schritte" })]; if (S1.length) R.push(ue("Gewicht und Schritte"), ...D.raster(S1, W, 2));
    const C = D.raster(D.blutwerte(p.entries), W, 3); if (C.length) R.push(ue("Blutwerte im Zeitverlauf"), ...C, { t: "Grün hinterlegt: Normalbereich vom Laborzettel. Rote Raute: außerhalb.", s: 9, gap: 2 });
    const block = (X, titel, normal) => { const N = 8; for (let i = 0; i < X.T.length; i += N) { const s = X.kopf.slice(i, i + N), x = (j) => 325 + j * 58;
      R.push({ t: titel + (X.T.length > N ? ` (${i / N + 1} von ${Math.ceil(X.T.length / N)})` : ""), s: 13, b: 1, c: D.GRUEN, gap: 14, frei: 90 }, { cols: [[50, "Wert"], [215, normal], ...s.map((k, j) => [x(j), k])], b: 1, line: 1 });
      for (const g of X.G) { const z = g.z.filter((q) => q.c.slice(i, i + N).some(Boolean)); if (!z.length) continue; if (g.t) R.push({ t: g.t, b: 1, s: 10, gap: 5, frei: 48 }); for (const q of z) { const c = q.c.slice(i, i + N); R.push({ cols: [[50, `${q.n}`], [215, `${q.r ? q.r + " " : ""}${q.u}`.slice(0, 24)], ...c.map((y, j) => [x(j), y ? y.t + (y.x ? (y.x === "hoch" ? " +" : " -") : "") : "-", !!y?.x])], fill: c.flatMap((y, j) => (y?.x ? [[x(j) - 4, 53]] : [])), s: 10.5, gap: 2 }); } } } };
    const B1 = blut(p), M1 = selbst(p); if (B1.T.length) block(B1, "Blutwerte", "Normalwert"); if (M1.T.length) block(M1, "Selbst gemessen, Durchschnitt je Monat", "Richtwert"); R.push({ t: "Farbig hinterlegt: + über, - unter dem Normalwert auf dem Laborzettel. Blutdruck: ab 135 oben oder 85 unten.", s: 9, gap: 10 });
    await IJ.teile(new File([B.pdf(R, true)], datei(p, "pdf"), { type: "application/pdf" }), "PDF");
  };
  A.tafxls = async (d) => { const p = wer(d.id), B1 = blut(p), M1 = selbst(p), S1 = []; const blattR = (X, normal) => [[["Wert", 1], ["Einheit", 1], [normal, 1], ...X.kopf.map((k) => [k, 1])], ...X.G.flatMap((g) => [...(g.t ? [[[g.t, 1]]] : []), ...g.z.map((z) => [[z.n], [z.u], [z.r], ...z.c.map((c) => (c ? [c.v, c.x ? 2 : 0] : [""]))])])];
    if (B1.T.length) S1.push(["Blutwerte", blattR({ ...B1, kopf: B1.T.map((t) => dt(t, { day: "2-digit", month: "2-digit", year: "numeric" })) }, "Normalwert")]); if (M1.T.length) S1.push(["Selbst gemessen", blattR(M1, "Richtwert")]);
    await IJ.teile(new File([xlsx(S1)], datei(p, "xlsx"), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "Tabelle"); };

  /** Kleine Excel-Datei ohne Bibliothek. Zelle: [Inhalt, 0 normal | 1 fett | 2 auffällig] */
  function xlsx(S1) {
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', X = (s) => esc(String(s)), N = "http://schemas.openxmlformats.org/", col = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : "") + String.fromCharCode(65 + (i % 26)), F = {};
    F["[Content_Types].xml"] = `${H}<Types xmlns="${N}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${S1.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`;
    F["_rels/.rels"] = `${H}<Relationships xmlns="${N}package/2006/relationships"><Relationship Id="rId1" Type="${N}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
    F["xl/workbook.xml"] = `${H}<workbook xmlns="${N}spreadsheetml/2006/main" xmlns:r="${N}officeDocument/2006/relationships"><sheets>${S1.map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`;
    F["xl/_rels/workbook.xml.rels"] = `${H}<Relationships xmlns="${N}package/2006/relationships">${S1.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${N}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${S1.length + 1}" Type="${N}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    F["xl/styles.xml"] = `${H}<styleSheet xmlns="${N}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF8DAD3"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`;
    S1.forEach(([, R], i) => { F[`xl/worksheets/sheet${i + 1}.xml`] = `${H}<worksheet xmlns="${N}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="27" customWidth="1"/><col min="2" max="${R[0].length}" width="14" customWidth="1"/></cols><sheetData>${R.map((r, y) => `<row r="${y + 1}">${r.map(([v, s], x) => (v === "" ? "" : typeof v === "number" ? `<c r="${col(x)}${y + 1}" s="${s || 0}"><v>${v}</v></c>` : `<c r="${col(x)}${y + 1}" s="${s || 0}" t="inlineStr"><is><t>${X(v)}</t></is></c>`)).join("")}</row>`).join("")}</sheetData></worksheet>`; });
    const crc = (b) => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (c ^ -1) >>> 0; }, le = (...a) => a.flatMap(([v, n]) => Array.from({ length: n }, (_, i) => (v >>> (8 * i)) & 255)), en = new TextEncoder(), O = [], C = []; let off = 0;
    for (const n in F) { const nb = en.encode(n), b = en.encode(F[n]), h = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [crc(b), 4], [b.length, 4], [b.length, 4], [nb.length, 2], [0, 2]], a = new Uint8Array(le([0x04034b50, 4], ...h)); O.push(a, nb, b); C.push(new Uint8Array(le([0x02014b50, 4], [20, 2], ...h, [0, 2], [0, 2], [0, 2], [0, 4], [off, 4])), nb); off += a.length + nb.length + b.length; }
    const cl = C.reduce((a, x) => a + x.length, 0), n = Object.keys(F).length; return new Blob([...O, ...C, new Uint8Array(le([0x06054b50, 4], [0, 2], [0, 2], [n, 2], [n, 2], [cl, 4], [off, 4], [0, 2]))]);
  }
})();

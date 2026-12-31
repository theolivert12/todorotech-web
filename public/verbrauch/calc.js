/* Rechnet aus Zählerständen Verbrauch und Kosten. Ohne DOM, damit es testbar bleibt. */
const Calc = (() => {
  const day = (s) => Math.round(Date.parse(s + "T00:00:00Z") / 864e5);
  const iso = (d) => new Date(d * 864e5).toISOString().slice(0, 10);
  const today = () => { const n = new Date(); return Math.round(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 864e5); };
  const monthStart = (y, m) => Math.round(Date.UTC(y, m, 1) / 864e5);

  /* Fortlaufende Summe über Zählerwechsel hinweg: [{d, c}] */
  function curve(readings) {
    const out = []; let c = 0, prev = null;
    for (const r of readings) {
      if (prev) c += Math.max(0, (r.prev_end ?? r.value) - prev.value);
      out.push({ d: day(r.date), c }); prev = r;
    }
    return out;
  }
  function at(cv, d) {
    if (!cv.length || d < cv[0].d || d > cv[cv.length - 1].d) return null;
    let lo = 0, hi = cv.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cv[m].d <= d) lo = m; else hi = m; }
    const a = cv[lo], b = cv[hi];
    if (d === a.d) return a.c;
    return a.c + (b.c - a.c) * (d - a.d) / (b.d - a.d);
  }
  /* Verbrauch in [from, to), nur soweit Stände vorliegen. days = belegte Tage */
  function usage(cv, from, to) {
    if (cv.length < 2) return { v: 0, days: 0, from, to: from };
    const a = Math.max(from, cv[0].d), b = Math.min(to, cv[cv.length - 1].d);
    return b <= a ? { v: 0, days: 0, from, to: from } : { v: at(cv, b) - at(cv, a), days: b - a, from: a, to: b };
  }
  /* Kosten in [from, to): Arbeitspreis nach Gültigkeit plus anteiliger Grundpreis. Gutschriften sind negativ. */
  function cost(meter, cv, prices, from, to) {
    const u = usage(cv, from, to);
    if (!u.days || !prices.length) return 0;
    let sum = 0;
    prices.forEach((p, i) => {
      const s = Math.max(u.from, i ? day(p.valid_from) : -Infinity), e = Math.min(u.to, i + 1 < prices.length ? day(prices[i + 1].valid_from) : Infinity);
      if (e > s) sum += (at(cv, e) - at(cv, s)) * p.work + p.base * 12 * (e - s) / 365.25;
    });
    return meter.kind === "verbrauch" ? sum : -sum;
  }
  /* Durchschnitt je Tag über die letzten rund 30 belegten Tage; null, wenn zu alt oder zu wenig Daten */
  function rate(cv, now = today()) {
    if (cv.length < 2) return null;
    const last = cv[cv.length - 1].d;
    if (now - last > 100) return null;
    let i = cv.length - 2; while (i > 0 && cv[i].d > last - 28) i--;
    return (cv[cv.length - 1].c - cv[i].c) / (last - cv[i].d);
  }
  const priceAt = (prices, d) => { let r = prices[0]; for (const p of prices) if (day(p.valid_from) <= d) r = p; return r; };
  /* Hochrechnung für [from, to): belegter Teil plus Durchschnitt für die offenen Tage danach */
  function project(meter, cv, prices, from, to, now = today()) {
    const u = usage(cv, from, to); let v = u.v, c = cost(meter, cv, prices, from, to);
    const r = rate(cv, now), last = cv.length ? cv[cv.length - 1].d : 0, open = to - Math.max(from, last);
    if (r === null || open <= 0) return { v, c, open: 0 };
    v += r * open;
    const p = prices.length ? priceAt(prices, to - 1) : null;
    if (p) c += (meter.kind === "verbrauch" ? 1 : -1) * (r * open * p.work + p.base * 12 * open / 365.25);
    return { v, c, open };
  }

  /* Zahl aus Text, deutsch oder englisch. ref = letzter Stand, entscheidet bei „39.263“ */
  function num(s, ref = null) {
    s = String(s).trim().replace(/[\s'’]|(kWh|MWh|m³|m3|€)$/g, "");
    if (!/^-?[\d.,]+$/.test(s) || !/\d/.test(s)) return NaN;
    const c = s.lastIndexOf(","), p = s.lastIndexOf(".");
    if (c >= 0 && p >= 0) return c > p ? +s.replace(/\./g, "").replace(",", ".") : +s.replace(/,/g, "");
    if (c >= 0) return +s.replace(",", ".");
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
      const thousands = +s.replace(/\./g, ""), dec = s.split(".").length === 2 ? +s : NaN;
      return ref !== null && Math.abs(dec - ref) < Math.abs(thousands - ref) ? dec : thousands;
    }
    return +s;
  }
  function date(s) {
    s = String(s).trim(); let m, y, mo, d;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) [, y, mo, d] = m;
    else if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?!\d)/))) { [, d, mo, y] = m; if (y.length === 2) y = "20" + y; } else return null;
    const r = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`, t = Date.parse(r + "T00:00:00Z");
    return !isNaN(t) && new Date(t).toISOString().slice(0, 10) === r ? r : null;
  }
  function cells(line, sep) {
    const out = []; let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === sep && !q) { out.push(cur); cur = ""; } else cur += ch;
    }
    return out.push(cur), out.map((x) => x.trim());
  }
  /* CSV lesen: Datumsspalte und Standspalte selbst finden. Ergebnis je Zählername: {name: [{date, value, prev_end, note}]} */
  function csv(text) {
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    const sep = [";", "\t", ","].map((s) => [s, lines.slice(0, 20).reduce((n, l) => n + cells(l, s).length, 0)]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = lines.map((l) => cells(l, sep)), width = Math.max(0, ...rows.map((r) => r.length));
    const score = (i, f) => rows.filter((r) => r[i] && f(r[i])).length;
    let dc = -1; for (let i = 0; i < width; i++) if (score(i, date) > (dc < 0 ? 0 : score(dc, date))) dc = i;
    if (dc < 0) return { error: "In der Datei steht keine Spalte mit Datum." };
    const head = rows.find((r) => !date(r[dc] || "") && r.some((x) => /stand|wert|value|reading|zähler|name/i.test(x))) || [];
    const col = (re) => head.findIndex((h, i) => i !== dc && re.test(h));
    const pe = col(/alt|ende/i), nc = col(/^(zähler|name|meter|zählername)$/i), no = col(/notiz|kommentar|note/i);
    let vc = head.findIndex((h, i) => i !== dc && i !== pe && i !== nc && /stand|wert|value|reading/i.test(h));
    if (vc < 0) for (let i = 0; i < width; i++) if (i !== dc && i !== nc && score(i, (x) => !date(x) && !isNaN(num(x))) > (vc < 0 ? 0 : score(vc, (x) => !isNaN(num(x))))) vc = i;
    if (vc < 0) return { error: "In der Datei steht keine Spalte mit Zählerständen." };
    const body = rows.filter((r) => date(r[dc] || ""));
    /* Punkt als Dezimalzeichen, wenn irgendein Wert nicht wie „1.234“ aussieht und kein Komma vorkommt */
    const vals = body.map((r) => (r[vc] || "").trim()), dot = !vals.some((v) => v.includes(",")) && vals.some((v) => v.includes(".") && !/^\d{1,3}(\.\d{3})+$/.test(v));
    const n = (s) => (dot && /^-?\d*\.?\d+$/.test(s) ? +s : num(s));
    const groups = {}; let skipped = 0;
    for (const r of body) {
      const value = n(r[vc] || ""); if (isNaN(value) || value < 0) { skipped++; continue; }
      const e = pe >= 0 && r[pe] ? n(r[pe]) : null;
      (groups[nc >= 0 ? r[nc] : ""] ||= new Map()).set(date(r[dc]), { date: date(r[dc]), value, prev_end: e === null || isNaN(e) ? null : e, note: no >= 0 ? r[no] || "" : "" });
    }
    for (const k in groups) groups[k] = [...groups[k].values()].sort((a, b) => (a.date < b.date ? -1 : 1));
    return { groups, skipped };
  }
  return { day, iso, today, monthStart, curve, at, usage, cost, rate, project, priceAt, num, date, csv };
})();
if (typeof module !== "undefined") module.exports = Calc;

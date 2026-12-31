/* Balkendiagramm als SVG. Farben kommen aus CSS-Variablen, Werte aus calc.js. */
const Charts = (() => {
  const nice = (max) => { if (max <= 0) return 1; const p = 10 ** Math.floor(Math.log10(max / 3)); return [1, 2, 2.5, 5, 10].map((x) => x * p).find((s) => max / s <= 4); };
  const bar = (x, y, w, h, round) => { const r = round ? Math.min(4, w / 2, h) : 0; return `M${x},${y + h}V${y + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${y + h}z`; };
  /* Antippen oder Überfahren zeigt die Werte, bei neuer Breite wird neu gezeichnet */
  function live(el, o, draw) {
    const show = (e) => {
      const r = e.target.closest?.(".hit"); el.querySelector(".tip")?.remove(); el.querySelectorAll(".hit.on").forEach((x) => x.classList.remove("on")); if (!r) return;
      r.classList.add("on"); const t = document.createElement("div"); t.className = "tip"; t.innerHTML = o.tip(+r.dataset.i); el.append(t);
      const x = +r.getAttribute("x") + r.getAttribute("width") / 2, m = t.offsetWidth;
      t.style.left = Math.max(0, Math.min(el.clientWidth - m, x < el.clientWidth / 2 ? x + 16 : x - m - 16)) + "px";
    };
    el.addEventListener("pointermove", show); el.addEventListener("pointerdown", show);
    el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") show({ target: el }); });
    let last = 0; new ResizeObserver(() => { if (el.clientWidth !== last) { last = el.clientWidth; draw(); } }).observe(el); draw();
  }
  /* o: labels, series[{name,color,vals}], stacked, axis(v), tip(i) → HTML (bereits escaped), alt, every */
  function bars(el, o) {
    const draw = () => {
      const W = el.clientWidth; if (!W) return;
      const H = 220, L = 46, T = 22, B = 26, n = o.labels.length, bw = (W - L) / n;
      const tops = o.labels.map((_, i) => (o.stacked ? o.series.reduce((s, x) => s + Math.max(0, x.vals[i]), 0) : Math.max(0, ...o.series.map((x) => x.vals[i]))));
      const max = Math.max(...tops), step = nice(max), hi = step * Math.max(1, Math.ceil(max / step - 1e-9)), y = (v) => T + (H - T - B) * (1 - v / hi);
      let s = "";
      for (let v = 0; v <= hi + step / 2; v += step) s += `<line class="ax" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${o.axis(v)}</text>`;
      const k = o.stacked ? 1 : o.series.length, w = Math.min(24, Math.max(2, (bw * .74 - 2 * (k - 1)) / k));
      o.labels.forEach((l, i) => {
        const cx = L + bw * (i + .5); let base = 0;
        const parts = o.series.map((x, j) => ({ ...x, j, v: Math.max(0, x.vals[i]) })).filter((x) => x.v > 0);
        parts.forEach((x, pi) => {
          const x0 = o.stacked ? cx - w / 2 : cx - (k * w + 2 * (k - 1)) / 2 + x.j * (w + 2), y1 = y(base + x.v), gap = o.stacked && base ? 2 : 0, h = Math.max(1, y(base) - y1 - gap);
          s += `<path d="${bar(x0, y1, w, h, !o.stacked || pi === parts.length - 1)}" fill="var(--${x.color})"/>`;
          if (o.stacked) base += x.v;
        });
        if (i % (o.every || 1) === 0) s += `<text x="${cx}" y="${H - 7}" text-anchor="middle">${l}</text>`;
      });
      o.labels.forEach((l, i) => { s += `<rect class="hit" data-i="${i}" x="${L + bw * i}" y="${T - 8}" width="${bw}" height="${H - T - B + 8}" rx="6"/>`; });
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${o.alt}">${s}</svg>`;
    };
    live(el, o, draw);
  }
  /* Glatte Kurve ohne Überschwingen (monotone Interpolation) */
  function curve(p) {
    if (p.length < 2) return "";
    const n = p.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    let s = `${p[0][0]},${p[0][1]}`; for (let i = 0; i < n - 1; i++) { const h = (p[i + 1][0] - p[i][0]) / 3; s += `C${p[i][0] + h},${p[i][1] + m[i] * h} ${p[i + 1][0] - h},${p[i + 1][1] - m[i + 1] * h} ${p[i + 1][0]},${p[i + 1][1]}`; }
    return s;
  }
  const parts = (v) => { const o = []; let c = []; v.forEach((x, i) => { if (x === null) { if (c.length) o.push(c); c = []; } else c.push([i, x]); }); if (c.length) o.push(c); return o; };
  /* o: labels, series[{color,dash,vals}], band{lo,hi}, ref{v,name}, axis, tip, alt */
  function lines(el, o) {
    const id = "g" + Math.random().toString(36).slice(2, 8);
    const draw = () => {
      const W = el.clientWidth; if (!W) return;
      const H = 270, L = 48, R = o.band ? 46 : 14, T = 16, B = 28, n = o.labels.length, bw = (W - L - R) / (n - 1), X = (i) => L + bw * i, bot = H - B, solo = o.series.filter((x) => !x.dash).length < 2;
      const max = Math.max(o.ref?.v || 0, 0, ...o.series.flatMap((s) => s.vals.filter((v) => v !== null))), step = nice(max || 1), hi = step * Math.max(1, Math.ceil(max / step - 1e-9)), Y = (v) => T + (bot - T) * (1 - v / hi); let s = "";
      if (o.band) {
        const k = o.band.lo.map((l, i) => (l === null ? null : [l, o.band.hi[i]])), t0 = Math.min(0, Math.floor(Math.min(...k.filter(Boolean).map((x) => x[0])) / 10) * 10), t1 = Math.max(20, Math.ceil(Math.max(...k.filter(Boolean).map((x) => x[1])) / 10) * 10), Z = (t) => T + (bot - T) * (1 - (t - t0) / (t1 - t0));
        s += `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${Z(28)}" y2="${Z(-3)}"><stop stop-color="#d8402c"/><stop offset=".55" stop-color="#8a7f9c"/><stop offset="1" stop-color="#3f87c9"/></linearGradient></defs>`;
        for (const c of parts(k)) if (c.length > 1) s += `<path class="band" fill="url(#${id})" d="M${curve(c.map(([i, x]) => [X(i), Z(x[1])]))}L${curve(c.slice().reverse().map(([i, x]) => [X(i), Z(x[0])]))}Z"/>`;
        for (let t = t0; t <= t1; t += 10) s += `<text x="${W - R + 10}" y="${Z(t) + 4}">${t} °C</text>`;
      }
      if (max) for (let v = 0; v <= hi + step / 2; v += step) s += `<line class="ax" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 9}" y="${Y(v) + 4}" text-anchor="end">${o.axis(v)}</text>`;
      else s += `<line class="ax" x1="${L}" x2="${W - R}" y1="${bot}" y2="${bot}"/>`;
      if (o.ref && max) s += `<line class="ref" x1="${L}" x2="${W - R}" y1="${Y(o.ref.v)}" y2="${Y(o.ref.v)}"/>`;
      for (const x of o.series) for (const c of parts(x.vals)) {
        const p = c.map(([i, v]) => [X(i), Y(v)]), col = `var(--${x.color})`;
        if (p.length > 1) { if (!x.dash && solo) s += `<path fill="${col}" opacity=".12" d="M${curve(p)}L${p.at(-1)[0]},${bot}L${p[0][0]},${bot}Z"/>`; s += `<path class="line${x.dash ? " dash" : ""}" stroke="${col}" d="M${curve(p)}"/>`; }
        if (!x.dash || p.length === 1) for (const [a, b] of p) s += `<circle cx="${a}" cy="${b}" r="4.5" fill="${col}" stroke="var(--bg)" stroke-width="1.5"/>`;
      }
      const ev = W < 520 ? 2 : 1; o.labels.forEach((l, i) => { if ((n - 1 - i) % ev === 0) s += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${l}</text>`; });
      o.labels.forEach((l, i) => { const a = Math.max(L, X(i) - bw / 2), b = Math.min(W - R, X(i) + bw / 2); s += `<rect class="hit" data-i="${i}" x="${a}" y="${T - 6}" width="${b - a}" height="${bot - T + 6}" rx="6"/>`; });
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${o.alt}">${s}</svg>`;
    };
    live(el, o, draw);
  }
  return { bars, lines };
})();

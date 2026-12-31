/* Balkendiagramm als SVG. Farben kommen aus CSS-Variablen, Werte aus calc.js. */
const Charts = (() => {
  const nice = (max) => { if (max <= 0) return 1; const p = 10 ** Math.floor(Math.log10(max / 3)); return [1, 2, 2.5, 5, 10].map((x) => x * p).find((s) => max / s <= 4); };
  const bar = (x, y, w, h, round) => { const r = round ? Math.min(4, w / 2, h) : 0; return `M${x},${y + h}V${y + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${y + h}z`; };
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
  return { bars };
})();

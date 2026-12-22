/* ==========================================================================
   Todorotech – Scroll-Erlebnis
   1. Farbthemen wechseln fließend von Sektion zu Sektion
   2. Ein Liniengraph im Hintergrund verwandelt sich beim Scrollen:
      chaotischer Ist-Prozess → strukturierte Stufen → Lernkurve →
      stetiges Wachstum → Ist und Soll treffen sich (Kontakt)
   3. Elemente blenden beim Scrollen ein, kleine Graphen zeichnen sich
   Keine Abhängigkeiten, kein Build-Schritt.
   ========================================================================== */
(() => {
  "use strict";

  document.documentElement.classList.remove("no-js");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Farbthemen je Sektion (Reihenfolge = Reihenfolge im HTML) ----------
     Hier lassen sich die Farben jeder Phase anpassen.                        */
  const THEMES = [
    { // 01 Hero – hell
      bg: "#F7F6F2", fg: "#0F172A", muted: "#475569", card: "#FFFFFF", line: "rgba(15,23,42,.12)",
      accent: "#E11D48", onAccent: "#FFFFFF", mark: "#E11D48", chart: 0.95, fade: 0.85
    },
    { // 02 Leistungen – Navy
      bg: "#0B1120", fg: "#F1F5F9", muted: "#94A3B8", card: "#111A2E", line: "rgba(241,245,249,.12)",
      accent: "#FB3B63", onAccent: "#FFFFFF", mark: "#FB3B63", chart: 0.55, fade: 0.55
    },
    { // 03 Workshops – dunkles Weinrot
      bg: "#17090F", fg: "#FFF1F2", muted: "#D9A9B6", card: "#22101A", line: "rgba(255,241,242,.13)",
      accent: "#FF4D6D", onAccent: "#17090F", mark: "#FF4D6D", chart: 0.55, fade: 0.55
    },
    { // 04 Wissen – kühles Hellgrau
      bg: "#EEF2F7", fg: "#0F172A", muted: "#475569", card: "#FFFFFF", line: "rgba(15,23,42,.12)",
      accent: "#E11D48", onAccent: "#FFFFFF", mark: "#E11D48", chart: 0.5, fade: 0.5
    },
    { // 05 Kooperationen – tiefes Petrol
      bg: "#06201F", fg: "#ECFDF5", muted: "#9CC9BF", card: "#0B2D2B", line: "rgba(236,253,245,.13)",
      accent: "#FB3B63", onAccent: "#FFFFFF", mark: "#2DD4BF", chart: 0.5, fade: 0.5
    },
    { // 06 Über mich – warmes Papier
      bg: "#F3EFE7", fg: "#1C1917", muted: "#57534E", card: "#FFFFFF", line: "rgba(28,25,23,.12)",
      accent: "#E11D48", onAccent: "#FFFFFF", mark: "#E11D48", chart: 0.5, fade: 0.2
    },
    { // 07 Kontakt – Markenrot
      bg: "#E11D48", fg: "#FFFFFF", muted: "#FFE4E6", card: "#BE123C", line: "rgba(255,255,255,.3)",
      accent: "#0F172A", onAccent: "#FFFFFF", mark: "#0F172A", chart: 0.75, fade: 0.35
    }
  ];

  /* ---------- Farb-Helfer ---------- */
  const parse = (c) => {
    if (c.startsWith("#")) {
      const n = parseInt(c.slice(1), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
    }
    const m = c.match(/[\d.]+/g).map(Number);
    return [m[0], m[1], m[2], m[3] ?? 1];
  };
  const PARSED = THEMES.map((t) => {
    const o = {};
    for (const k in t) o[k] = typeof t[k] === "string" ? parse(t[k]) : t[k];
    return o;
  });
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (a, b, t) => [0, 1, 2, 3].map((i) => lerp(a[i], b[i], t));
  const css = (c, alpha = 1) =>
    `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${(c[3] * alpha).toFixed(3)})`;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

  /* ---------- Rauschen für den "chaotischen" Ist-Prozess ---------- */
  const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  const noise = (x) => {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return lerp(hash(i), hash(i + 1), u);
  };

  /* ---------- Formen des Graphen je Phase: y in 0..1 (1 = oben) ---------- */
  const stairs = (x, n) => {
    const k = x * n, i = Math.floor(k), f = k - i;
    return (i + smooth(0.55, 0.95, f)) / n;
  };
  const SHAPES = [
    (x, t) => 0.46 + 0.22 * noise(x * 6 + t * 0.25) + 0.09 * noise(x * 23 - t * 0.6),          // Chaos
    (x, t) => 0.2 + 0.55 * stairs(x, 4) + 0.025 * noise(x * 12 + t * 0.3),                     // Stufen
    (x, t) => 0.16 + 0.64 / (1 + Math.exp(-11 * (x - 0.48))) + 0.015 * noise(x * 9 + t * 0.4), // Lernkurve
    (x, t) => 0.2 + 0.68 * Math.pow(x, 1.6) + 0.13 * Math.sin(x * 15 + t * 0.6) * Math.pow(1 - x, 1.3), // Wissen: Schwingung beruhigt sich
    (x, t) => 0.22 + 0.52 * x + 0.035 * Math.sin(x * 11 + t * 0.9),                            // Wachstum
    (x)    => 0.2 + 0.68 * Math.pow(x, 1.6)                                                    // Ziel
  ];
  const SOLL = (x) => 0.2 + 0.68 * Math.pow(x, 1.6);

  /* ---------- Elemente ---------- */
  const root = document.documentElement;
  const sections = [...document.querySelectorAll("main > section")];
  const navLinks = [...document.querySelectorAll(".nav a[href^='#']")];
  const hudNum = document.querySelector("[data-hud-num]");
  const hudLabel = document.querySelector("[data-hud-label]");
  const hudBar = document.querySelector("[data-hud-bar]");
  const hud = document.querySelector(".hud");
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  const canvas = document.getElementById("flow");
  const ctx = canvas.getContext("2d");

  let tops = [], W = 0, H = 0, dpr = 1, docH = 0;
  let themeP = 0, chartP = 0; // jeweils 0 … Anzahl Sektionen − 1

  const measure = () => {
    tops = sections.map((s) => s.getBoundingClientRect().top + window.scrollY);
    docH = document.documentElement.scrollHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
  };

  /* Für jede Sektionsgrenze: Wie weit ist die nächste Sektion schon im Bild?
     Farben wechseln, während ihre Oberkante von 85 % auf 25 % der Fensterhöhe wandert,
     der Graph verwandelt sich über eine volle Fensterhöhe.                     */
  const computeProgress = () => {
    const y = window.scrollY;
    let tp = 0, cp = 0;
    for (let b = 1; b < tops.length; b++) {
      tp += smooth(0, 1, (y + H * 0.85 - tops[b]) / (H * 0.6));
      cp += smooth(0, 1, (y + H - tops[b]) / H);
    }
    themeP = tp; chartP = cp;
  };

  /* ---------- Theme anwenden ---------- */
  let current = null, lastPhase = -1;
  const applyTheme = () => {
    const i = Math.min(Math.floor(themeP), PARSED.length - 1), t = themeP - i;
    const a = PARSED[i], b = PARSED[Math.min(i + 1, PARSED.length - 1)];
    const th = {};
    for (const k in a) th[k] = Array.isArray(a[k]) ? mix(a[k], b[k], t) : lerp(a[k], b[k], t);
    current = th;

    const s = root.style;
    s.setProperty("--bg", css(th.bg));
    s.setProperty("--fg", css(th.fg));
    s.setProperty("--muted", css(th.muted));
    s.setProperty("--card", css(th.card));
    s.setProperty("--line", css(th.line));
    s.setProperty("--accent", css(th.accent));
    s.setProperty("--on-accent", css(th.onAccent));
    s.setProperty("--mark", css(th.mark));

    const phase = Math.min(Math.round(themeP), sections.length - 1);
    if (phase !== lastPhase) {
      lastPhase = phase;
      if (hudNum) hudNum.textContent = String(phase + 1).padStart(2, "0");
      if (hudLabel) hudLabel.textContent = sections[phase]?.dataset.phase || "";
      const id = sections[phase]?.id;
      navLinks.forEach((l) => l.classList.toggle("is-active", l.getAttribute("href") === "#" + id));
      if (metaTheme) metaTheme.setAttribute("content", THEMES[phase].bg);
    }
    if (hudBar) hudBar.style.width = (chartP / (sections.length - 1)) * 100 + "%";
    if (hud) hud.classList.toggle("is-hidden", window.scrollY + H > docH - 140);
  };

  /* ---------- Graph zeichnen ---------- */
  const N = 160;
  const ist = new Float32Array(N + 1);

  const draw = (time) => {
    const t = reduceMotion ? 0 : time / 1000;
    const th = current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const alpha = th.chart * (W < 760 ? 0.7 : 1);
    ctx.globalAlpha = alpha;

    const i = Math.min(Math.floor(chartP), SHAPES.length - 1), g = chartP - i;
    const fA = SHAPES[i], fB = SHAPES[Math.min(i + 1, SHAPES.length - 1)];

    const top = H * (W < 760 ? 0.3 : 0.16), bottom = H * 0.9;
    const X = (x) => x * W;
    const Y = (y) => bottom - y * (bottom - top);

    // Raster
    ctx.strokeStyle = css(th.fg, 0.06);
    ctx.lineWidth = 1;
    ctx.beginPath();
    const cols = W < 760 ? 6 : 12;
    for (let c = 1; c < cols; c++) { const x = Math.round((W / cols) * c) + 0.5; ctx.moveTo(x, top - 40); ctx.lineTo(x, bottom); }
    for (let r = 0; r <= 5; r++) { const y = Math.round(lerp(bottom, top, r / 5)) + 0.5; ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    // Werte berechnen
    for (let k = 0; k <= N; k++) {
      const x = k / N;
      ist[k] = lerp(fA(x, t), fB(x, t), g);
    }

    // Fläche zwischen Ist und Soll (= "Ineffizienz")
    ctx.beginPath();
    for (let k = 0; k <= N; k++) { const x = k / N; k ? ctx.lineTo(X(x), Y(ist[k])) : ctx.moveTo(X(x), Y(ist[k])); }
    for (let k = N; k >= 0; k--) { const x = k / N; ctx.lineTo(X(x), Y(SOLL(x))); }
    ctx.closePath();
    ctx.fillStyle = css(th.accent, 0.1);
    ctx.fill();

    // Soll-Linie (gestrichelt)
    ctx.beginPath();
    for (let k = 0; k <= N; k++) { const x = k / N; k ? ctx.lineTo(X(x), Y(SOLL(x))) : ctx.moveTo(X(x), Y(SOLL(x))); }
    ctx.setLineDash([6, 7]);
    ctx.strokeStyle = css(th.fg, 0.55);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // Ist-Linie
    ctx.beginPath();
    for (let k = 0; k <= N; k++) { const x = k / N; k ? ctx.lineTo(X(x), Y(ist[k])) : ctx.moveTo(X(x), Y(ist[k])); }
    ctx.strokeStyle = css(th.accent);
    ctx.lineWidth = 2.6;
    ctx.lineJoin = "round";
    ctx.stroke();

    // Prozessknoten (in der Phase "Modellierung" sichtbar)
    const nodeW = i === 0 ? g : i === 1 ? 1 - g : 0;
    if (nodeW > 0.01) {
      [0.25, 0.5, 0.75].forEach((x, n) => {
        const k = Math.round(x * N), px = X(x), py = Y(ist[k]);
        ctx.globalAlpha = alpha * nodeW;
        ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fillStyle = css(th.bg); ctx.fill();
        ctx.lineWidth = 2.4; ctx.strokeStyle = css(th.accent); ctx.stroke();
        ctx.fillStyle = css(th.fg, 0.7);
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillText("0" + (n + 1), px - 8, py - 16);
      });
      ctx.globalAlpha = alpha;
    }

    // Cursor: folgt dem Scroll-Fortschritt
    const cx = clamp(chartP / (sections.length - 1), 0.02, 0.98);
    const kc = Math.round(cx * N), px = X(cx), py = Y(ist[kc]), sy = Y(SOLL(cx));
    ctx.strokeStyle = css(th.fg, 0.25); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px + 0.5, top - 40); ctx.lineTo(px + 0.5, bottom); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, sy);
    ctx.strokeStyle = css(th.accent, 0.9); ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fillStyle = css(th.accent); ctx.fill();
    ctx.beginPath(); ctx.arc(px, sy, 3.5, 0, Math.PI * 2); ctx.fillStyle = css(th.fg); ctx.fill();

    const delta = Math.abs(ist[kc] - SOLL(cx)) * 100;
    ctx.font = "500 11px 'JetBrains Mono', monospace";
    ctx.fillStyle = css(th.fg, 0.75);
    const label = "Δ Ist/Soll " + delta.toFixed(1);
    const lx = px + 12 + ctx.measureText(label).width > W ? px - 12 - ctx.measureText(label).width : px + 12;
    ctx.fillText(label, lx, Math.min(py, sy) - 10);

    // Linke Seite ausblenden, damit Text lesbar bleibt
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-out";
    const fw = W < 760 ? W : W * 0.62;
    const grad = ctx.createLinearGradient(0, 0, fw, 0);
    grad.addColorStop(0, `rgba(0,0,0,${th.fade})`);
    grad.addColorStop(W < 760 ? 1 : 0.55, `rgba(0,0,0,${th.fade * 0.6})`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fw, H);
    ctx.globalCompositeOperation = "source-over";
  };

  /* ---------- Schleife ---------- */
  let ticking = false;
  const update = (time = performance.now()) => {
    computeProgress();
    applyTheme();
    draw(time);
  };
  const loop = (time) => { update(time); requestAnimationFrame(loop); };

  measure();
  update();
  if (reduceMotion) {
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { update(); ticking = false; });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
  } else {
    requestAnimationFrame(loop);
  }
  window.addEventListener("resize", () => { measure(); update(); });
  window.addEventListener("load", () => { measure(); update(); });
  if (document.fonts?.ready) document.fonts.ready.then(() => { measure(); update(); });

  /* ---------- Einblenden beim Scrollen ---------- */
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
      }, { threshold: 0.18, rootMargin: "0px 0px -6% 0px" })
    : null;
  document.querySelectorAll(".reveal").forEach((el) => (io ? io.observe(el) : el.classList.add("is-in")));

  /* ---------- Mobiles Menü ---------- */
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("nav");
  if (toggle && nav) {
    const set = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Menü schließen" : "Menü öffnen");
      nav.classList.toggle("is-open", open);
    };
    toggle.addEventListener("click", () => set(toggle.getAttribute("aria-expanded") !== "true"));
    nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => set(false)));
  }

  /* ---------- Jahr im Footer ---------- */
  const y = document.querySelector("[data-year]");
  if (y) y.textContent = new Date().getFullYear();
})();

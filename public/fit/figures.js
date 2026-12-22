/* Todorotech Fit – animierte Übungsfiguren (Strichfigur, Seiten- oder Frontansicht)
   Jede Übung hat 2–3 Posen; die Figur bewegt sich per SVG-Animation zwischen ihnen. */
(() => {
  const F = window.FIT || (window.FIT = {});
  const T = 46, NECK = 6, R = 10, UA = 24, FA = 22, TH = 30, SH = 30, FLOOR = 153;
  const rad = (a) => (a * Math.PI) / 180;
  const add = (p, a, L) => [p[0] + L * Math.sin(rad(a)), p[1] + L * Math.cos(rad(a))];
  const r1 = (v) => Math.round(v * 10) / 10;

  /* Pose → Gelenkpunkte (Seitenansicht, Blick nach rechts).
     Winkel der Gliedmaßen absolut: 0 = nach unten, 90 = nach vorn, 180 = nach oben, -90 = nach hinten.
     t = Oberkörper: 0 = aufrecht, 90 = nach vorn waagerecht, -90 = nach hinten waagerecht. */
  function side(p) {
    const u = [Math.sin(rad(p.t || 0)), -Math.cos(rad(p.t || 0))];
    const hip = p.neck ? [p.neck[0] - T * u[0], p.neck[1] - T * u[1]] : p.hip;
    const neck = p.neck || [hip[0] + T * u[0], hip[1] + T * u[1]];
    const sh = [hip[0] + 0.9 * T * u[0], hip[1] + 0.9 * T * u[1]];
    const h = p.head || [0, 0], head = [neck[0] + (NECK + R) * u[0] + h[0], neck[1] + (NECK + R) * u[1] + h[1]];
    const arm = (a) => { const e = add(sh, a[0], UA); return [e, add(e, a[1], FA)]; };
    const leg = (l) => { const k = add(hip, l[0], TH); return [k, add(k, l[1], SH)]; };
    const [eN, hN] = arm(p.aN || [5, 5]), [eF, hF] = arm(p.aF || p.aN || [-5, -5]);
    const [kN, fN] = leg(p.lN || [3, 0]), [kF, fF] = leg(p.lF || p.lN || [-3, 0]);
    // Wirbelsäule als Kurve: Kontrollpunkt senkrecht zur Rumpfachse verschoben
    const mid = [(hip[0] + neck[0]) / 2, (hip[1] + neck[1]) / 2], c = p.curve || 0, nrm = [u[1], -u[0]];
    const ctrl = [mid[0] + nrm[0] * c, mid[1] + nrm[1] * c];
    return { hip, neck, sh, head, eN, hN, eF, hF, kN, fN, kF, fF, ctrl, glow: p.glow };
  }
  // Frontansicht: Winkel je Seite von unten gemessen, positiv = nach außen
  function front(p) {
    const cx = 100, hy = p.hy || 96, neck = [cx, hy - T], head = [cx, hy - T - NECK - R];
    const sL = [cx - 14, hy - T + 5], sR = [cx + 14, hy - T + 5];
    const arm = (s, a, dir) => { const e = [s[0] + dir * UA * Math.sin(rad(a[0])), s[1] + UA * Math.cos(rad(a[0]))]; return [e, [e[0] + dir * FA * Math.sin(rad(a[1])), e[1] + FA * Math.cos(rad(a[1]))]]; };
    const [eL, hL] = arm(sL, p.aL, -1), [eR, hR] = arm(sR, p.aR || p.aL, 1);
    const hipL = [cx - 8, hy], hipR = [cx + 8, hy];
    return { neck, head, sL, sR, eL, hL, eR, hR, hipL, hipR, kL: [cx - 10, hy + TH], fL: [cx - 11, hy + TH + SH], kR: [cx + 10, hy + TH], fR: [cx + 11, hy + TH + SH], hip: [cx, hy], glow: p.glow };
  }

  const base = {
    stand: { hip: [100, 92], t: 0, aN: [6, 4], aF: [-6, -4], lN: [3, 0], lF: [-3, 0] },
    sit: { hip: [94, 123], t: 0, aN: [15, 80], aF: [10, 80], lN: [90, 0], lF: [88, 2] },
    quad: { hip: [108, 123], t: 68, aN: [10, 0], aF: [6, 0], lN: [0, -90], lF: [-2, -90] },
    supine: { neck: [64, 146], t: -90, aN: [90, 90], aF: [92, 92], lN: [145, 15], lF: [142, 18] },
  };
  const P = (b, o) => ({ ...base[b], ...o });

  // Übungen: Posen, Requisiten, betonte Stelle (glow), Dauer einer Bewegung
  const EX = {
    chin: { props: ["chair"], dur: 3, poses: [P("sit", { head: [6, 2], glow: "neck" }), P("sit", { head: [-4, 0], glow: "neck" })] },
    scap: { props: ["chair"], dur: 3, poses: [P("sit", { t: 4, aN: [22, 75], aF: [18, 75], glow: "sh" }), P("sit", { t: -4, aN: [-35, 40], aF: [-40, 40], glow: "sh" })] },
    chest: { front: true, dur: 4, poses: [{ aL: [150, 260], glow: "sh" }, { aL: [95, 233], glow: "sh" }] },
    seatrot: { props: ["chair", "turn"], dur: 4, poses: [P("sit", { aN: [40, 110], aF: [35, 115], glow: "mid" }), P("sit", { aN: [40, 110], aF: [-35, 60], glow: "mid" })] },
    standhip: { dur: 4, poses: [{ hip: [100, 106], t: 0, aN: [10, 5], aF: [-5, 0], lN: [55, -5], lF: [-35, -42], glow: "hip" }, { hip: [106, 108], t: -3, aN: [175, 180], aF: [170, 178], lN: [62, -10], lF: [-42, -48], glow: "hip" }] },
    reach: { dur: 3, poses: [P("stand", { glow: "sh" }), P("stand", { t: -3, aN: [178, 180], aF: [172, 178], glow: "sh" })] },
    kneelhip: { props: ["mat"], dur: 4, poses: [{ hip: [100, 120], t: 0, aN: [10, 5], aF: [-5, 0], lN: [90, 0], lF: [-25, -90], glow: "hip" }, { hip: [106, 122], t: -4, aN: [176, 180], aF: [170, 178], lN: [100, -10], lF: [-35, -90], glow: "hip" }] },
    ninety: { props: ["mat"], dur: 4, poses: [{ hip: [95, 146], t: -10, aN: [-30, -10], aF: [-35, -10], lN: [115, -48], lF: [112, -45], glow: "hip" }, { hip: [95, 146], t: -10, aN: [-30, -10], aF: [-35, -10], lN: [100, -75], lF: [97, -72], glow: "hip" }] },
    pigeon: { props: ["mat"], dur: 5, poses: [{ hip: [100, 138], t: 0, aN: [15, 0], aF: [10, 0], lN: [64, -86], lF: [-76, -90], glow: "hip" }, { hip: [100, 138], t: 65, aN: [95, 95], aF: [92, 92], lN: [64, -86], lF: [-76, -90], glow: "hip" }] },
    frog: { props: ["mat"], dur: 4, poses: [P("quad", { glow: "hip" }), P("quad", { hip: [96, 130], t: 62, aN: [30, 10], aF: [26, 10], glow: "hip" })] },
    squat: { dur: 3, poses: [{ hip: [100, 132], t: 25, aN: [40, 100], aF: [36, 100], lN: [75, -15], lF: [72, -13], glow: "hip" }, { hip: [100, 137], t: 18, aN: [45, 100], aF: [40, 100], lN: [80, -28], lF: [77, -26], glow: "hip" }] },
    bridge: { props: ["mat"], dur: 3, poses: [P("supine", { glow: "hip" }), P("supine", { t: -67, lN: [100, -5], lF: [98, -3], glow: "hip" })] },
    butterfly: { props: ["mat"], dur: 3, poses: [{ hip: [95, 146], t: 0, aN: [30, 20], aF: [26, 20], lN: [120, -36], lF: [118, -34], glow: "hip" }, { hip: [95, 146], t: 4, aN: [34, 24], aF: [30, 24], lN: [100, -70], lF: [98, -68], glow: "hip" }] },
    wallangel: { front: true, props: ["wall"], dur: 4, poses: [{ aL: [115, 178], glow: "sh" }, { aL: [158, 168], glow: "sh" }] },
    ytw: { front: true, props: ["mat-front"], dur: 6, poses: [{ aL: [150, 152], glow: "sh" }, { aL: [90, 90], glow: "sh" }, { aL: [118, 178], glow: "sh" }] },
    deadbug: { props: ["mat"], dur: 4, poses: [P("supine", { aN: [180, 180], aF: [178, 178], lN: [180, 90], lF: [178, 90], glow: "mid" }), P("supine", { aN: [-95, -95], aF: [178, 178], lN: [180, 90], lF: [95, 90], glow: "mid" })] },
    birddog: { props: ["mat"], dur: 4, poses: [P("quad", { glow: "mid" }), P("quad", { aN: [100, 95], lF: [-95, -92], glow: "mid" })] },
    plank: { props: ["mat"], dur: 3, poses: [{ hip: [110, 138], t: -78, aN: [0, 90], aF: [2, 90], lN: [78, 78], lF: [79, 79], glow: "mid" }, { hip: [110, 136], t: -79, aN: [0, 90], aF: [2, 90], lN: [79, 78], lF: [80, 79], glow: "mid" }] },
    catcow: { props: ["mat"], dur: 4, poses: [P("quad", { curve: -10, head: [-2, 8], glow: "mid" }), P("quad", { curve: 9, head: [2, -6], glow: "mid" })] },
    needle: { props: ["mat"], dur: 4, poses: [P("quad", { aN: [178, 180], glow: "sh" }), P("quad", { t: 62, aN: [-60, -85], head: [0, 6], glow: "sh" })] },
    openbook: { props: ["mat"], dur: 4, poses: [P("supine", { aN: [178, 178], aF: [176, 176], lN: [150, 40], lF: [148, 42], glow: "sh" }), P("supine", { aN: [-100, -100], aF: [176, 176], lN: [150, 40], lF: [148, 42], glow: "sh" })] },
    child: { props: ["mat"], dur: 5, poses: [{ hip: [92, 138], t: 95, aN: [90, 90], aF: [88, 90], lN: [68, -90], lF: [66, -90], glow: "mid" }, { hip: [94, 136], t: 92, aN: [90, 90], aF: [88, 90], lN: [70, -90], lF: [68, -90], glow: "mid" }] },
    chairext: { props: ["chair-low"], dur: 4, poses: [P("sit", { aN: [150, -100], aF: [145, -100], glow: "sh" }), P("sit", { t: -24, aN: [190, 120], aF: [185, 120], glow: "sh" })] },
  };

  const props = (list) => (list || []).map((p) => ({
    chair: `<path d="M78 127H120M80 127V153M118 127V153M78 127V86" class="fx-prop"/>`,
    "chair-low": `<path d="M78 127H120M80 127V153M118 127V153M78 127V104" class="fx-prop"/>`,
    wall: `<rect x="62" y="8" width="76" height="146" rx="4" class="fx-wall"/>`,
    mat: `<rect x="14" y="${FLOOR - 2}" width="172" height="5" rx="2.5" class="fx-mat"/>`,
    "mat-front": `<rect x="58" y="10" width="84" height="146" rx="10" class="fx-wall"/>`,
    turn: `<path d="M74 82a26 10 0 1 0 52 0" class="fx-arrow" marker-end="url(#fxArr)"/>`,
  }[p] || "")).join("");

  function render(key, { size = 160, anim = true } = {}) {
    const ex = EX[key]; if (!ex) return "";
    const fr = ex.poses.map((p) => (ex.front ? front(p) : side(p)));
    const seq = [...fr, fr[0]], kt = seq.map((_, i) => r1(i / (seq.length - 1))).join(";"), dur = `${ex.dur || 3}s`;
    const A = (get) => anim && fr.length > 1 ? seq.map(get).join(";") : null;
    const an = (attr, get) => { const v = A(get); return v ? `<animate attributeName="${attr}" values="${v}" keyTimes="${kt}" dur="${dur}" repeatCount="indefinite" calcMode="spline" keySplines="${seq.slice(1).map(() => ".45 0 .55 1").join(";")}"/>` : ""; };
    const line = (a, b, cls) => { const f = fr[0]; return `<line x1="${r1(f[a][0])}" y1="${r1(f[a][1])}" x2="${r1(f[b][0])}" y2="${r1(f[b][1])}" class="${cls}">${an("x1", (q) => r1(q[a][0]))}${an("y1", (q) => r1(q[a][1]))}${an("x2", (q) => r1(q[b][0]))}${an("y2", (q) => r1(q[b][1]))}</line>`; };
    const poly = (pts, cls) => pts.slice(1).map((p, i) => line(pts[i], p, cls)).join("");
    const gp = (q) => { const g = q.glow; if (!g) return null; if (g === "mid") return ex.front ? [100, (q.neck[1] + q.hip[1]) / 2] : [(q.hip[0] + q.neck[0]) / 2, (q.hip[1] + q.neck[1]) / 2]; if (g === "sh" && ex.front) return [100, q.sL[1]]; return q[g] || q.hip; };
    const g0 = gp(fr[0]);
    const glow = g0 ? `<circle r="17" cx="${r1(g0[0])}" cy="${r1(g0[1])}" class="fx-glow">${an("cx", (q) => r1(gp(q)[0]))}${an("cy", (q) => r1(gp(q)[1]))}</circle>` : "";
    const head = `<circle r="${R}" cx="${r1(fr[0].head[0])}" cy="${r1(fr[0].head[1])}" class="fx-head">${an("cx", (q) => r1(q.head[0]))}${an("cy", (q) => r1(q.head[1]))}</circle>`;
    let body;
    if (ex.front) {
      body = poly(["hipL", "kL", "fL"], "fx-limb") + poly(["hipR", "kR", "fR"], "fx-limb") + line("hipL", "hipR", "fx-limb") + line("neck", "hip", "fx-torso") + line("sL", "sR", "fx-limb")
        + poly(["sL", "eL", "hL"], "fx-limb") + poly(["sR", "eR", "hR"], "fx-limb") + head;
    } else {
      const torso = (q) => `M${r1(q.hip[0])} ${r1(q.hip[1])}Q${r1(q.ctrl[0])} ${r1(q.ctrl[1])} ${r1(q.neck[0])} ${r1(q.neck[1])}`;
      body = poly(["sh", "eF", "hF"], "fx-limb fx-far") + poly(["hip", "kF", "fF"], "fx-limb fx-far")
        + `<path d="${torso(fr[0])}" class="fx-torso">${an("d", torso)}</path>` + poly(["hip", "kN", "fN"], "fx-limb") + poly(["sh", "eN", "hN"], "fx-limb") + head;
    }
    return `<svg viewBox="0 0 200 160" width="${size}" height="${size * 0.8}" class="fx" role="img" aria-label="Bewegungsablauf">
      <defs><marker id="fxArr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" class="fx-arrowhead"/></marker></defs>
      ${props(ex.props)}${ex.front ? "" : `<line x1="8" y1="${FLOOR + 2}" x2="192" y2="${FLOOR + 2}" class="fx-floor"/>`}${glow}${body}</svg>`;
  }
  F.exFig = render; F.EX_POSES = EX;
})();

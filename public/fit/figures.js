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
    // Anker: stehende Übungen hängen am Fuß, Klimmzüge und Dips an der Hand – so rutscht nichts
    if (p.foot) { const k = add(p.foot, 0, 0), l = p.lN || [3, 0], v = add(add([0, 0], l[0], TH), l[1], SH); p = { ...p, hip: [k[0] - v[0], k[1] - v[1]] }; }
    if (p.hand) { const v = add(add([0, 0], p.aN[0], UA), p.aN[1], FA); p = { ...p, hip: [p.hand[0] - v[0] - 0.9 * T * u[0], p.hand[1] - v[1] - 0.9 * T * u[1]] }; }
    const hip = p.neck ? [p.neck[0] - T * u[0], p.neck[1] - T * u[1]] : p.hip;
    const neck = p.neck || [hip[0] + T * u[0], hip[1] + T * u[1]];
    const sh = [hip[0] + 0.9 * T * u[0], hip[1] + 0.9 * T * u[1] - (p.shrug || 0)];
    const h = p.head || [0, 0], head = [neck[0] + (NECK + R) * u[0] + h[0], neck[1] + (NECK + R) * u[1] + h[1]];
    const arm = (a) => { const e = add(sh, a[0], UA); return [e, add(e, a[1], FA)]; };
    const leg = (l) => { const k = add(hip, l[0], TH); return [k, add(k, l[1], SH)]; };
    const [eN, hN] = arm(p.aN || [5, 5]), [eF, hF] = arm(p.aF || p.aN || [-5, -5]);
    const [kN, fN] = leg(p.lN || [3, 0]), [kF, fF] = leg(p.lF || p.lN || [-3, 0]);
    // Wirbelsäule als Kurve: Kontrollpunkt senkrecht zur Rumpfachse verschoben
    const mid = [(hip[0] + neck[0]) / 2, (hip[1] + neck[1]) / 2], c = p.curve || 0, nrm = [u[1], -u[0]];
    const ctrl = [mid[0] + nrm[0] * c, mid[1] + nrm[1] * c];
    return { hip, neck, sh, head, eN, hN, eF, hF, kN, fN, kF, fF, ctrl, glow: p.glow, nose: p.nose == null ? null : add(head, p.nose, p.noseL ?? R + 5) };
  }
  // Frontansicht: Winkel je Seite von unten gemessen, positiv = nach außen
  function front(p) {
    const cx = 100, hy = p.hy || 96, neck = [cx, hy - T], head = [cx, hy - T - NECK - R];
    const sL = [cx - 14, hy - T + 5], sR = [cx + 14, hy - T + 5];
    const arm = (s, a, dir) => { const e = [s[0] + dir * UA * Math.sin(rad(a[0])), s[1] + UA * Math.cos(rad(a[0]))]; return [e, [e[0] + dir * FA * Math.sin(rad(a[1])), e[1] + FA * Math.cos(rad(a[1]))]]; };
    const [eL, hL] = arm(sL, p.aL, -1), [eR, hR] = arm(sR, p.aR || p.aL, 1);
    const hipL = [cx - 8, hy], hipR = [cx + 8, hy];
    const leg = (h, l, dir) => { const k = [h[0] + dir * TH * Math.sin(rad(l[0])), h[1] + TH * Math.cos(rad(l[0]))]; return [k, [k[0] + dir * SH * Math.sin(rad(l[1])), k[1] + SH * Math.cos(rad(l[1]))]]; };
    const [kL, fL] = leg(hipL, p.lL || [4, 2], -1), [kR, fR] = leg(hipR, p.lR || [4, 2], 1);
    return { neck, head, sL, sR, eL, hL, eR, hR, hipL, hipR, kL, fL, kR, fR, hip: [cx, hy], glow: p.glow };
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
    bridge: { props: ["mat"], dur: 3, poses: [P("supine", { glow: "hip" }), P("supine", { t: -112, lN: [100, -5], lF: [98, -3], glow: "hip" })] },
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
    // Nacken: „nose“ zeigt die Blickrichtung (Winkel wie bei den Gliedmaßen)
    nchin: { props: ["chair"], dur: 7, poses: [P("sit", { head: [6, 2], nose: 90, glow: "neck" }), P("sit", { head: [-4, 0], nose: 90, glow: "neck" })] },
    nnod: { props: ["mat"], dur: 8, poses: [P("supine", { head: [0, -4], nose: 184, glow: "neck" }), P("supine", { head: [0, -4], nose: 156, glow: "neck" })] },
    niso: { props: ["chair"], dur: 7, poses: [P("sit", { aN: [98, 192], nose: 90, glow: "neck" }), P("sit", { aN: [105, 208], nose: 90, glow: "neck" })] },
    nrot: { props: ["chair", "turn-head"], dur: 8, poses: [P("sit", { nose: 90, noseL: 15, glow: "neck" }), P("sit", { nose: 90, noseL: -15, glow: "neck" })] },
  };
  EX.nscap = { ...EX.scap, dur: 5 }; EX.next = { props: ["chair-low"], dur: 6, poses: [P("sit", { aN: [150, -100], aF: [145, -100], glow: "sh" }), P("sit", { t: -16, aN: [166, -84], aF: [161, -84], glow: "sh" })] }; // Hände bleiben am Kopf

  /* ---------- Kraftübungen (Schlüssel = Übung im Kraft-Logger) ----------
     gear: Gerät, das einem Gelenk folgt – bar (Langhantel von der Seite), db, kb, plate, roll, wheel, pad, link (Stange, Frontansicht), cable (Seil vom festen Punkt) */
  const FT = [96, 152], ST = (o) => ({ foot: FT, t: 0, lN: [3, -2], lF: [-4, -6], aN: [5, 5], ...o });
  const LIE = (o) => ({ hip: [112, 114], t: -90, lN: [75, 5], lF: [72, 8], aN: [180, 180], ...o });
  const SIT = (o) => ({ hip: [90, 120], t: 0, lN: [90, 0], lF: [88, 2], aN: [10, 80], ...o });
  const HANG = (o) => ({ hand: [100, 6], t: 0, aN: [180, 180], lN: [8, -35], lF: [4, -40], ...o });
  const BENT = (o) => ST({ t: 62, lN: [22, -14], lF: [18, -18], aN: [0, 0], ...o });
  const DB = [{ g: "db", at: "hN" }], BAR = [{ g: "bar", at: "hN" }], NECKBAR = [{ g: "bar", at: "neck" }], DB2 = [{ g: "db", at: "hL" }, { g: "db", at: "hR" }];
  const cable = (x, y, end = "db") => [{ g: "cable", from: [x, y], at: "hN" }, { g: end, at: "hN" }];
  const turn = (a, d) => [a[0] - d, a[1] - d], HB = [-25, 150]; // Hände an der Stange im Nacken, mitgedreht mit dem Oberkörper
  const SQ = (gear, t = 38) => ({ gear, poses: [ST({ t: 4, aN: turn(HB, 4) }), ST({ t, lN: [88, -22], lF: [85, -20], aN: turn(HB, t) })] });
  const RACK = [80, 192], CURL = (gear, extra = {}) => ({ gear, poses: [ST({ aN: [2, 8] }), ST({ aN: [12, 150] })], ...extra });
  const PRESS = (gear, low = [70, 180]) => ({ gear, props: ["bench"], poses: [LIE({ aN: low }), LIE({})] });
  const INC = (gear) => ({ gear, props: ["incline"], poses: [{ hip: [106, 122], t: -48, lN: [86, 0], lF: [83, 3], aN: [62, 180] }, { hip: [106, 122], t: -48, lN: [86, 0], lF: [83, 3], aN: [176, 180] }] });
  const ROW = (gear, extra = {}) => ({ gear, poses: [BENT({}), BENT({ aN: [-68, 8] })], ...extra });
  const PULL = { props: ["hbar"], poses: [HANG({}), HANG({ aN: [72, 190], t: -6 })] };
  const DEAD = ST({ t: 62, lN: [55, -20], lF: [52, -18], aN: [-14, -14] });
  const GYM = {
    bench: PRESS(BAR), db_bench: PRESS(DB), cgbp: PRESS(BAR, [52, 180]), incline_db: INC(DB), incline_bb: INC(BAR),
    flys: { front: true, gear: DB2, poses: [{ aL: [92, 100] }, { aL: [42, -62] }] }, cable_cross: { front: true, gear: DB2, poses: [{ aL: [112, 118] }, { aL: [28, -28] }] },
    chest_press: { gear: DB, props: ["seat"], poses: [SIT({ aN: [-28, 92] }), SIT({ aN: [88, 90] })] },
    pushup_w: { gear: [{ g: "plate", at: "mid" }], poses: [{ foot: [34, 150], t: 65, lN: [-65, -65], aN: [0, 0] }, { foot: [34, 150], t: 81, lN: [-81, -81], aN: [-100, 30] }] },
    dips: { props: ["dipbar"], poses: [{ hand: [100, 86], t: 6, aN: [0, 0], lN: [10, -70], lF: [6, -74] }, { hand: [100, 86], t: 16, aN: [-68, 22], lN: [14, -66], lF: [10, -70] }] },
    ohp: { gear: BAR, poses: [ST({ aN: [28, 172] }), ST({ aN: [178, 180] })] }, db_press: { front: true, gear: DB2, poses: [{ aL: [80, 178] }, { aL: [162, 176] }] },
    arnold: { front: true, gear: DB2, poses: [{ aL: [14, 176] }, { aL: [80, 178] }, { aL: [164, 176] }] }, lat_raise: { front: true, gear: DB2, poses: [{ aL: [10, 6] }, { aL: [90, 86] }] },
    rear_delt: { front: true, gear: DB2, poses: [{ aL: [42, -62] }, { aL: [92, 96] }] }, face_pull: { gear: cable(190, 34), poses: [ST({ aN: [92, 92] }), ST({ aN: [-82, 112] })] },
    upright: { front: true, gear: [{ g: "link" }], poses: [{ aL: [12, -8] }, { aL: [112, -28] }] },
    pullup: PULL, chinup: PULL, muscle_up: { props: ["hbar-low"], vb: "0 -46 200 206", poses: [{ hand: [100, 44], t: 0, aN: [180, 180], lN: [62, -62], lF: [58, -66] }, { hand: [100, 44], t: 14, aN: [-62, 40], lN: [30, -50], lF: [26, -54] }, { hand: [100, 44], t: 0, aN: [0, 0], lN: [6, -20], lF: [2, -24] }] },
    lat_pd: { gear: cable(104, -14, "hand"), props: ["stool"], poses: [SIT({ aN: [176, 176] }), SIT({ t: -8, aN: [-24, 166] })] },
    bb_row: ROW(BAR), tbar: ROW([{ g: "lever", from: [20, 152], at: "hN" }, { g: "bar", at: "hN" }]), db_row: { gear: DB, props: ["rowbench"], poses: [BENT({ aF: [30, 0] }), BENT({ aF: [30, 0], aN: [-68, 8] })] },
    cable_row: { gear: cable(192, 104), props: ["lowseat"], poses: [{ hip: [66, 126], t: 12, lN: [84, 72], lF: [82, 74], aN: [82, 86] }, { hip: [66, 126], t: -4, lN: [84, 72], lF: [82, 74], aN: [-42, 82] }] },
    pullover: { gear: DB, props: ["bench"], poses: [LIE({}), LIE({ aN: [246, 250] })] }, shrugs: { gear: BAR, poses: [ST({}), ST({ shrug: 8 })] },
    deadlift: { gear: BAR, poses: [DEAD, ST({})] }, rdl: { gear: BAR, poses: [ST({}), ST({ t: 78, lN: [14, -10], lF: [10, -14], aN: [-6, -6] })] },
    hyper: { props: ["hyper"], poses: [{ hip: [96, 98], t: 138, lN: [-48, -48], lF: [-50, -50], aN: [20, 120] }, { hip: [96, 98], t: 46, lN: [-48, -48], lF: [-50, -50], aN: [20, 130] }] },
    good_morning: { gear: NECKBAR, poses: [ST({ t: 3, aN: turn(HB, 3) }), ST({ t: 74, lN: [16, -12], lF: [12, -16], aN: turn(HB, 74) })] },
    squat: SQ(NECKBAR), hack: { ...SQ([{ g: "pad", at: "mid" }], 14) }, front_squat: { gear: BAR, poses: [ST({ aN: RACK }), ST({ t: 20, lN: [88, -24], lF: [85, -22], aN: [88, 196] })] },
    goblet: { gear: [{ g: "kb", at: "hN" }], poses: [ST({ aN: [26, 140] }), ST({ t: 22, lN: [88, -24], lF: [85, -22], aN: [40, 130] })] },
    leg_press: { gear: [{ g: "plat", at: "fN" }], props: ["press"], poses: [{ hip: [62, 126], t: -48, lN: [172, 92], lF: [168, 96], aN: [40, 70] }, { hip: [62, 126], t: -48, lN: [128, 126], lF: [126, 128], aN: [40, 70] }] },
    lunge: { gear: DB, poses: [{ foot: [122, 152], t: 0, lN: [24, 4], lF: [-24, -34], aN: [0, 0] }, { foot: [122, 152], t: 2, lN: [82, 0], lF: [-18, -80], aN: [0, 0] }] },
    bulgarian: { gear: DB, props: ["backbench"], poses: [{ foot: [122, 152], t: 4, lN: [16, 2], lF: [-22, -84], aN: [0, 0] }, { foot: [122, 152], t: 12, lN: [80, -4], lF: [-10, -104], aN: [0, 0] }] },
    step_up: { gear: DB, props: ["box"], vb: "0 -46 200 206", poses: [{ foot: [122, 120], t: 14, lN: [98, 6], lF: [6, -8], aN: [0, 0] }, { foot: [122, 120], t: 0, lN: [4, -2], lF: [18, -50], aN: [0, 0] }] },
    leg_ext: { gear: [{ g: "roll", at: "fN" }], props: ["seat"], poses: [SIT({ aN: [0, 20] }), SIT({ aN: [0, 20], lN: [90, 84], lF: [88, 84] })] },
    leg_curl: { gear: [{ g: "roll", at: "fN" }], props: ["prone"], poses: [{ hip: [96, 112], t: 90, lN: [-88, -88], lF: [-90, -90], aN: [20, 40] }, { hip: [96, 112], t: 90, lN: [-88, -196], lF: [-90, -198], aN: [20, 40] }] },
    nordic: { props: ["mat"], poses: [{ hip: [70, 121], t: 0, lN: [0, -88], lF: [-2, -88], aN: [30, 130] }, { hip: [94, 132], t: 52, lN: [-50, -88], lF: [-52, -88], aN: [20, 100] }] },
    hip_thrust: { gear: [{ g: "bar", at: "hip" }], props: ["thrust"], poses: [{ neck: [58, 110], t: -58, lN: [128, 14], lF: [126, 16], aN: [60, 80] }, { neck: [58, 110], t: -88, lN: [82, -4], lF: [80, -2], aN: [70, 80] }] }, glute_bridge: EX.bridge,
    abductor: { front: true, poses: [{ aL: [20, -40], lR: [2, 2] }, { aL: [20, -40], lR: [36, 34] }] },
    calf_stand: { gear: NECKBAR, props: ["step"], poses: [ST({ foot: [96, 150], aN: HB }), ST({ foot: [96, 140], aN: HB })] }, calf_seat: { gear: [{ g: "plate", at: "kN" }], props: ["seat"], poses: [SIT({ aN: [40, 60] }), SIT({ aN: [44, 66], lN: [104, 0], lF: [102, 2] })] },
    bb_curl: CURL(BAR), db_curl: CURL(DB), hammer: CURL(DB), cable_curl: CURL(cable(176, 150)), preacher: { gear: BAR, props: ["preach"], poses: [SIT({ t: 6, aN: [48, 52] }), SIT({ t: 6, aN: [48, 160] })] },
    pushdown: { gear: cable(132, -14), poses: [ST({ t: 6, aN: [6, 104] }), ST({ t: 8, aN: [4, 6] })] }, skull: { gear: BAR, props: ["bench"], poses: [LIE({}), LIE({ aN: [186, 262] })] },
    overhead_tri: { gear: DB, poses: [ST({ aN: [184, 320] }), ST({ aN: [180, 180] })] }, wrist_curl: { gear: BAR, props: ["seat"], poses: [SIT({ t: 14, aN: [22, 74] }), SIT({ t: 14, aN: [22, 98] })] },
    farmer: { gear: DB, dur: 1.6, poses: [ST({ foot: [112, 152], lN: [22, 4], lF: [-18, -34], aN: [2, 2] }), ST({ foot: [84, 152], lN: [-16, -20], lF: [24, 2], aN: [2, 2] })] },
    crunch: { props: ["mat"], gear: [{ g: "plate", at: "hN" }], poses: [{ hip: [108, 144], t: -88, lN: [142, 14], lF: [140, 16], aN: [150, 200] }, { hip: [108, 144], t: -50, lN: [142, 14], lF: [140, 16], aN: [110, 160] }] },
    hanging_raise: { props: ["hbar"], poses: [HANG({ lN: [4, 0], lF: [0, -4] }), HANG({ lN: [96, 88], lF: [92, 86], t: -8 })] },
    cable_crunch: { gear: cable(150, -14), props: ["mat"], poses: [{ hip: [84, 121], t: 18, lN: [0, -88], lF: [-2, -88], aN: [110, 172] }, { hip: [80, 122], t: 84, lN: [-6, -88], lF: [-8, -88], aN: [60, 110] }] },
    ab_wheel: { gear: [{ g: "wheel", at: "hN" }], props: ["mat"], poses: [{ hip: [56, 121], t: 62, lN: [0, -88], lF: [-2, -88], aN: [2, 2] }, { hip: [80, 134], t: 86, lN: [-54, -88], lF: [-56, -88], aN: [70, 70] }] },
    russian: { gear: [{ g: "plate", at: "hN" }], props: ["mat"], poses: [{ hip: [84, 145], t: -28, lN: [118, 24], lF: [116, 26], aN: [84, 90] }, { hip: [84, 145], t: -28, lN: [118, 24], lF: [116, 26], aN: [8, 40] }] },
    pallof: { gear: cable(6, 58), poses: [ST({ aN: [-10, 100] }), ST({ aN: [88, 90] })] },
    kb_swing: { gear: [{ g: "kb", at: "hN" }], poses: [ST({ t: 62, lN: [30, -18], lF: [26, -20], aN: [-24, -28] }), ST({ aN: [86, 88] })] },
    clean: { gear: BAR, dur: 3.6, poses: [DEAD, ST({ aN: [-60, 12] }), ST({ aN: RACK })] }, thruster: { gear: BAR, dur: 3.4, poses: [ST({ t: 18, lN: [88, -24], lF: [85, -22], aN: [86, 196] }), ST({ aN: RACK }), ST({ aN: [178, 180] })] },
  };
  Object.values(GYM).forEach((e) => { if (e === EX.bridge) return; e.dur = e.dur || 2.8; e.vb = e.vb || "0 -20 200 180"; });
  const GLOW = { Brust: "chest", Rücken: "mid", Schultern: "sh", Bizeps: "ua", Trizeps: "ua", Unterarme: "fa", Bauch: "mid", "Unterer Rücken": "low", Gesäß: "hip", Quadrizeps: "th", Beinbeuger: "th", Waden: "sn" };

  // Geräte: folgen der Bewegung, deshalb mit denselben Animationswerten wie die Gelenke
  function gear(list, fr, an) {
    return (list || []).map((x) => {
      const pt = (q) => x.at === "mid" ? [(q.hip[0] + q.neck[0]) / 2 - (x.g === "pad" ? 11 : 0), (q.hip[1] + q.neck[1]) / 2 - (x.g === "plate" ? 13 : 0)] : x.at === "hip" ? [q.hip[0], q.hip[1] - 12] : x.at === "neck" ? [q.neck[0] - 6, q.neck[1] + 2] : x.at === "kN" ? [q.kN[0] - 4, q.kN[1] - 11] : q[x.at];
      const at = (shape) => `<g>${shape}</g>`, c = (r, cls) => { const p = pt(fr[0]); return `<circle r="${r}" cx="${r1(p[0])}" cy="${r1(p[1])}" class="${cls}">${an("cx", (q) => r1(pt(q)[0]))}${an("cy", (q) => r1(pt(q)[1]))}</circle>`; };
      const ln = (a, b, cls) => { const p = a(fr[0]), z = b(fr[0]); return `<line x1="${r1(p[0])}" y1="${r1(p[1])}" x2="${r1(z[0])}" y2="${r1(z[1])}" class="${cls}">${an("x1", (q) => r1(a(q)[0]))}${an("y1", (q) => r1(a(q)[1]))}${an("x2", (q) => r1(b(q)[0]))}${an("y2", (q) => r1(b(q)[1]))}</line>`; };
      const off = (dx, dy) => (q) => { const p = pt(q); return [p[0] + dx, p[1] + dy]; };
      switch (x.g) {
        case "bar": return at(c(15, "fx-disc") + c(3.5, "fx-hub"));
        case "db": return at(ln(off(-7, 0), off(7, 0), "fx-db") );
        case "hand": return c(4, "fx-hub");
        case "kb": return at(c(9, "fx-disc"));
        case "plate": return at(c(11, "fx-disc") + c(3, "fx-hub"));
        case "roll": return c(7, "fx-disc");
        case "wheel": return at(c(9, "fx-disc") + c(3, "fx-hub"));
        case "pad": return ln(off(0, -26), off(0, 22), "fx-db");
        case "plat": return ln(off(-12, -15), off(14, 17), "fx-db");
        case "link": return ln((q) => [q.hL[0] - 22, q.hL[1]], (q) => [q.hR[0] + 22, q.hR[1]], "fx-bar");
        case "cable": case "lever": return ln(() => x.from, pt, x.g === "cable" ? "fx-cable" : "fx-bar");
        default: return "";
      }
    }).join("");
  }

  const props = (list) => (list || []).map((p) => ({
    chair: `<path d="M78 127H120M80 127V153M118 127V153M78 127V86" class="fx-prop"/>`,
    "chair-low": `<path d="M78 127H120M80 127V153M118 127V153M78 127V104" class="fx-prop"/>`,
    wall: `<rect x="62" y="8" width="76" height="146" rx="4" class="fx-wall"/>`,
    mat: `<rect x="14" y="${FLOOR - 2}" width="172" height="5" rx="2.5" class="fx-mat"/>`,
    "mat-front": `<rect x="58" y="10" width="84" height="146" rx="10" class="fx-wall"/>`,
    bench: `<path d="M46 126H128M58 126V153M116 126V153" class="fx-prop"/>`,
    incline: `<path d="M62 78L112 132H132M84 104V153M124 132V153" class="fx-prop"/>`,
    seat: `<path d="M76 130H114M95 130V153M76 130V74" class="fx-prop"/>`, stool: `<path d="M76 130H108M92 130V153" class="fx-prop"/>`, lowseat: `<path d="M50 136H92M70 136V153M126 122L134 152" class="fx-prop"/>`,
    prone: `<path d="M66 124H168M82 124V153M154 124V153" class="fx-prop"/>`, rowbench: `<path d="M128 124H178M138 124V153M170 124V153" class="fx-prop"/>`, backbench: `<path d="M44 118H82M50 118V153M76 118V153" class="fx-prop"/>`,
    hyper: `<path d="M84 110L108 104M96 108L88 153M50 146L70 153" class="fx-prop"/>`, thrust: `<path d="M34 122H72M40 122V153M66 122V153" class="fx-prop"/>`, press: `<path d="M20 78L62 138H78M52 126V153M74 138V153" class="fx-prop"/>`,
    preach: `<path d="M76 130H104M90 130V153M104 92L130 118M122 110V153" class="fx-prop"/>`, box: `<path d="M102 124H158V153H102z" class="fx-prop"/>`, step: `<path d="M84 154H122" class="fx-prop"/>`,
    hbar: `<path d="M44 6H156M50 6V-14M150 6V-14" class="fx-prop"/>`, "hbar-low": `<path d="M44 44H156M50 44V153M150 44V153" class="fx-prop"/>`, dipbar: `<path d="M74 86H132M80 86V153M126 86V153" class="fx-prop"/>`,
    "turn-head": `<path d="M76 42a18 7 0 1 1 36 0" class="fx-arrow" marker-end="url(#fxArr)"/>`,
    turn: `<path d="M74 82a26 10 0 1 0 52 0" class="fx-arrow" marker-end="url(#fxArr)"/>`,
  }[p] || "")).join("");

  function render(key, { size = 160, anim = true, muscle = null, set = EX } = {}) {
    const ex = set[key]; if (!ex) return "";
    const fr = ex.poses.map((p) => (ex.front ? front(p) : side(p)));
    const seq = [...fr, fr[0]], kt = seq.map((_, i) => r1(i / (seq.length - 1))).join(";"), dur = `${ex.dur || 3}s`;
    const A = (get) => anim && fr.length > 1 ? seq.map(get).join(";") : null;
    const an = (attr, get) => { const v = A(get); return v ? `<animate attributeName="${attr}" values="${v}" keyTimes="${kt}" dur="${dur}" repeatCount="indefinite" calcMode="spline" keySplines="${seq.slice(1).map(() => ".45 0 .55 1").join(";")}"/>` : ""; };
    const line = (a, b, cls) => { const f = fr[0]; return `<line x1="${r1(f[a][0])}" y1="${r1(f[a][1])}" x2="${r1(f[b][0])}" y2="${r1(f[b][1])}" class="${cls}">${an("x1", (q) => r1(q[a][0]))}${an("y1", (q) => r1(q[a][1]))}${an("x2", (q) => r1(q[b][0]))}${an("y2", (q) => r1(q[b][1]))}</line>`; };
    const poly = (pts, cls) => pts.slice(1).map((p, i) => line(pts[i], p, cls)).join("");
    const mid2 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], N = ex.front ? "R" : "N";
    const gp = (q) => { const g = (muscle && GLOW[muscle]) || q.glow;
      if (g === "chest") return ex.front ? [100, q.neck[1] + 14] : [q.sh[0] * 0.72 + q.hip[0] * 0.28, q.sh[1] * 0.72 + q.hip[1] * 0.28];
      if (g === "low") return [q.hip[0] * 0.7 + q.neck[0] * 0.3, q.hip[1] * 0.7 + q.neck[1] * 0.3];
      if (g === "ua") return mid2(ex.front ? q.sR : q.sh, q["e" + N]); if (g === "fa") return mid2(q["e" + N], q["h" + N]); if (g === "th") return mid2(ex.front ? q.hipR : q.hip, q["k" + N]); if (g === "sn") return mid2(q["k" + N], q["f" + N]); if (!g) return null; if (g === "mid") return ex.front ? [100, (q.neck[1] + q.hip[1]) / 2] : [(q.hip[0] + q.neck[0]) / 2, (q.hip[1] + q.neck[1]) / 2]; if (g === "sh" && ex.front) return [100, q.sL[1]]; return q[g] || q.hip; };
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
        + `<path d="${torso(fr[0])}" class="fx-torso">${an("d", torso)}</path>` + poly(["hip", "kN", "fN"], "fx-limb") + poly(["sh", "eN", "hN"], "fx-limb") + (fr[0].nose ? line("head", "nose", "fx-nose") : "") + head;
    }
    return `<svg viewBox="${ex.vb || "0 0 200 160"}" width="${size}" height="${size * 0.8}" class="fx" role="img" aria-label="Bewegungsablauf">
      <defs><marker id="fxArr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" class="fx-arrowhead"/></marker></defs>
      ${props(ex.props)}${ex.front ? "" : `<line x1="8" y1="${FLOOR + 2}" x2="192" y2="${FLOOR + 2}" class="fx-floor"/>`}${glow}${body}${gear(ex.gear, fr, an)}</svg>`;
  }
  F.exFig = render; F.EX_POSES = EX; F.GYM = GYM; F.gymFig = (k, o = {}) => render(k, { ...o, set: GYM });
})();

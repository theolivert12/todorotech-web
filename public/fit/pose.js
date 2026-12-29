/* Todorotech Fit – Kamera-Zähler mit Haltungs-Check
   Körpererkennung (MediaPipe Pose, Apache-2.0) läuft vollständig auf dem Gerät.
   Es werden keine Bilder gespeichert oder übertragen. */
(() => {
  "use strict";
  const F = window.FIT; if (!F) return;
  const { $, $$, esc, toast, say, beep, vibrate, isoLocal, addEntries } = F;

  // Landmarken: 11/12 Schulter, 13/14 Ellbogen, 15/16 Handgelenk, 23/24 Hüfte, 25/26 Knie, 27/28 Knöchel
  const ang = (a, b, c) => { const r = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x); let d = Math.abs((r * 180) / Math.PI); return d > 180 ? 360 - d : d; };
  const side = (lm) => (lm[11].visibility + lm[13].visibility + lm[23].visibility + lm[25].visibility >= lm[12].visibility + lm[14].visibility + lm[24].visibility + lm[26].visibility ? 0 : 1);
  const P = (lm, s, l, r) => lm[s === 0 ? l : r];

  const CAM = {
    squats: { name: "Kniebeugen", key: "squats", tip: "Handy seitlich auf Hüfthöhe aufstellen, 2–3 m Abstand, ganzer Körper im Bild.",
      measure(lm) { const s = side(lm); return { v: ang(P(lm, s, 23, 24), P(lm, s, 25, 26), P(lm, s, 27, 28)), back: ang(P(lm, s, 11, 12), P(lm, s, 23, 24), P(lm, s, 25, 26)) }; },
      down: (m) => m.v < 120, up: (m) => m.v > 160,
      form(min) { return min.v > 100 ? "Tiefer gehen" : min.back < 45 ? "Oberkörper aufrechter" : null; }, label: (m) => `Knie ${Math.round(m.v)}°` },
    pushups: { name: "Liegestütze", key: "pushups", tip: "Drei Wege: flach unter dein Gesicht legen · vor dir anlehnen (Schultern und Arme im Bild) · seitlich aufstellen (1,5–2 m, mit Haltungs-Check).", tracker: () => pushTracker(),
      measure(lm) { const s = side(lm); return { v: ang(P(lm, s, 11, 12), P(lm, s, 13, 14), P(lm, s, 15, 16)), line: ang(P(lm, s, 11, 12), P(lm, s, 23, 24), P(lm, s, 27, 28)), hipY: P(lm, s, 23, 24).y, midY: (P(lm, s, 11, 12).y + P(lm, s, 27, 28).y) / 2 }; },
      down: (m) => m.v < 110, up: (m) => m.v > 150,
      form(min, all) { const bad = all.filter((m) => m.line < 155); if (bad.length && bad.length > all.length * 0.3) return bad[0].hipY > bad[0].midY ? "Hüfte hoch, Körper gerade" : "Hüfte runter, Körper gerade"; return min.v > 100 ? "Tiefer gehen" : null; },
      label: (m) => `Ellbogen ${Math.round(m.v)}° · Linie ${Math.round(m.line)}°` },
    lunges: { name: "Ausfallschritte", key: "lunges", tip: "Handy seitlich aufstellen, ganzer Körper im Bild. Zählt jeden Schritt.",
      measure(lm) { return { v: Math.min(ang(lm[23], lm[25], lm[27]), ang(lm[24], lm[26], lm[28])) }; },
      down: (m) => m.v < 115, up: (m) => m.v > 160, form: (min) => (min.v > 100 ? "Tiefer, hinteres Knie Richtung Boden" : null), label: (m) => `Knie ${Math.round(m.v)}°` },
    situps: { name: "Sit-ups / Crunches", key: "situps", tip: "Handy seitlich auf den Boden, Oberkörper und Beine im Bild.",
      measure(lm) { const s = side(lm); return { v: ang(P(lm, s, 11, 12), P(lm, s, 23, 24), P(lm, s, 25, 26)) }; },
      down: (m) => m.v > 115, up: (m) => m.v < 80, form: () => null, label: (m) => `Hüfte ${Math.round(m.v)}°`, upFirst: true },
    jacks: { name: "Hampelmänner", key: "jacks", tip: "Handy frontal aufstellen, 2–3 m Abstand, ganzer Körper im Bild.",
      measure(lm) { const hip = Math.abs(lm[23].x - lm[24].x) || 0.1; return { open: (lm[15].y < lm[11].y && lm[16].y < lm[12].y && Math.abs(lm[27].x - lm[28].x) > hip * 1.6) ? 1 : 0, closed: (lm[15].y > lm[11].y && lm[16].y > lm[12].y) ? 1 : 0 }; },
      down: (m) => m.open === 1, up: (m) => m.closed === 1, form: () => null, label: (m) => (m.open ? "offen" : m.closed ? "geschlossen" : "…") },
    plank: { name: "Plank", key: "plank", lie: true, hold: true, tip: "Handy seitlich am Boden anlehnen, 2–3 m Abstand, Kopf bis Füße im Bild. Die Zeit startet in der Plank und stoppt, wenn die Hüfte absackt.", tracker: () => holdTracker() },
    superman: { name: "Superman", key: "superman", lie: true, tip: "Handy seitlich am Boden anlehnen, 2–3 m Abstand, Hände bis Füße im Bild. In Bauchlage Arme und Beine gleichzeitig anheben, dann ablegen. Blick zum Boden, Nacken lang, Kopf nicht anheben.", tracker: () => liftTracker("superman") },
    bridge: { name: "Schulterbrücke", key: "bridge", lie: true, tip: "Handy seitlich am Boden anlehnen, 2–3 m Abstand, Kopf bis Füße im Bild. Rückenlage, Füße aufstellen, Hüfte hochdrücken und wieder absenken.", tracker: () => liftTracker("bridge") },
    legraise: { name: "Beinheben", key: "legraise", lie: true, tip: "Handy seitlich am Boden anlehnen, 2–3 m Abstand, Kopf bis Füße im Bild. Rückenlage, gestreckte Beine heben und wieder senken.", tracker: () => liftTracker("legraise") },
  };
  const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

  /* Liegestütze: erkennt selbst, wie das Handy steht, und misst passend dazu.
     side  – seitlich: Ellbogenwinkel, dazu Körperlinie (Haltungs-Check)
     front – Handy vor dir angelehnt: Ellbogenwinkel und Abstand Schulter–Hand, relativ zur eigenen Startposition
     face  – Handy liegt unter dem Gesicht: das Gesicht wird beim Runtergehen größer
     Weitwinkel-Kameras (iPhone 17) sehen oben Schultern und Arme, unten nur noch das Gesicht. Deshalb läuft in „front“ die Nähe
     (Ohren- und Schulterabstand) als zweites Signal mit: runter zählt, sobald eines anschlägt, hoch erst, wenn alle messbaren zurück sind. */
  function pushTracker() {
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    let view = null, cand = null, candN = 0, phase = "up", since = 0, lastRep = 0, ref = null, sm = null, frames = [], nRef = null, nSm = null;
    const vis = (lm, ...i) => i.every((k) => lm[k].visibility > 0.5);
    function classify(lm) {
      const s = side(lm), arm = s === 0 ? [11, 13, 15] : [12, 14, 16], sw = d(lm[11], lm[12]);
      const torso = d(mid(lm[11], lm[12]), mid(lm[23], lm[24]));
      if (vis(lm, ...arm, s === 0 ? 23 : 24) && sw < 0.55 * torso) return "side";
      if (vis(lm, 11, 12, 13, 14, 15, 16)) return "front";
      if (vis(lm, 7, 8) && d(lm[7], lm[8]) > 0.08) return "face"; // nur aus der Nähe verlässlich
      return null;
    }
    function measure(lm) {
      if (view === "side") { const s = side(lm); if (!vis(lm, ...(s === 0 ? [11, 13, 15] : [12, 14, 16]))) return null;
        const m = CAM.pushups.measure(lm); m.lineOk = P(lm, s, 23, 24).visibility > 0.5 && P(lm, s, 27, 28).visibility > 0.5; return m; }
      if (view === "front") { if (!vis(lm, 11, 12, 13, 14, 15, 16)) return null;
        return { v: (ang(lm[11], lm[13], lm[15]) + ang(lm[12], lm[14], lm[16])) / 2, r: (lm[15].y + lm[16].y - lm[11].y - lm[12].y) / 2 / (d(lm[11], lm[12]) || 0.1) }; }
      if (view === "face") return vis(lm, 7, 8) ? { s: d(lm[7], lm[8]) } : null;
      return null;
    }
    const setRef = (m) => { ref = { ...m }; };
    // Nähe zur Kamera: Ohrenabstand e, Schulterbreite w (nur was gerade sichtbar ist)
    function near(lm) {
      const n = { e: vis(lm, 7, 8) ? d(lm[7], lm[8]) : null, w: vis(lm, 11, 12) ? d(lm[11], lm[12]) : null };
      if (!nSm) nSm = n; else ["e", "w"].forEach((k) => { nSm[k] = n[k] == null ? null : nSm[k] == null ? n[k] : nSm[k] + (n[k] - nSm[k]) * 0.6; });
      if (!nRef) nRef = { ...nSm };
      return nSm;
    }
    const grow = (n, k) => (n[k] != null && nRef?.[k] ? n[k] / nRef[k] : null);
    // Kopfdrehen ändert nur den Ohrenabstand: sind die Schultern sichtbar, müssen sie mitwachsen
    const nearDown = (n) => { const e = grow(n, "e"), w = grow(n, "w"); return e != null && e > 1.3 && (w == null || w > 1.15); };
    const nearUp = (n) => { const e = grow(n, "e"), w = grow(n, "w"); return (w == null || w < 1.13) && (e == null || e < 1.15 || w != null); };
    const nearFollow = (n) => ["e", "w"].forEach((k) => { if (n[k] == null) return; if (nRef[k] == null) nRef[k] = n[k]; else nRef[k] += (n[k] - nRef[k]) * (n[k] < nRef[k] && k === "w" ? 0.3 : 0.01); });
    // Startposition langsam nachführen: schnell Richtung „oben“, sehr träge Richtung „unten“
    function follow(m) {
      if (view === "front") ["v", "r"].forEach((k) => { ref[k] += (m[k] - ref[k]) * (m[k] > ref[k] ? 0.3 : 0.01); });
      if (view === "face") ref.s += (m.s - ref.s) * (m.s < ref.s ? 0.3 : 0.01);
    }
    const isDown = (m) => view === "side" ? m.v < 110 : view === "front" ? m.v < ref.v - 40 || (ref.r > 0.4 && m.r < 0.6 * ref.r) : m.s > 1.3 * ref.s;
    const isUp = (m) => view === "side" ? m.v > 150 : view === "front" ? m.v > ref.v - 20 && (ref.r <= 0.4 || m.r > 0.8 * ref.r) : m.s < 1.13 * ref.s;
    const label = (m) => view === "side" ? `Seitlich · Ellbogen ${Math.round(m.v)}°` + (m.lineOk ? ` · Linie ${Math.round(m.line)}°` : "") : view === "front" ? `Von vorn · Ellbogen ${Math.round(m.v)}°` : `Gesicht · Nähe ${Math.round((m.s / ref.s) * 100)} %`;
    return {
      get view() { return view; },
      // Beginn der Aufnahme: aktuelle Haltung gilt als Startposition
      arm() { phase = "up"; frames = []; if (sm) setRef(sm); if (nSm) nRef = { ...nSm }; },
      // Kamerabild hat Format oder Ausrichtung gewechselt: alte Maße gelten nicht mehr
      rebase() { phase = "up"; frames = []; view = cand = ref = sm = nRef = nSm = null; candN = 0; },
      feed(lm, t, armed) {
        // Ansicht nur zwischen zwei Wiederholungen wechseln und erst, wenn sie stabil ist
        if (phase === "up") {
          const c = classify(lm);
          if (c && c !== view) { candN = c === cand ? candN + 1 : 1; cand = c; if (!view || candN >= 8) { view = c; ref = sm = null; candN = 0; } } else candN = 0;
        }
        const n = near(lm), front = view === "front"; if (!armed) nRef = { e: n.e ?? nRef.e, w: n.w ?? nRef.w };
        const raw = measure(lm);
        if (!raw && front && n.e != null && armed) { // Arme nicht mehr im Bild, Gesicht schon: über die Nähe weiterzählen
          if (phase === "up") { if (nearDown(n)) { phase = "down"; since = t; frames = []; return { label: "Von vorn · nah", down: true }; } }
          else if (t - since > 6000) phase = "up";
          return { label: "Von vorn · nah" };
        }
        if (!raw) { if (phase === "down" && t - since > 6000) { phase = "up"; } return { missing: true }; }
        if (!sm) sm = { ...raw }; else Object.keys(raw).forEach((k) => { sm[k] = typeof raw[k] === "number" && typeof sm[k] === "number" ? sm[k] + (raw[k] - sm[k]) * 0.6 : raw[k]; }); // Zittern glätten
        const m = { ...sm }; if (!ref) setRef(m);
        const out = { label: label(m) };
        if (!armed) { setRef(m); return out; }
        if (phase === "up") { if (isDown(m) || (front && nearDown(n))) { phase = "down"; since = t; frames = [m]; out.down = true; } else { follow(m); nearFollow(n); } }
        else {
          frames.push(m);
          if (isUp(m) && (!front || nearUp(n)) && t - since > 150) {
            phase = "up"; if (t - lastRep < 600) return out;
            lastRep = t; out.rep = true;
            if (view === "side") { const ok = frames.filter((x) => x.lineOk); out.checked = true; out.issue = CAM.pushups.form(frames.reduce((a, b) => (b.v < a.v ? b : a)), ok); }
          } else if (t - since > 6000) { phase = "up"; setRef(m); nRef = { ...n }; } // hängen geblieben: neu ansetzen
        }
        return out;
      },
    };
  }

  /* Übungen im Liegen (Plank, Superman, Schulterbrücke, Beinheben), Handy steht seitlich am Boden.
     Das Bild ist aufrecht (y zeigt nach unten), Längen gelten relativ zur Körperlänge. */
  const flat = (a, b) => { const d = Math.abs((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI); return d > 90 ? 180 - d : d; }; // Winkel zum Boden, 0–90°
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // die besser sichtbare Körperseite; wechselt nur bei deutlichem Unterschied, damit die Werte nicht springen
  function sidePicker() {
    let s = null; const v = (lm, L) => L.reduce((n, i) => n + (lm[i].visibility || 0), 0);
    return (lm) => { const l = v(lm, [11, 23, 25, 27]), r = v(lm, [12, 24, 26, 28]); if (s === null) s = l >= r ? 0 : 1; else if (s === 0 && r > l + 0.6) s = 1; else if (s === 1 && l > r + 0.6) s = 0;
      const p = (a, b) => lm[s === 0 ? a : b]; return { S: p(11, 12), E: p(13, 14), W: p(15, 16), H: p(23, 24), K: p(25, 26), A: p(27, 28) }; };
  }
  const seen = (...p) => p.every((x) => x.visibility > 0.4);
  // Hinweise ansagen, wenn sie eine Weile gelten, und nicht öfter als alle 8 Sekunden (am Boden sieht man das Display schlecht)
  function hinter() { let txt = "", since = 0, said = 0; return (h, t) => { if (h !== txt) { txt = h; since = t; } const talk = !!h && t - since > 1500 && t - said > 8000; if (talk) said = t; return talk; }; }
  const NO_CAM = "Körpererkennung läuft auf diesem Gerät nicht – oben „Bewegung“ wählen und das Handy auf den Rücken legen";
  const NOT_SEEN = "Kopf bis Füße ins Bild bringen";

  /* Plank: läuft, solange der Körper eine Linie bildet und auf Armen und Füßen gestützt ist.
     dev = Abstand der Hüfte von der Linie Schulter–Knöchel, geteilt durch deren Länge; positiv = Hüfte hängt durch. */
  function holdTracker() {
    const pick = sidePicker(), hint = hinter(); let sm = null, okSince = 0, badSince = 0, start = 0, last = 0, warned = false;
    function check(lm) {
      const { S, E, H, K, A } = pick(lm); if (!seen(S, H, K, A)) return { miss: true, hint: NOT_SEEN };
      const L = dist(S, A) || 0.1, dir = A.x >= S.x ? 1 : -1;
      const raw = { dev: (((A.x - S.x) * (H.y - S.y) - (A.y - S.y) * (H.x - S.x)) * dir) / (L * L), knee: ang(H, K, A), line: ang(S, H, A), sup: seen(E) ? (E.y - S.y) / L : null };
      if (!sm) sm = raw; else Object.keys(raw).forEach((k) => { sm[k] = raw[k] == null || sm[k] == null ? raw[k] : sm[k] + (raw[k] - sm[k]) * 0.5; });
      const label = `Körperlinie ${Math.round(sm.line)}°`;
      if (flat(S, A) > 40) return { label, hint: "In die Plank gehen, seitlich zum Handy" };
      if (sm.knee < 140) return { label, hint: "Knie strecken" };
      if (sm.sup != null && (sm.sup < 0.14 || flat(S, E) < 50)) return { label, hint: "Auf Unterarme oder Hände stützen" };
      if (sm.dev > (start ? 0.075 : 0.06)) return { label, hint: "Hüfte hoch" };
      if (sm.dev < (start ? -0.14 : -0.12)) return { label, hint: "Hüfte tiefer" };
      return { label, ok: true };
    }
    const stop = (t) => { const sec = Math.max(0, Math.round((t - start) / 1000)); start = okSince = badSince = 0; warned = false; return sec; };
    return {
      get running() { return !!start; },
      arm() { start = okSince = badSince = 0; },
      rebase() { sm = null; }, // die laufende Zeit bleibt, der nächste Blick entscheidet
      finish(t) { return start ? stop(badSince || t) : 0; },
      feed(lm, t, armed) {
        // Kamera war weg (Anruf, App-Wechsel): nur die gesehene Zeit zählt
        if (start && last && t - last > 3000) { const sec = stop(badSince || last); last = t; return { stop: sec, hint: "Kamera war unterbrochen" }; }
        last = t; const c = lm ? check(lm) : { miss: true, hint: NOT_SEEN }, out = { label: c.label || "", hint: c.ok ? "" : c.hint };
        if (!armed) return out;
        if (!start) { out.talk = hint(out.hint, t); if (!c.ok) okSince = 0; else { if (!okSince) okSince = t; if (t - okSince > 500) { start = okSince; badSince = 0; out.start = true; } } }
        else if (c.ok) { badSince = 0; warned = false; }
        else { // kurz verdeckt oder gewackelt: nachsehen, bevor die Zeit endet
          if (!badSince) badSince = t; const b = t - badSince;
          if (b > 400 && !warned && !c.miss) { warned = true; out.warn = c.hint; }
          if (b > (c.miss ? 2500 : 1500)) { out.stop = stop(badSince); return out; }
        }
        if (start) out.sec = Math.floor(((badSince || t) - start) / 1000);
        return out;
      },
    };
  }

  /* Wiederholungen im Liegen. Jede Übung liefert Messwerte, die in Ruhe niedrig sind und beim Anheben steigen;
     verglichen wird mit der eigenen Ruhelage (ref), damit Körperbau und Kamerahöhe keine Rolle spielen. */
  const LIFT = {
    // Arme/Brust (a, w) und Beine (l) über die Hüfte heben. Nur Arme oder nur Beine zählt nicht.
    superman: {
      measure({ S, W, H, A }) { if (!seen(S, H, A)) return { hint: NOT_SEEN }; if (flat(S, A) > 30 || ang(S, H, A) < 120) return { hint: "Bauchlage, seitlich zum Handy" };
        const L = dist(S, H) + dist(H, A) || 0.1; return { a: (H.y - S.y) / L, l: (H.y - A.y) / L, w: seen(W) ? (H.y - W.y) / L : null }; },
      up: (d) => d.l > 0.05 && (d.a > 0.03 || d.w > 0.08), back: (d, p) => d.l < 0.45 * p.l && d.a < Math.max(0.02, 0.6 * p.a) && (d.w == null || p.w == null || d.w < Math.max(0.05, 0.5 * p.w)),
      half: (d) => (d.w > 0.12 && d.l < 0.03 ? "Beine mit anheben" : d.l > 0.08 && d.a < 0.015 && (d.w == null || d.w < 0.04) ? "Arme mit anheben" : ""), form: () => null,
      label: (m, d) => `Beine ${d.l > 0.05 ? "oben" : "unten"} · Arme ${d.a > 0.03 || d.w > 0.08 ? "oben" : "unten"}` },
    // Hüftwinkel Schulter–Hüfte–Knie: abgelegt etwa 120–135°, oben fast 180°
    bridge: {
      measure({ S, H, K, A }) { if (!seen(S, H, K)) return { hint: NOT_SEEN }; if (flat(S, H) > 55 || K.y > S.y || (seen(A) && ang(H, K, A) > 140)) return { hint: "Rückenlage, Füße aufstellen" }; return { h: ang(S, H, K) }; },
      up: (d, m) => m.h > 150 && d.h > 14, back: (d, p) => d.h < 0.45 * p.h, half: () => "", form: (p) => (p.raw.h < 160 ? "Hüfte höher drücken" : null), label: (m) => `Hüfte ${Math.round(m.h)}°` },
    // Winkel der Beine gegen den Oberkörper, 0° = gestreckt abgelegt
    legraise: {
      measure({ S, H, K, A }) { const F0 = seen(A) ? A : K; if (!seen(S, H, F0)) return { hint: NOT_SEEN }; if (flat(S, H) > 30 || F0.y > H.y + 0.35 * dist(H, F0)) return { hint: "Rückenlage, seitlich zum Handy" };
        return { h: 180 - ang(S, H, seen(K) ? K : A), k: seen(K, A) ? 180 - ang(H, K, A) : 0 }; },
      up: (d, m) => m.h > 50, back: (d, p, m) => m.h < 30, half: () => "", form: (p) => (p.raw.k > 50 ? "Beine strecken" : p.raw.h < 65 ? "Beine höher" : null), label: (m) => `Beine ${Math.round(m.h)}°` },
  };
  function liftTracker(key) {
    const X = LIFT[key], pick = sidePicker(), hint = hinter(); let sm = null, ref = null, phase = "down", since = 0, lastRep = 0, peak = null, badSince = 0;
    const diff = (m) => Object.fromEntries(Object.keys(m).map((k) => [k, m[k] == null || ref[k] == null ? null : m[k] - ref[k]]));
    const drop = () => { sm = ref = peak = null; phase = "down"; };
    return {
      arm() { phase = "down"; peak = null; if (sm) ref = { ...sm }; }, rebase: drop,
      feed(lm, t, armed) {
        const raw = lm ? X.measure(pick(lm)) : { hint: NOT_SEEN };
        if (raw.hint) { if (!badSince) badSince = t; if (t - badSince > 1200) drop(); return { label: "", hint: raw.hint, talk: armed && hint(raw.hint, t) }; }
        badSince = 0;
        if (!sm) sm = { ...raw }; else Object.keys(raw).forEach((k) => { sm[k] = raw[k] == null || sm[k] == null ? raw[k] : sm[k] + (raw[k] - sm[k]) * 0.6; }); // Zittern glätten
        const m = { ...sm }; if (!ref || !armed) ref = { ...m };
        // Ruhelage nachführen: schnell nach unten, sehr träge nach oben
        if (phase === "down") Object.keys(m).forEach((k) => { ref[k] = m[k] == null ? ref[k] : ref[k] == null ? m[k] : ref[k] + (m[k] - ref[k]) * (m[k] < ref[k] ? 0.3 : 0.006); });
        const d = diff(m), out = { label: X.label(m, d) }; if (!armed) return out;
        if (phase === "down") {
          if (X.up(d, m)) { phase = "up"; since = t; peak = { ...d, raw: { ...m } }; hint("", t); out.up = true; } else { out.hint = X.half(d); out.talk = hint(out.hint, t); }
        } else {
          Object.keys(m).forEach((k) => { if (d[k] != null && (peak[k] == null || d[k] > peak[k])) peak[k] = d[k]; if (m[k] != null && (peak.raw[k] == null || m[k] > peak.raw[k])) peak.raw[k] = m[k]; });
          if (X.back(d, peak, m)) { const p = peak, dur = t - since; phase = "down"; peak = null; if (dur > 250 && t - lastRep > 700) { lastRep = t; out.rep = true; out.checked = true; out.issue = X.form(p); } }
          else if (t - since > 20000) drop(); // hängen geblieben: neu ansetzen
        }
        return out;
      },
    };
  }

  let poseLib = null;
  function loadLib() {
    if (window.Pose) return Promise.resolve();
    if (poseLib) return poseLib;
    poseLib = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "vendor/pose/pose.js"; s.onload = res; s.onerror = () => rej(new Error("Pose-Bibliothek konnte nicht geladen werden")); document.head.appendChild(s); });
    return poseLib;
  }

  // Eine Instanz für alle Sätze: jedes neue Laden belegt rund 100 MB, iPhones brechen sonst nach ein paar Wechseln ab
  let shared = null;
  async function getPose() {
    await loadLib();
    if (!shared) { shared = new window.Pose({ locateFile: (f) => `vendor/pose/${f}` }); shared.setOptions({ modelComplexity: 0, smoothLandmarks: true, minDetectionConfidence: 0.35, minTrackingConfidence: 0.5, selfieMode: false }); }
    else try { shared.reset(); } catch (e) { dropPose(); return getPose(); }
    return shared;
  }
  function dropPose() { const p = shared; shared = null; try { p?.close(); } catch (e) {} }
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && "ontouchend" in document);

  async function openCam(k) {
    const X = CAM[k];
    F.unlockAudio?.(); // iPhones geben Ton und Ansagen nur frei, wenn sie direkt beim Antippen gestartet werden
    const el = document.createElement("div"); el.className = "counter cam";
    const modes = F.EX[k]?.modes || [], hold = !!X.hold, mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
    el.innerHTML = `<div class="ct-top"><div class="card-head"><h2>${esc(X.name)}</h2><button class="x" data-close aria-label="Schließen">✕</button></div>
        ${modes.length ? `<div class="seg modes"><button class="on">Kamera</button>${modes.map((m) => `<button data-m="${m}">${hold ? "Bewegung" : F.MODE_LABEL[m]}</button>`).join("")}</div>` : ""}
        <p class="small muted" data-tip>${esc(X.tip)}</p></div>
      <div class="camwrap mirror"><video playsinline muted autoplay></video><canvas></canvas><div class="camnum${hold ? " time" : ""}" data-num>${hold ? "0:00" : "0"}</div><button class="camflip" data-flip aria-label="Kamera wechseln"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11a8 8 0 0 1 14-5l2 2M20 4v4h-4M20 13a8 8 0 0 1-14 5l-2-2M4 20v-4h4"/></svg></button><div class="camfb" data-fb>Kamera wird gestartet …</div></div>
      <div class="camctl"><div class="ct-lbl" data-lbl></div><div class="ct-kg" data-kgl></div><div class="ct-rec" data-rec aria-live="polite"></div><div class="ct-stats"><div><b data-day>0</b>heute gesamt</div><div><b data-avg>–</b>${hold ? "Bestzeit" : "pro Wdh."}</div><div><b data-setn>0</b>Sätze gerade</div></div>
        <div class="ct-opts one"><button data-prep>Vorlauf ${F.prep()} s</button></div>
        <div class="btns">${hold ? "" : `<button class="btn ghost" data-minus>−1</button><button class="btn ghost" data-plus>+1</button>`}<button class="btn ghost" style="flex:1" data-done hidden>Fertig</button><button class="btn" style="flex:1" data-save>${hold ? "Stoppen und speichern" : "Satz speichern"}</button></div></div>`;
    if (modes.length && !hold) { const p = F.prefs(); p.cmode = "camera"; F.savePrefs(p); }
    document.body.appendChild(el); F.keepAwake(true);
    const video = $("video", el), canvas = $("canvas", el), ctx = canvas.getContext("2d"), num = $("[data-num]", el), fb = $("[data-fb]", el), lbl = $("[data-lbl]", el);
    let stream = null, pose = null, stop = false, count = 0, auto = 0, phase = X.upFirst ? "up" : "up", frames = [], issues = 0, lastFb = "", lastFbT = 0, lastRepT = 0, repTimes = [];
    const feedback = (t, speak) => { fb.textContent = t; if (speak && t && (t !== lastFb || Date.now() - lastFbT > 4000)) { say(t); lastFb = t; lastFbT = Date.now(); } };
    // Vorlauf: erst danach wird gezählt, damit das Einnehmen der Position nicht mitzählt
    const track = X.tracker?.(); let armed = false, stopPrep = null;
    const startPrep = () => {
      stopPrep?.(); armed = false; phase = "up"; frames = []; num.classList.add("wait");
      stopPrep = F.runPrep((c) => { num.textContent = c; feedback("Startposition einnehmen", false); }, () => { stopPrep = null; armed = true; track?.arm(); num.classList.remove("wait"); num.textContent = hold ? "0:00" : count; say("Los"); feedback(hold ? "Zeit startet in der Plank" : "Los geht’s", false); });
    };
    $("[data-prep]", el).onclick = (e) => { e.target.textContent = `Vorlauf ${F.nextPrep()} s`; if (stopPrep) startPrep(); };
    let setN = 0;
    const dayTotal = () => F.state.entries.filter((x) => F.exKey(x) === X.key && ["pushups", "strength"].includes(x.type) && F.dayKey(x.ts) === F.today()).reduce((n, x) => n + (Number(x.v1) || 0) * (x.type === "strength" ? x.v3 || 1 : 1), 0);
    const holds = () => F.state.entries.filter((x) => x.type === "hold" && F.exKey(x) === X.key);
    const stats = () => { if (hold) { const L = holds(), day = L.filter((x) => F.dayKey(x.ts) === F.today()).reduce((n, x) => n + (x.v1 || 0), 0); $("[data-day]", el).textContent = mmss(day); $("[data-avg]", el).textContent = L.length ? mmss(Math.max(...L.map((x) => x.v1 || 0))) : "–"; $("[data-setn]", el).textContent = setN; return; } const a = repTimes.length ? repTimes.reduce((x, y) => x + y, 0) / repTimes.length : null; $("[data-day]", el).textContent = F.fmt(dayTotal() + count); $("[data-avg]", el).textContent = a ? `${F.fmt(a, 1)} s` : "–"; $("[data-setn]", el).textContent = setN; $("[data-kgl]", el).innerHTML = F.kgLine(X.key, count); F.showRecord?.(el, X.key, count); };
    stats();
    $$("[data-m]", el).forEach((b) => b.onclick = () => { if (saving || ((count || track?.running) && !confirm("Aktuellen Satz verwerfen?"))) return; close(); F.openTrainer(k, b.dataset.m); });
    const counted = (t) => { if (lastRepT && t - lastRepT < 15000) repTimes.push((t - lastRepT) / 1000); lastRepT = t; count++; auto++; num.textContent = count; stats(); beep(); vibrate(25); F.showRecord?.(el, X.key, count, true); };
    const close = () => { stop = true; stopPrep?.(); stopPrep = null; try { stream?.getTracks().forEach((t) => t.stop()); } catch (e) {} pose?.onResults(() => {}); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("devicemotion", onTilt); F.keepAwake(false); el.remove(); F.render(); };
    $("[data-close]", el).onclick = () => { if ((count || track?.running) && !saving && !confirm("Aktuellen Satz verwerfen?")) return; close(); };
    if (!hold) $("[data-minus]", el).onclick = () => { count = Math.max(0, count - 1); if (!stopPrep) num.textContent = count; stats(); };
    const plus = () => { if (saving || saved) return; if (stopPrep) { stopPrep(); stopPrep = null; armed = true; track?.arm(); num.classList.remove("wait"); } count++; num.textContent = count; stats(); beep(); vibrate(25); };
    if (!hold) $("[data-plus]", el).onclick = plus;
    let saving = false, saved = false, facing = localStorage.getItem("fit_cam") || "user", gotResult = false, manual = false;
    const saveBtn = $("[data-save]", el), doneBtn = $("[data-done]", el), ctl = (hide) => $$("[data-minus],[data-plus]", el).forEach((x) => (x.hidden = hide));
    const SAVE = saveBtn.textContent;
    const nextSet = () => { saved = false; doneBtn.hidden = true; ctl(false); saveBtn.textContent = SAVE; num.textContent = hold ? "0:00" : 0; if (gotResult) startPrep(); else armed = true; };
    doneBtn.onclick = () => close();
    saveBtn.onclick = async () => {
      if (saving) return; if (saved) return nextSet();
      if (hold && !count) count = track.finish(Date.now());
      if (!count) return toast(hold ? "Noch keine Zeit gemessen" : "Noch keine Wiederholung erkannt");
      const avg = repTimes.length ? Math.round((repTimes.reduce((a, b) => a + b, 0) / repTimes.length) * 10) / 10 : null;
      const e = X.key === "pushups" ? { type: "pushups", ts: isoLocal(), v1: count, source: "camera", meta: { ex: "pushups", mode: "camera", form_issues: issues, rep_s: avg, auto: Math.min(auto, count), view: track?.view || undefined } }
        : hold ? { type: "hold", ts: isoLocal(), v1: count, note: F.EX[X.key].name, source: "camera", meta: { ex: X.key, unit: "s", mode: "camera" } }
        : { type: "strength", ts: isoLocal(), v1: count, v3: 1, note: F.EX[X.key].name, source: "camera", meta: { ex: X.key, mode: "camera", form_issues: issues, rep_s: avg, auto: Math.min(auto, count) } };
      saving = true; armed = false; stopPrep?.(); stopPrep = null; saveBtn.textContent = "Speichert …"; feedback(`${hold ? mmss(e.v1) : `${e.v1} Wdh.`} ${hold ? "wird" : "werden"} gespeichert …`, false);
      try {
        const r = await addEntries([e]);
        const day = hold ? mmss(holds().filter((x) => F.dayKey(x.ts) === F.today()).reduce((n, x) => n + (x.v1 || 0), 0)) : F.fmt(dayTotal()), what = hold ? mmss(e.v1) : e.v1; setN++;
        if (hold) { toast(`${what} Plank gespeichert ✓`); say(`${e.v1} Sekunden gespeichert`); } else { toast(`${e.v1} Wdh.${F.moved(e) ? ` · ≈ ${F.kgT(F.moved(e))}` : ""} gespeichert${issues ? ` · ${issues} Haltungshinweise` : ""} ✓`); say(`${e.v1} gespeichert`); }
        count = 0; auto = 0; issues = 0; repTimes = []; lastRepT = 0; saved = true; stats();
        num.classList.remove("wait"); num.textContent = "✓"; feedback(`${what} gespeichert${r.queued ? " (offline)" : ""} · heute ${day}`, false);
        saveBtn.textContent = "Nächster Satz"; doneBtn.hidden = false; ctl(true);
      } catch (err) { toast(err.message, "err"); feedback("Nicht gespeichert – bitte noch einmal versuchen", false); saveBtn.textContent = SAVE; if (!hold) armed = true; }
      finally { saving = false; }
    };
    const wrap = $(".camwrap", el);
    async function startStream() {
      try { stream?.getTracks().forEach((t) => t.stop()); } catch (e) {}
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      video.srcObject = stream;
      await new Promise((res) => { if (video.readyState >= 1) res(); else video.onloadedmetadata = res; });
      await video.play().catch(() => {});
      fit(); wrap.classList.toggle("mirror", facing === "user");
    }
    // Format bei jedem Bild prüfen: iOS dreht das Kamerabild im laufenden Betrieb (iPhone 17: quadratischer Sensor, Handy flach auf dem Boden)
    const work = document.createElement("canvas"), wctx = work.getContext("2d");
    /* Die App bleibt hochkant, auch wenn das Handy quer am Boden steht. Dann liegt „oben“ im Kamerabild an der Seite.
       Bei Übungen im Liegen dreht sich das Bild vor der Erkennung deshalb nach der Schwerkraft. turn: 0 aufrecht, 1 oben ist rechts, 2 Kopf, 3 oben ist links. */
    let turn = 0, tilt = 0;
    const onTilt = (ev) => {
      const a = ev.accelerationIncludingGravity; if (!a || a.x == null) return;
      const o = ((screen.orientation?.angle || 0) * Math.PI) / 180, uy = a.x * Math.sin(o) + a.y * Math.cos(o), ux = (a.x * Math.cos(o) - a.y * Math.sin(o)) * (facing === "user" ? -1 : 1);
      tilt = Math.abs(ux) > 5 && Math.abs(ux) > 2 * Math.abs(uy) ? (ux > 0 ? 1 : 3) : uy < -5 && Math.abs(uy) > 2 * Math.abs(ux) ? 2 : uy > 4 ? 0 : tilt; // flach liegend: letzter Stand gilt
    };
    if (X.lie && !isIOS) window.addEventListener("devicemotion", onTilt); // iPhones drehen das Kamerabild selbst
    const unturn = (p) => (turn === 1 ? { x: 1 - p.y, y: p.x } : turn === 2 ? { x: 1 - p.x, y: 1 - p.y } : turn === 3 ? { x: p.y, y: 1 - p.x } : p);
    function drawWork() {
      const W = canvas.width, H = canvas.height; wctx.setTransform(...(turn === 1 ? [0, -1, 1, 0, 0, W] : turn === 2 ? [-1, 0, 0, -1, W, H] : turn === 3 ? [0, 1, -1, 0, H, 0] : [1, 0, 0, 1, 0, 0]));
      wctx.drawImage(video, 0, 0, W, H); wctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    function fit() {
      const w = video.videoWidth || 640, h = video.videoHeight || 480, f = Math.min(1, 640 / Math.max(w, h)), W = Math.round(w * f), H = Math.round(h * f);
      // quer nur drehen, wenn der Browser das Bild nicht schon selbst gedreht hat (Bildformat passt noch zur Anzeige)
      const tn = tilt % 2 && (w > h) !== (innerWidth > innerHeight) ? 0 : tilt, ww = tn % 2 ? H : W, wh = tn % 2 ? W : H;
      if (canvas.width === W && canvas.height === H && work.width === ww && work.height === wh && turn === tn) return false;
      turn = tn; canvas.width = W; canvas.height = H; work.width = ww; work.height = wh; wrap.style.aspectRatio = `${W} / ${H}`; return true;
    }
    // Nach Anruf, Sperrbildschirm oder App-Wechsel liefert iOS oft kein Bild mehr: Kamera neu starten
    let reviving = false, lastRes = Date.now();
    async function revive() {
      if (stop || reviving || !stream) return; const tr = stream.getVideoTracks()[0];
      if (tr && tr.readyState === "live" && !tr.muted) { if (video.paused) video.play().catch(() => {}); return; }
      reviving = true; try { await startStream(); track?.rebase(); if (stop) stream.getTracks().forEach((t) => t.stop()); } catch (e) { feedback("Kamera wurde unterbrochen – bitte schließen und neu öffnen", false); } reviving = false;
    }
    function onVis() { if (document.visibilityState === "visible") { lastRes = Date.now(); F.keepAwake(true); setTimeout(revive, 400); } }
    document.addEventListener("visibilitychange", onVis);
    $("[data-flip]", el).onclick = async () => { facing = facing === "user" ? "environment" : "user"; try { localStorage.setItem("fit_cam", facing); } catch (e) {} try { await startStream(); } catch (e) { feedback("Kamera konnte nicht gewechselt werden", false); } };
    // Fallback: Antippen des Bildes zählt eine Wiederholung, falls die Erkennung nicht startet
    wrap.onclick = (ev) => { if (manual && !hold && !ev.target.closest("button")) plus(); };
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("Dieser Browser unterstützt keinen Kamerazugriff"), { name: "NoCam" });
      await startStream();
      fb.textContent = "Kamera läuft – Körpererkennung wird geladen …";
      let rebuilt = 0, again = false; lastRes = Date.now();
      // Übungen im Liegen: Zeit (Plank) oder Wiederholungen, dazu gesprochene Hinweise
      let lastSay = 0, lostAt = 0;
      const onLie = (o, t = Date.now()) => {
        lbl.textContent = o.label || ""; if (!armed || saving || saved) return;
        // Haltung passt länger nicht: vielleicht hat sich die Erkennung verrannt, dann die Person neu suchen
        if (!o.hint || track.running || (!hold && o.label)) lostAt = 0; else if (!lostAt) lostAt = t; else if (t - lostAt > 4000) { lostAt = t; again = true; }
        if (o.start) { lastSay = 0; beep(1040, 120); feedback("Zeit läuft", false); }
        if (o.sec != null) { num.textContent = mmss(o.sec); if (o.sec && o.sec % 15 === 0 && o.sec !== lastSay) { lastSay = o.sec; say(o.sec % 60 ? `${o.sec} Sekunden` : `${o.sec / 60} ${o.sec === 60 ? "Minute" : "Minuten"}`); } }
        if (o.stop != null) {
          beep(440, 300); vibrate([60, 60, 60]);
          if (o.stop < 5) { num.textContent = "0:00"; feedback(`Zu kurz. ${o.hint || ""}`.trim(), true); } else { count = o.stop; num.textContent = mmss(count); saveBtn.onclick(); }
        } else if (o.warn) feedback(o.warn, true);
        else if (o.rep) { counted(t); if (o.issue) { issues++; feedback(o.issue, true); } else { say(count); feedback("Saubere Wiederholung ✓", false); } }
        else if (o.hint && !track.running) { if (o.talk) { lastFb = ""; feedback(o.hint, true); } else feedback(o.hint, false); }
        else if (o.sec != null && !o.hint) feedback("Zeit läuft", false);
        else if (o.up) feedback("", false);
      };
      const onRes = (r) => {
        if (stop) return; lastRes = Date.now();
        if (!gotResult) { gotResult = true; if (saving || saved) return; if (!stop && !count) startPrep(); else { armed = true; track?.arm(); } }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const lm = r.poseLandmarks;
        if (!lm) { if (X.lie && armed) onLie(track.feed(null, Date.now(), true)); else if (armed) feedback("Ganzen Körper ins Bild bringen", false); return; }
        ctx.strokeStyle = "#FB3B63"; ctx.lineWidth = 5; ctx.fillStyle = "#F1F5F9";
        const V = turn ? lm.map((p) => ({ ...unturn(p), visibility: p.visibility })) : lm;
        BONES.forEach(([a, b]) => { if (lm[a].visibility > 0.4 && lm[b].visibility > 0.4) { ctx.beginPath(); ctx.moveTo(V[a].x * canvas.width, V[a].y * canvas.height); ctx.lineTo(V[b].x * canvas.width, V[b].y * canvas.height); ctx.stroke(); } });
        [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach((i) => { if (lm[i].visibility > 0.4) { ctx.beginPath(); ctx.arc(V[i].x * canvas.width, V[i].y * canvas.height, 6, 0, 7); ctx.fill(); } });
        // Bildkoordinaten entzerren (Hoch-/Querformat), sonst stimmen die Winkel nicht
        const asp = work.width / work.height, L = lm.map((p) => ({ ...p, x: p.x * asp }));
        if (track) {
          const t = Date.now(), o = track.feed(L, t, armed);
          if (X.lie) return onLie(o, t);
          if (o.missing) { lbl.textContent = ""; if (armed) feedback("Gesicht oder Schultern und Arme ins Bild bringen", false); return; }
          lbl.textContent = o.label;
          if (o.down) feedback("", false);
          if (o.rep) { counted(t); if (o.issue) { issues++; feedback(o.issue, true); } else { say(count); feedback(o.checked ? "Saubere Wiederholung ✓" : "Gezählt ✓", false); } }
          return;
        }
        const m = X.measure(L); lbl.textContent = X.label(m);
        if (!armed) return;
        if (phase === "up") { if (X.down(m)) { phase = "down"; frames = [m]; feedback("", false); } }
        else {
          frames.push(m);
          if (X.up(m)) {
            phase = "up";
            const minM = frames.reduce((a, b) => (X.upFirst ? (b.v > a.v ? b : a) : (b.v !== undefined && b.v < a.v ? b : a)), frames[0]);
            const t = Date.now(); if (t - lastRepT < 400) return;
            counted(t);
            const issue = X.form(minM, frames);
            if (issue) { issues++; feedback(issue, true); } else { say(count); feedback("Saubere Wiederholung ✓", false); }
          }
        }
      };
      pose = await getPose(); if (stop) return; pose.onResults(onRes);
      await pose.initialize?.(); if (stop) return;
      // Erkennung abgestürzt oder hängt: einmal frisch aufsetzen, statt still nichts mehr zu zählen
      const rebuild = async () => { rebuilt++; dropPose(); pose = await getPose(); pose.onResults(onRes); await pose.initialize?.(); track?.rebase(); lastRes = Date.now(); };
      let busy = false, fails = 0;
      const loop = async () => {
        if (stop) return;
        if (busy && gotResult && !rebuilt && document.visibilityState === "visible" && Date.now() - lastRes > 8000) { try { await rebuild(); } catch (e) {} busy = false; }
        if (video.readyState >= 2 && !busy) { busy = true; try {
          if (fit()) { track?.rebase(); try { pose.reset(); } catch (e) {} }
          if (again) { again = false; try { pose.reset(); } catch (e) {} }
          drawWork();
          await pose.send({ image: work }); fails = 0; } catch (e) { fails++; if (fails === 5 && !rebuilt) await rebuild().catch(() => {}); if (fails === 30) { manual = true; feedback(hold ? NO_CAM : "Körpererkennung läuft auf diesem Gerät nicht – tippe nach jeder Wiederholung aufs Bild oder auf +1", false); } } busy = false; }
        requestAnimationFrame(loop);
      };
      loop();
      setTimeout(() => { if (!gotResult && !stop) { manual = true; feedback(hold ? "Körpererkennung braucht länger …" : "Körpererkennung braucht länger … Du kannst schon per Antippen oder +1 zählen.", false); } }, 12000);
    } catch (e) {
      manual = true;
      fb.textContent = e.name === "NotAllowedError" ? (isIOS ? "Kamerazugriff wurde nicht erlaubt – in den iPhone-Einstellungen unter Apps › Safari › Kamera erlauben, dann neu öffnen" : "Kamerazugriff wurde nicht erlaubt – in den Chrome-Einstellungen für todorotech.de die Kamera erlauben")
        : e.name === "NotReadableError" ? "Kamera wird gerade von einer anderen App benutzt – diese schließen und erneut öffnen"
        : e.name === "NotFoundError" || e.name === "OverconstrainedError" ? "Keine passende Kamera gefunden – 🔄 zum Wechseln antippen"
        : hold && video.srcObject ? NO_CAM : (video.srcObject ? "Körpererkennung konnte nicht starten (" + e.message + ") – zählen per Antippen oder +1" : "Kamera nicht verfügbar: " + e.message);
    }
  }

  F.camFor = (k) => !!CAM[k]; F.openCam = openCam; F.pushTracker = pushTracker; F.holdTracker = holdTracker; F.liftTracker = liftTracker;

  const FOR = { plank: "Rumpf", superman: "Rücken", bridge: "Po und Rücken", legraise: "Bauch" };
  const camBtn = ([k, x]) => `<button class="exbtn" data-cam="${k}"><b>${esc(x.name)}</b>${FOR[k] ? `<span>${FOR[k]}</span>` : ""}</button>`;
  F.hook("erf-cam", (el) => {
    el.innerHTML += `<div id="c-cam" class="exsec"><h4 class="exh">Mit Kamera und Haltungs-Check</h4>
      <div class="exgrid">${Object.entries(CAM).filter(([, x]) => !x.lie).map(camBtn).join("")}</div>
      <h4 class="exh">Rumpf und Rücken mit Kamera</h4><div class="exgrid" id="c-core">${Object.entries(CAM).filter(([, x]) => x.lie).map(camBtn).join("")}</div>
      <p class="hint">Die Körpererkennung läuft komplett auf deinem Handy. Es werden keine Bilder gespeichert oder übertragen. Beim ersten Start werden ca. 15 MB geladen, danach geht es schneller.</p></div>`;
    $$("[data-cam]", el).forEach((b) => b.onclick = () => openCam(b.dataset.cam));
  });
})();

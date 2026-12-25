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
    const modes = F.EX[k]?.modes || [];
    el.innerHTML = `<div class="ct-top"><div class="card-head"><h2>${esc(X.name)}</h2><button class="x" data-close aria-label="Schließen">✕</button></div>
        <div class="seg modes"><button class="on">Kamera</button>${modes.map((m) => `<button data-m="${m}">${F.MODE_LABEL[m]}</button>`).join("")}</div>
        <p class="small muted" data-tip>${esc(X.tip)}</p></div>
      <div class="camwrap mirror"><video playsinline muted autoplay></video><canvas></canvas><div class="camnum" data-num>0</div><button class="camflip" data-flip aria-label="Kamera wechseln"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11a8 8 0 0 1 14-5l2 2M20 4v4h-4M20 13a8 8 0 0 1-14 5l-2-2M4 20v-4h4"/></svg></button><div class="camfb" data-fb>Kamera wird gestartet …</div></div>
      <div class="camctl"><div class="ct-lbl" data-lbl></div><div class="ct-kg" data-kgl></div><div class="ct-rec" data-rec aria-live="polite"></div><div class="ct-stats"><div><b data-day>0</b>heute gesamt</div><div><b data-avg>–</b>pro Wdh.</div><div><b data-setn>0</b>Sätze gerade</div></div>
        <div class="ct-opts one"><button data-prep>Vorlauf ${F.prep()} s</button></div>
        <div class="btns"><button class="btn ghost" data-minus>−1</button><button class="btn ghost" data-plus>+1</button><button class="btn ghost" style="flex:1" data-done hidden>Fertig</button><button class="btn" style="flex:1" data-save>Satz speichern</button></div></div>`;
    { const p = F.prefs(); p.cmode = "camera"; F.savePrefs(p); }
    document.body.appendChild(el); F.keepAwake(true);
    const video = $("video", el), canvas = $("canvas", el), ctx = canvas.getContext("2d"), num = $("[data-num]", el), fb = $("[data-fb]", el), lbl = $("[data-lbl]", el);
    let stream = null, pose = null, stop = false, count = 0, auto = 0, phase = X.upFirst ? "up" : "up", frames = [], issues = 0, lastFb = "", lastFbT = 0, lastRepT = 0, repTimes = [];
    const feedback = (t, speak) => { fb.textContent = t; if (speak && t && (t !== lastFb || Date.now() - lastFbT > 4000)) { say(t); lastFb = t; lastFbT = Date.now(); } };
    // Vorlauf: erst danach wird gezählt, damit das Einnehmen der Position nicht mitzählt
    const track = X.tracker?.(); let armed = false, stopPrep = null;
    const startPrep = () => {
      stopPrep?.(); armed = false; phase = "up"; frames = []; num.classList.add("wait");
      stopPrep = F.runPrep((c) => { num.textContent = c; feedback("Startposition einnehmen", false); }, () => { stopPrep = null; armed = true; track?.arm(); num.classList.remove("wait"); num.textContent = count; say("Los"); feedback("Los geht’s", false); });
    };
    $("[data-prep]", el).onclick = (e) => { e.target.textContent = `Vorlauf ${F.nextPrep()} s`; if (stopPrep) startPrep(); };
    let setN = 0;
    const dayTotal = () => F.state.entries.filter((x) => F.exKey(x) === X.key && ["pushups", "strength"].includes(x.type) && F.dayKey(x.ts) === F.today()).reduce((n, x) => n + (Number(x.v1) || 0) * (x.type === "strength" ? x.v3 || 1 : 1), 0);
    const stats = () => { const a = repTimes.length ? repTimes.reduce((x, y) => x + y, 0) / repTimes.length : null; $("[data-day]", el).textContent = F.fmt(dayTotal() + count); $("[data-avg]", el).textContent = a ? `${F.fmt(a, 1)} s` : "–"; $("[data-setn]", el).textContent = setN; $("[data-kgl]", el).innerHTML = F.kgLine(X.key, count); F.showRecord?.(el, X.key, count); };
    stats();
    $$("[data-m]", el).forEach((b) => b.onclick = () => { if (saving || (count && !confirm("Aktuellen Satz verwerfen?"))) return; close(); F.openTrainer(k, b.dataset.m); });
    const counted = (t) => { if (lastRepT && t - lastRepT < 15000) repTimes.push((t - lastRepT) / 1000); lastRepT = t; count++; auto++; num.textContent = count; stats(); beep(); vibrate(25); F.showRecord?.(el, X.key, count, true); };
    const close = () => { stop = true; stopPrep?.(); stopPrep = null; try { stream?.getTracks().forEach((t) => t.stop()); } catch (e) {} pose?.onResults(() => {}); document.removeEventListener("visibilitychange", onVis); F.keepAwake(false); el.remove(); F.render(); };
    $("[data-close]", el).onclick = () => { if (count && !saving && !confirm("Aktuellen Satz verwerfen?")) return; close(); };
    $("[data-minus]", el).onclick = () => { count = Math.max(0, count - 1); if (!stopPrep) num.textContent = count; stats(); };
    const plus = () => { if (saving || saved) return; if (stopPrep) { stopPrep(); stopPrep = null; armed = true; track?.arm(); num.classList.remove("wait"); } count++; num.textContent = count; stats(); beep(); vibrate(25); };
    $("[data-plus]", el).onclick = plus;
    let saving = false, saved = false, facing = localStorage.getItem("fit_cam") || "user", gotResult = false, manual = false;
    const saveBtn = $("[data-save]", el), doneBtn = $("[data-done]", el), ctl = (hide) => $$("[data-minus],[data-plus]", el).forEach((x) => (x.hidden = hide));
    const nextSet = () => { saved = false; doneBtn.hidden = true; ctl(false); saveBtn.textContent = "Satz speichern"; num.textContent = 0; if (gotResult) startPrep(); else armed = true; };
    doneBtn.onclick = () => close();
    saveBtn.onclick = async () => {
      if (saving) return; if (saved) return nextSet();
      if (!count) return toast("Noch keine Wiederholung erkannt");
      const avg = repTimes.length ? Math.round((repTimes.reduce((a, b) => a + b, 0) / repTimes.length) * 10) / 10 : null;
      const e = X.key === "pushups" ? { type: "pushups", ts: isoLocal(), v1: count, source: "camera", meta: { ex: "pushups", mode: "camera", form_issues: issues, rep_s: avg, auto: Math.min(auto, count), view: track?.view || undefined } }
        : { type: "strength", ts: isoLocal(), v1: count, v3: 1, note: F.EX[X.key].name, source: "camera", meta: { ex: X.key, mode: "camera", form_issues: issues, rep_s: avg, auto: Math.min(auto, count) } };
      saving = true; armed = false; stopPrep?.(); stopPrep = null; saveBtn.textContent = "Speichert …"; feedback(`${e.v1} Wdh. werden gespeichert …`, false);
      try {
        const r = await addEntries([e]);
        const day = F.fmt(dayTotal()); setN++;
        toast(`${e.v1} Wdh.${F.moved(e) ? ` · ≈ ${F.kgT(F.moved(e))}` : ""} gespeichert${issues ? ` · ${issues} Haltungshinweise` : ""} ✓`); say(`${e.v1} gespeichert`);
        count = 0; auto = 0; issues = 0; repTimes = []; lastRepT = 0; saved = true; stats();
        num.classList.remove("wait"); num.textContent = "✓"; feedback(`${e.v1} gespeichert${r.queued ? " (offline)" : ""} · heute ${day}`, false);
        saveBtn.textContent = "Nächster Satz"; doneBtn.hidden = false; ctl(true);
      } catch (err) { toast(err.message, "err"); feedback("Nicht gespeichert – bitte noch einmal versuchen", false); saveBtn.textContent = "Satz speichern"; armed = true; }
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
    function fit() {
      const w = video.videoWidth || 640, h = video.videoHeight || 480, f = Math.min(1, 640 / Math.max(w, h)), W = Math.round(w * f), H = Math.round(h * f);
      if (canvas.width === W && canvas.height === H && work.width === W) return false;
      canvas.width = work.width = W; canvas.height = work.height = H; wrap.style.aspectRatio = `${W} / ${H}`; return true;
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
    wrap.onclick = (ev) => { if (manual && !ev.target.closest("button")) plus(); };
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("Dieser Browser unterstützt keinen Kamerazugriff"), { name: "NoCam" });
      await startStream();
      fb.textContent = "Kamera läuft – Körpererkennung wird geladen …";
      let rebuilt = 0; lastRes = Date.now();
      const onRes = (r) => {
        if (stop) return; lastRes = Date.now();
        if (!gotResult) { gotResult = true; if (saving || saved) return; if (!stop && !count) startPrep(); else { armed = true; track?.arm(); } }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const lm = r.poseLandmarks;
        if (!lm) { if (armed) feedback("Ganzen Körper ins Bild bringen", false); return; }
        ctx.strokeStyle = "#FB3B63"; ctx.lineWidth = 5; ctx.fillStyle = "#F1F5F9";
        BONES.forEach(([a, b]) => { if (lm[a].visibility > 0.4 && lm[b].visibility > 0.4) { ctx.beginPath(); ctx.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height); ctx.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height); ctx.stroke(); } });
        [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach((i) => { if (lm[i].visibility > 0.4) { ctx.beginPath(); ctx.arc(lm[i].x * canvas.width, lm[i].y * canvas.height, 6, 0, 7); ctx.fill(); } });
        // Bildkoordinaten entzerren (Hoch-/Querformat), sonst stimmen die Winkel nicht
        const asp = canvas.width / canvas.height, L = lm.map((p) => ({ ...p, x: p.x * asp }));
        if (track) {
          const t = Date.now(), o = track.feed(L, t, armed);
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
          wctx.drawImage(video, 0, 0, work.width, work.height);
          await pose.send({ image: work }); fails = 0; } catch (e) { fails++; if (fails === 5 && !rebuilt) await rebuild().catch(() => {}); if (fails === 30) { manual = true; feedback("Körpererkennung läuft auf diesem Gerät nicht – tippe nach jeder Wiederholung aufs Bild oder auf +1", false); } } busy = false; }
        requestAnimationFrame(loop);
      };
      loop();
      setTimeout(() => { if (!gotResult && !stop) { manual = true; feedback("Körpererkennung braucht länger … Du kannst schon per Antippen oder +1 zählen.", false); } }, 12000);
    } catch (e) {
      manual = true;
      fb.textContent = e.name === "NotAllowedError" ? (isIOS ? "Kamerazugriff wurde nicht erlaubt – in den iPhone-Einstellungen unter Apps › Safari › Kamera erlauben, dann neu öffnen" : "Kamerazugriff wurde nicht erlaubt – in den Chrome-Einstellungen für todorotech.de die Kamera erlauben")
        : e.name === "NotReadableError" ? "Kamera wird gerade von einer anderen App benutzt – diese schließen und erneut öffnen"
        : e.name === "NotFoundError" || e.name === "OverconstrainedError" ? "Keine passende Kamera gefunden – 🔄 zum Wechseln antippen"
        : (video.srcObject ? "Körpererkennung konnte nicht starten (" + e.message + ") – zählen per Antippen oder +1" : "Kamera nicht verfügbar: " + e.message);
    }
  }

  F.camFor = (k) => !!CAM[k]; F.openCam = openCam; F.pushTracker = pushTracker;

  F.hook("erf-cam", (el) => {
    el.innerHTML += `<div id="c-cam" class="exsec"><h4 class="exh">Mit Kamera und Haltungs-Check</h4>
      <div class="exgrid">${Object.entries(CAM).map(([k, x]) => `<button class="exbtn" data-cam="${k}"><b>${esc(x.name)}</b></button>`).join("")}</div>
      <p class="hint">Die Körpererkennung läuft komplett auf deinem Handy. Es werden keine Bilder gespeichert oder übertragen. Beim ersten Start werden ca. 15 MB geladen, danach geht es schneller.</p></div>`;
    $$("[data-cam]", el).forEach((b) => b.onclick = () => openCam(b.dataset.cam));
  });
})();

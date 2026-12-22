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
    pushups: { name: "Liegestütze", key: "pushups", tip: "Handy seitlich auf den Boden stellen, ca. 1,5–2 m Abstand, Körper von Kopf bis Fuß im Bild.",
      measure(lm) { const s = side(lm); return { v: ang(P(lm, s, 11, 12), P(lm, s, 13, 14), P(lm, s, 15, 16)), line: ang(P(lm, s, 11, 12), P(lm, s, 23, 24), P(lm, s, 27, 28)), hipY: P(lm, s, 23, 24).y, midY: (P(lm, s, 11, 12).y + P(lm, s, 27, 28).y) / 2 }; },
      down: (m) => m.v < 110, up: (m) => m.v > 150,
      form(min, all) { const bad = all.filter((m) => m.line < 155); if (bad.length > all.length * 0.3) return bad[0].hipY > bad[0].midY ? "Hüfte hoch, Körper gerade" : "Hüfte runter, Körper gerade"; return min.v > 100 ? "Tiefer gehen" : null; },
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

  let poseLib = null;
  function loadLib() {
    if (window.Pose) return Promise.resolve();
    if (poseLib) return poseLib;
    poseLib = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "vendor/pose/pose.js"; s.onload = res; s.onerror = () => rej(new Error("Pose-Bibliothek konnte nicht geladen werden")); document.head.appendChild(s); });
    return poseLib;
  }

  async function openCam(k) {
    const X = CAM[k];
    const el = document.createElement("div"); el.className = "counter cam";
    el.innerHTML = `<div><div class="card-head"><h2>${esc(X.name)} · Kamera</h2><button class="x" data-close aria-label="Schließen">✕</button></div>
        <p class="small muted" data-tip>${esc(X.tip)}</p></div>
      <div class="camwrap mirror"><video playsinline muted autoplay></video><canvas></canvas><div class="camnum" data-num>0</div><button class="camflip" data-flip aria-label="Kamera wechseln">🔄</button><div class="camfb" data-fb>Kamera wird gestartet …</div></div>
      <div class="btns"><span class="mono muted" data-lbl style="flex:1"></span><button class="btn ghost" data-minus>−1</button><button class="btn ghost" data-plus>+1</button><button class="btn" data-save>Satz speichern</button></div>`;
    document.body.appendChild(el); F.keepAwake(true);
    const video = $("video", el), canvas = $("canvas", el), ctx = canvas.getContext("2d"), num = $("[data-num]", el), fb = $("[data-fb]", el), lbl = $("[data-lbl]", el);
    let stream = null, pose = null, stop = false, count = 0, auto = 0, phase = X.upFirst ? "up" : "up", frames = [], issues = 0, lastFb = "", lastFbT = 0, lastRepT = 0, repTimes = [];
    const feedback = (t, speak) => { fb.textContent = t; if (speak && t && (t !== lastFb || Date.now() - lastFbT > 4000)) { say(t); lastFb = t; lastFbT = Date.now(); } };
    const close = () => { stop = true; try { stream?.getTracks().forEach((t) => t.stop()); } catch (e) {} try { pose?.close(); } catch (e) {} F.keepAwake(false); el.remove(); F.render(); };
    $("[data-close]", el).onclick = () => { if (count && !confirm("Aktuellen Satz verwerfen?")) return; close(); };
    $("[data-minus]", el).onclick = () => { count = Math.max(0, count - 1); num.textContent = count; };
    const plus = () => { count++; num.textContent = count; beep(); vibrate(25); };
    $("[data-plus]", el).onclick = plus;
    let facing = localStorage.getItem("fit_cam") || "user", gotResult = false, manual = false;
    $("[data-save]", el).onclick = async () => {
      if (!count) return toast("Noch keine Wiederholung erkannt");
      const avg = repTimes.length ? Math.round((repTimes.reduce((a, b) => a + b, 0) / repTimes.length) * 10) / 10 : null;
      const e = X.key === "pushups" ? { type: "pushups", ts: isoLocal(), v1: count, source: "camera", meta: { ex: "pushups", mode: "camera", form_issues: issues, rep_s: avg, auto: Math.min(auto, count) } }
        : { type: "strength", ts: isoLocal(), v1: count, v3: 1, note: F.EX[X.key].name, source: "camera", meta: { ex: X.key, mode: "camera", form_issues: issues, rep_s: avg, auto: Math.min(auto, count) } };
      try { await addEntries([e]); toast(`${count} Wdh. gespeichert${issues ? ` · ${issues} Haltungshinweise` : ""} ✓`); say(`${count} gespeichert`); count = 0; auto = 0; issues = 0; repTimes = []; num.textContent = 0; } catch (err) { toast(err.message); }
    };
    const wrap = $(".camwrap", el);
    async function startStream() {
      try { stream?.getTracks().forEach((t) => t.stop()); } catch (e) {}
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      video.srcObject = stream;
      await new Promise((res) => { if (video.readyState >= 1) res(); else video.onloadedmetadata = res; });
      await video.play().catch(() => {});
      canvas.width = video.videoWidth || 640; canvas.height = video.videoHeight || 480;
      wrap.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
      wrap.classList.toggle("mirror", facing === "user");
    }
    $("[data-flip]", el).onclick = async () => { facing = facing === "user" ? "environment" : "user"; try { localStorage.setItem("fit_cam", facing); } catch (e) {} try { await startStream(); } catch (e) { feedback("Kamera konnte nicht gewechselt werden", false); } };
    // Fallback: Antippen des Bildes zählt eine Wiederholung, falls die Erkennung nicht startet
    wrap.onclick = (ev) => { if (manual && !ev.target.closest("button")) plus(); };
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("Dieser Browser unterstützt keinen Kamerazugriff"), { name: "NoCam" });
      await startStream();
      fb.textContent = "Kamera läuft – Körpererkennung wird geladen …";
      await loadLib();
      pose = new window.Pose({ locateFile: (f) => `vendor/pose/${f}` });
      pose.setOptions({ modelComplexity: 0, smoothLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5, selfieMode: false });
      pose.onResults((r) => {
        if (!gotResult) { gotResult = true; feedback("Bereit – loslegen", false); }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const lm = r.poseLandmarks;
        if (!lm) { feedback("Ganzen Körper ins Bild bringen", false); return; }
        ctx.strokeStyle = "#FB3B63"; ctx.lineWidth = 5; ctx.fillStyle = "#F1F5F9";
        BONES.forEach(([a, b]) => { if (lm[a].visibility > 0.4 && lm[b].visibility > 0.4) { ctx.beginPath(); ctx.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height); ctx.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height); ctx.stroke(); } });
        [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach((i) => { if (lm[i].visibility > 0.4) { ctx.beginPath(); ctx.arc(lm[i].x * canvas.width, lm[i].y * canvas.height, 6, 0, 7); ctx.fill(); } });
        const m = X.measure(lm); lbl.textContent = X.label(m);
        if (phase === "up") { if (X.down(m)) { phase = "down"; frames = [m]; feedback("", false); } }
        else {
          frames.push(m);
          if (X.up(m)) {
            phase = "up";
            const minM = frames.reduce((a, b) => (X.upFirst ? (b.v > a.v ? b : a) : (b.v !== undefined && b.v < a.v ? b : a)), frames[0]);
            const t = Date.now(); if (t - lastRepT < 400) return;
            if (lastRepT && t - lastRepT < 15000) repTimes.push((t - lastRepT) / 1000);
            lastRepT = t; count++; auto++; num.textContent = count; beep(); vibrate(25);
            const issue = X.form(minM, frames);
            if (issue) { issues++; feedback(issue, true); } else { say(count); feedback("Saubere Wiederholung ✓", false); }
          }
        }
      });
      await pose.initialize?.();
      let busy = false, fails = 0;
      const loop = async () => {
        if (stop) return;
        if (video.readyState >= 2 && !busy) { busy = true; try { await pose.send({ image: video }); fails = 0; } catch (e) { fails++; if (fails === 30) { manual = true; feedback("Körpererkennung läuft auf diesem Gerät nicht – tippe nach jeder Wiederholung aufs Bild oder auf +1", false); } } busy = false; }
        requestAnimationFrame(loop);
      };
      loop();
      setTimeout(() => { if (!gotResult && !stop) { manual = true; feedback("Körpererkennung braucht länger … Du kannst schon per Antippen oder +1 zählen.", false); } }, 12000);
    } catch (e) {
      manual = true;
      fb.textContent = e.name === "NotAllowedError" ? "Kamerazugriff wurde nicht erlaubt – in den Chrome-Einstellungen für todorotech.de die Kamera erlauben"
        : e.name === "NotReadableError" ? "Kamera wird gerade von einer anderen App benutzt – diese schließen und erneut öffnen"
        : e.name === "NotFoundError" || e.name === "OverconstrainedError" ? "Keine passende Kamera gefunden – 🔄 zum Wechseln antippen"
        : (video.srcObject ? "Körpererkennung konnte nicht starten (" + e.message + ") – zählen per Antippen oder +1" : "Kamera nicht verfügbar: " + e.message);
    }
  }

  F.hook("erfassen", (el) => {
    el.innerHTML += `<details class="card" id="c-cam"><summary><span class="sum-l"><span class="ico">${F.icon("chart")}</span><span><h3>Kamera-Zähler mit Haltungs-Check</h3><span class="small muted">zählt und korrigiert die Ausführung</span></span></span></summary>
      <div class="exgrid">${Object.entries(CAM).map(([k, x]) => `<button class="exbtn" data-cam="${k}"><b>${esc(x.name)}</b><span>Kamera · Haltung</span></button>`).join("")}</div>
      <p class="hint">Die Körpererkennung läuft komplett auf deinem Handy. Es werden keine Bilder gespeichert oder übertragen. Beim ersten Start werden ca. 15 MB geladen, danach geht es schneller.</p></details>`;
    $$("[data-cam]", el).forEach((b) => b.onclick = () => openCam(b.dataset.cam));
  });
})();

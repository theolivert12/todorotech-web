/* Immerjung – Messgerät fotografieren: liest oben, unten und Puls vom Display. Alles passiert auf dem Handy, das Foto wird nicht gespeichert. */
"use strict";
(() => {
  const { $, V, A, ic, iso, go, toast } = IJ, K = { run: 0, s: null, t: null, licht: false };
  /* Leser im Hintergrund, damit die Kamera flüssig bleibt */
  let wk = null, nr = 0; const wait = new Map();
  const drop = (e) => { wait.forEach((p) => p[1](e)); wait.clear(); wk?.terminate(); wk = null; };
  function read(c, live) {
    if (!wk) { wk = new Worker("leser.js"); wk.onmessage = (e) => { const p = wait.get(e.data.id); wait.delete(e.data.id); if (p) e.data.err ? p[1](new Error(e.data.err)) : p[0](e.data); }; wk.onerror = () => drop(new Error("Das Ablesen geht gerade nicht. Bitte tippe die Zahlen ein.")); }
    const w = c.width, h = c.height, d = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data, I = new Uint8Array(w * h); for (let i = 0, p = 0; i < I.length; i++, p += 4) I[i] = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8;
    return new Promise((ok, no) => { const id = ++nr; wait.set(id, [ok, no]); wk.postMessage({ id, I, w, h, live }, [I.buffer]); });
  }
  const canvas = (src, sx, sy, sw, sh, max) => { const k = Math.min(1, max / Math.max(sw, sh)), c = document.createElement("canvas"); c.width = Math.round(sw * k); c.height = Math.round(sh * k); const x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height); return c; };
  /** Ausschnitt rund um die Ziffern für den Vergleich */
  const cut = (c, box) => { let [x, y, e] = box || [c.width / 2, c.height / 2, Math.min(c.width, c.height)]; e = Math.min(e, c.width, c.height); x = Math.max(e / 2, Math.min(c.width - e / 2, x)); y = Math.max(e / 2, Math.min(c.height - e / 2, y)); return canvas(c, x - e / 2, y - e / 2, e, e, 520).toDataURL("image/jpeg", 0.85); };
  const done = (r, c, ts) => { stop(); if (navigator.vibrate) navigator.vibrate([40, 60, 40]); IJ.bpFoto({ v: r.v, img: cut(c, r.box), ts }); };
  const say = (t) => { const o = $("#fh"); if (o && o.textContent !== t) o.textContent = t; };

  const stop = () => { K.run++; K.s?.getTracks().forEach((t) => t.stop()); K.s = K.t = null; K.licht = false; if (wait.size) drop(new Error("abgebrochen")); };
  const shot = (max) => { const v = $("#fv"), e = Math.min(v.videoWidth, v.videoHeight); return canvas(v, (v.videoWidth - e) / 2, (v.videoHeight - e) / 2, e, e, max); };
  async function start() {
    stop(); const n = K.run; let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } } }); }
    catch (e) { if (n === K.run && $("#fb")) $("#fb").innerHTML = `<div class="col" style="padding:20px;color:#fff"><h2>Die Kamera ist nicht erlaubt</h2><p>Tippe auf „Noch einmal“ und dann auf „Zulassen“. Oder wähle unten ein Foto aus.</p><button class="btn y" data-a="fneu">Noch einmal</button></div>`; $("#fk")?.setAttribute("hidden", ""); say(""); return; }
    if (n !== K.run || !$("#fv")) return s.getTracks().forEach((t) => t.stop());
    K.s = s; K.t = s.getVideoTracks()[0]; const v = $("#fv"); v.srcObject = s; await v.play().catch(() => {}); const cap = K.t.getCapabilities?.() || {};
    if ((cap.focusMode || []).includes("continuous")) K.t.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
    if ($("#fl")) $("#fl").hidden = !cap.torch; live(n);
  }
  /** Laufend mitlesen. Fertig erst, wenn zwei Bilder nacheinander genau dasselbe ergeben. */
  async function live(n) {
    let last = "", eq = 0, half = 0, t0 = Date.now();
    while (n === K.run && $("#fv")) {
      const v = $("#fv"); if (!v.videoWidth || document.hidden || K.busy) { await new Promise((r) => setTimeout(r, 150)); continue; }
      let r, c = shot(720); try { r = await read(c, true); } catch (e) { if (n === K.run) say("Automatisch geht es gerade nicht. Bitte auf „Foto machen“ tippen."); return; }
      if (n !== K.run || K.busy) continue; const [s, d, p] = r.v, k = s && d ? `${s}/${d}/${p || ""}` : "";
      eq = k && k === last ? eq + 1 : 0; last = k; half = k && !p ? half + 1 : 0;
      if (eq >= 1 && p) return done(r, c); if (eq >= 3 && half >= 4) return done(r, c);
      say(k ? "Gleich fertig. Bitte ruhig halten." : r.box ? "Ich sehe Zahlen. Bitte ruhig halten." : Date.now() - t0 > 12000 ? "Etwas näher heran und Spiegelungen vermeiden. Oder auf „Foto machen“ tippen." : "Halte das Handy über das Display.");
      await new Promise((r2) => setTimeout(r2, 60));
    }
  }
  async function still(c, ts) {
    K.busy = true; const b = $("#fk"); if (b) b.disabled = true; say("Ich lese die Zahlen …");
    try { const n = K.run, r = await read(c, false); if (n !== K.run || !$("#fb")) return; if (r.v[0] && r.v[1]) return done(r, c, ts); say("Die Zahlen konnte ich nicht lesen. Geh näher heran und halte das Handy gerade."); toast("Nicht lesbar. Bitte noch einmal oder eintippen.", true); }
    finally { K.busy = false; const x = $("#fk"); if (x) x.disabled = false; }
  }
  V.messfoto = () => ({ bare: true, title: "Messgerät fotografieren", back: "blutdruck", leave: stop, on: () => { K.busy = false; start(); $("#ff").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return; const u = URL.createObjectURL(f), i = new Image();
    try { await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = u; }); } catch (x) { URL.revokeObjectURL(u); return toast("Das Foto lässt sich nicht öffnen.", true); }
    const c = canvas(i, 0, 0, i.naturalWidth, i.naturalHeight, 1600); URL.revokeObjectURL(u); const old = Date.now() - f.lastModified; // älteres Foto: Zeit der Aufnahme übernehmen
    try { await still(c, old > 6e5 && old < 30 * 864e5 ? iso(new Date(f.lastModified)) : undefined); } catch (x) { if (x.message !== "abgebrochen") toast(x.message, true); }
  }; },
    html: `<div id="fb"><video id="fv" playsinline muted></video><i></i></div><p class="c" id="fh" role="status">Halte das Handy über das Display.</p><p class="mut sm c">Alle drei Zahlen sollen im Rahmen sein. Die App liest von selbst.</p>
      <button class="btn big" id="fk" data-a="fk">${ic("cam", 32)}Foto machen</button><button class="btn o" id="fl" data-a="fl" hidden>Licht an</button><label class="btn o" style="cursor:pointer"><span>Foto vom Handy auswählen</span><input type="file" accept="image/*" id="ff" style="position:absolute;opacity:0;width:1px;height:1px"></label><a class="btn o" href="#blutdruck">Lieber eintippen</a><p class="mut sm c">Das Foto bleibt auf deinem Handy und wird nicht gespeichert.</p>` });
  A.fk = async () => { if (!K.s || !$("#fv").videoWidth) throw new Error("Die Kamera startet noch. Bitte gleich noch einmal."); try { await still(shot(1440)); } catch (e) { if (e.message !== "abgebrochen") throw e; } };
  A.fl = async () => { K.licht = !K.licht; try { await K.t.applyConstraints({ advanced: [{ torch: K.licht }] }); } catch (e) { K.licht = false; toast("Das Licht geht hier nicht.", true); } $("#fl").textContent = K.licht ? "Licht aus" : "Licht an"; };
  A.fneu = async () => go("messfoto");
  document.addEventListener("visibilitychange", () => { if (location.hash !== "#messfoto") return; if (document.hidden) stop(); else if (!K.s && $("#fv")) start(); });
})();

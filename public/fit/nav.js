/* Todorotech Fit – einheitliche Zurück-Navigation (Android-Zurückgeste, Zurück-Pfeil, ✕, Esc)
   - Jedes Overlay (Menü, Eintragen-Blatt, Dialoge, Sensor- und Kamera-Zähler) bekommt einen eigenen Verlaufseintrag.
     Die Zurückgeste schließt dann zuerst das Overlay, statt die Seite zu verlassen oder die App zu schließen.
   - Der Zurück-Pfeil oben geht innerhalb der App zurück; wurde die Seite direkt geöffnet (z. B. aus einer Benachrichtigung), führt er zu „Heute“.
   - Bottom-Sheets lassen sich nach unten wegwischen. */
(() => {
  const F = window.FIT; if (!F) return;
  const st = () => history.state || {};
  let depth = 0, seq = 0, skip = 0, pending = null;
  const stack = []; // { id, el, close }

  // Tiefe innerhalb der App mitführen, damit „Zurück“ nie aus der App hinausführt
  if (typeof st().d !== "number" || st().ov) history.replaceState({ d: typeof st().d === "number" ? st().d : 0 }, ""); depth = st().d;
  addEventListener("hashchange", () => { if (typeof st().d === "number") depth = st().d; else { depth++; history.replaceState({ d: depth }, ""); } });

  function open(el, close) {
    if (stack.some((o) => o.el === el)) return;
    const id = ++seq; stack.push({ id, el, close });
    history.pushState({ d: depth, ov: id }, "");
  }
  function closed(el) {
    const i = stack.findIndex((o) => o.el === el); if (i < 0) return;
    const [o] = stack.splice(i, 1);
    if (st().ov === o.id) { skip++; history.back(); }
  }
  const stillOpen = (el) => el.isConnected && (el.tagName !== "DIALOG" || el.open);

  addEventListener("popstate", () => {
    if (typeof st().d === "number") depth = st().d;
    if (skip) { skip--; if (!skip && pending) { const h = pending; pending = null; location.hash === h ? F.render() : (location.hash = h); } return; }
    // Zurückgeste/-taste: oberstes Overlay schließen, dessen Eintrag gerade verlassen wurde
    const top = stack[stack.length - 1];
    if (top && st().ov !== top.id) {
      stack.pop(); top.close();
      if (stillOpen(top.el)) { stack.push(top); history.pushState({ d: depth, ov: top.id }, ""); } // z. B. „Satz verwerfen?“ abgelehnt
      return;
    }
    // Übrig gebliebener Overlay-Eintrag (Overlay ist längst zu): direkt überspringen, damit „Zurück“ nie ins Leere geht
    if (st().ov && !stack.some((o) => o.id === st().ov)) { skip++; history.back(); }
  });

  // Dialoge automatisch erfassen
  const show = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    show.call(this);
    if (!this._navBound) { this._navBound = true; this.addEventListener("close", () => closed(this)); }
    open(this, () => this.open && this.close());
    if (this.classList.contains("sheet")) swipeDown(this);
    if (this.classList.contains("drawer")) swipeLeft(this);
  };
  // Vollbild-Zähler (Sensor, Kamera) erfassen
  new MutationObserver((muts) => muts.forEach((m) => {
    m.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.classList.contains("counter")) open(n, () => n.querySelector("[data-close]")?.click()); });
    m.removedNodes.forEach((n) => { if (n.nodeType === 1 && n.classList?.contains("counter")) closed(n); });
  })).observe(document.body, { childList: true });

  // Bottom-Sheet nach unten wegwischen
  function swipeDown(d) {
    if (d._swipe) return; d._swipe = true;
    let y0 = null, dy = 0, box = null;
    d.addEventListener("touchstart", (e) => {
      box = d.firstElementChild || d;
      const inHead = e.target.closest(".sheet-head, .grab"), scrolled = (e.target.closest("[class*=list], .addwrap, form") || d).scrollTop > 0 || d.scrollTop > 0;
      y0 = inHead || !scrolled ? e.touches[0].clientY : null; dy = 0;
    }, { passive: true });
    d.addEventListener("touchmove", (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 6) { d.style.transform = `translateY(${dy}px)`; d.style.transition = "none"; } }, { passive: true });
    d.addEventListener("touchend", () => {
      if (y0 == null) return; d.style.transition = "transform .2s ease"; y0 = null;
      if (dy > 90) { d.style.transform = "translateY(100%)"; setTimeout(() => { d.close(); d.style.transform = ""; d.style.transition = ""; }, 180); }
      else d.style.transform = "";
    });
  }

  // Seitenmenü nach links wegwischen
  function swipeLeft(d) {
    if (d._swipe) return; d._swipe = true; let x0 = null, y0 = 0, dx = 0;
    const nav = () => d.firstElementChild || d;
    d.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; }, { passive: true });
    d.addEventListener("touchmove", (e) => { if (x0 == null) return; const t = e.touches[0]; if (Math.abs(t.clientY - y0) > 40 && dx > -10) { x0 = null; nav().style.transform = ""; return; }
      dx = Math.min(0, t.clientX - x0); if (dx < -6) { nav().style.transform = `translateX(${dx}px)`; nav().style.transition = "none"; } }, { passive: true });
    d.addEventListener("touchend", () => { if (x0 == null) return; x0 = null; const n = nav(); n.style.transition = "transform .2s ease";
      if (dx < -70) { n.style.transform = "translateX(-100%)"; setTimeout(() => { d.close(); n.style.transform = ""; n.style.transition = ""; }, 180); } else n.style.transform = ""; });
  }

  // Esc schließt das oberste Overlay (Tastatur/Desktop); Dialoge machen das schon selbst
  addEventListener("keydown", (e) => { if (e.key !== "Escape") return; const top = stack[stack.length - 1]; if (top && top.el.tagName !== "DIALOG") { e.preventDefault(); top.close(); } });

  F.nav = {
    open, closed,
    // Zurück-Pfeil oben
    back() { if (depth > 0) history.back(); else location.replace("#heute"); },
    // Navigation aus einem Overlay heraus: erst das Overlay aus dem Verlauf nehmen, dann weiter
    go(hash) {
      if (st().ov) { const n = Math.max(1, stack.length); stack.splice(0); pending = hash; skip++; history.go(-n); return; }
      if (skip) pending = hash; else if (location.hash === hash) F.render(); else location.hash = hash;
    },
    depth: () => depth,
  };
})();

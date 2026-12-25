/* Todorotech Fit – mehrfach gespeicherte Einträge finden und nach Rückfrage entfernen.
   Als Doppel gilt nur, was nicht echt sein kann: gleiche Werte und gleiche Messdaten, und der Abstand
   ist kürzer, als der Satz selbst gedauert hat (sonst höchstens 10 Sekunden). Der erste Eintrag bleibt. */
(() => {
  const F = window.FIT; if (!F) return;
  const { esc, fmt, toast, dateDE, timeDE } = F, KEY = "fitDupesOk";
  const SRC = ["camera", "sensor", "manual", "bluetooth", "workout", "recipe", "plan"];
  const NAME = { pushups: "Liegestütze", hr: "Ruhepuls", bp: "Blutdruck", weight: "Gewicht", meal: "Mahlzeit", mobility: "Mobilität (Min.)", fast: "Fastenstart", activity: "Aktivität", mood: "Check-in", lab: "Laborwert" };
  F.findDupes = (list = F.state.entries) => {
    const by = new Map();
    list.forEach((e) => { if (e.queued || !SRC.includes(e.source)) return; const k = JSON.stringify([e.type, e.v1, e.v2, e.v3, e.note, e.source, e.meta]); by.has(k) ? by.get(k).push(e) : by.set(k, [e]); });
    const out = [];
    by.forEach((arr) => {
      if (arr.length < 2) return;
      arr = arr.map((e) => [new Date(e.ts).getTime(), e]).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id);
      const e0 = arr[0][1], took = ["camera", "sensor"].includes(e0.source) ? (e0.type === "hold" ? e0.v1 : (e0.meta?.rep_s || 0) * (e0.v1 || 0) * 0.9) : 0, gap = Math.max(10, took) * 1000;
      let grp = [arr[0]]; const push = () => { if (grp.length > 1) out.push({ keep: grp[0][1], drop: grp.slice(1).map((x) => x[1]) }); };
      for (let i = 1; i < arr.length; i++) { if (arr[i][0] - arr[i - 1][0] <= gap) grp.push(arr[i]); else { push(); grp = [arr[i]]; } }
      push();
    });
    return out.sort((a, b) => (a.keep.ts < b.keep.ts ? 1 : -1));
  };
  const seen = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch (e) { return new Set(); } };
  F.hook("heute-alert", (el) => {
    const ok = seen(), D = F.findDupes().filter((d) => !ok.has(d.keep.id)); if (!D.length) return;
    const ids = D.flatMap((d) => d.drop.map((e) => e.id));
    el.innerHTML = `<section class="card dupes"><h2>Mehrfach gespeichert</h2>
      <p class="small muted">Diese Einträge wurden aus Versehen mehrmals angelegt. Beim Korrigieren bleibt jeweils einer erhalten.</p>
      <div class="list">${D.slice(0, 6).map(({ keep: e, drop }) => `<div class="li"><span><span class="t">${esc(e.v1 != null && e.type !== "meal" ? fmt(e.v1, e.v1 % 1 ? 1 : 0) + " " : "")}${esc(NAME[e.type] || e.note || "Eintrag")}</span><br><span class="s">${dateDE(e.ts)} ${timeDE(e.ts)}</span></span><span class="mono">${drop.length + 1}× → 1×</span></div>`).join("")}</div>
      ${D.length > 6 ? `<p class="small muted">und ${D.length - 6} weitere</p>` : ""}
      <div class="btns"><button class="btn" data-fix>${ids.length} überzählige löschen</button><button class="btn ghost" data-ok>So lassen</button></div></section>`;
    el.querySelector("[data-fix]").onclick = async () => {
      try { const r = await F.api("entries_delete", { ids }); await F.loadData(); toast(`Korrigiert: ${r.deleted} überzählige Einträge gelöscht ✓`); F.render(); } catch (e) { toast(e.message, "err"); }
    };
    el.querySelector("[data-ok]").onclick = () => { D.forEach((d) => ok.add(d.keep.id)); try { localStorage.setItem(KEY, JSON.stringify([...ok].slice(-200))); } catch (e) {} F.render(); };
  });
})();

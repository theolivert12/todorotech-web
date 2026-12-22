/* Todorotech Fit – Ernährungsplan
   Methoden zum Ab-/Zunehmen, persönlicher Bedarf (Mifflin-St Jeor + Aktivität aus der App),
   Tagesplan mit Uhrzeiten, Zusammensetzung und wechselnden Ideen. Speicher "nutrition";
   Erinnerungen verschickt der Server (nutrition_messages), Mahlzeiten werden als "meal" eingetragen. */
(() => {
  const F = window.FIT; if (!F) return;
  const { api, esc, fmt, toast, isoLocal, dayKey, today, addDays } = F;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const E = () => F.state.entries || [];

  const KIND = { frueh: ["Frühstück", "sunrise", "07:30", 0.25], mittag: ["Mittagessen", "sun", "12:30", 0.35], snack: ["Snack", "apple", "16:00", 0.12], abend: ["Abendessen", "moon", "19:00", 0.28] };
  const KI = (k) => F.ic(KIND[k]?.[1] || "utensils");
  // kcal: Abweichung vom Bedarf · p: Eiweiß g/kg · fat: Fettanteil der kcal · cMax: Kohlenhydrat-Obergrenze g
  const M = {
    defizit: { n: "Moderates Defizit", g: "Abnehmen", ic: "scale", kcal: -500, p: 1.8, fat: 0.30,
      d: "Normal essen, nur etwas weniger – flexibel, alltagstauglich, ca. 0,4–0,5 kg pro Woche.",
      rules: { frueh: "Eiweiß + Ballaststoffe, damit du lange satt bist.", mittag: "½ Teller Gemüse, ¼ Eiweiß, ¼ Vollkorn.", snack: "Eiweißreich und klein – kein Zucker-Snack.", abend: "Viel Gemüse, mageres Eiweiß, wenig Beilage." },
      ideas: { frueh: ["Skyr mit Beeren und Haferflocken", "2 Eier, Vollkornbrot, Tomaten", "Overnight Oats mit Magerquark", "Hüttenkäse-Brot mit Gurke"], mittag: ["Hähnchen-Bowl mit Quinoa und Ofengemüse", "Linsensalat mit Feta", "Vollkornnudeln mit Thunfisch-Tomatensauce", "Putengeschnetzeltes mit Reis und Brokkoli"], snack: ["Apfel und eine Handvoll Nüsse", "Magerquark mit Zimt", "Proteinjoghurt", "Gemüsesticks mit Hummus"], abend: ["Lachs mit Ofengemüse", "Gemüsepfanne mit Tofu", "Omelett mit Spinat und Salat", "Hähnchen mit großem Salat"] },
      foods: { "Eiweiß": "Hähnchen, Pute, Fisch, Eier, Skyr, Magerquark, Hüttenkäse, Linsen, Tofu", "Kohlenhydrate": "Haferflocken, Vollkornbrot, Kartoffeln, Reis, Quinoa, Obst", "Fette": "Olivenöl, Nüsse, Avocado – in Maßen", "Gemüse": "Brokkoli, Paprika, Zucchini, Salat, Spinat – so viel du willst", "Eher meiden": "Softdrinks, Alkohol, Süßes, Frittiertes" } },
    lowcarb: { n: "Low Carb", g: "Abnehmen", ic: "flame", kcal: -400, p: 2.0, cMax: 100,
      d: "Wenig Kohlenhydrate (unter 100 g), dafür Eiweiß, Gemüse und gute Fette. Weniger Heißhunger.",
      rules: { frueh: "Eiweiß + Fett, keine Brötchen oder Müsli.", mittag: "Großer Gemüseanteil, Eiweiß, gutes Fett – ohne Beilage.", snack: "Nüsse, Käse oder Eiweiß statt Obst und Riegel.", abend: "Eiweiß mit Gemüse, Kohlenhydrate weglassen." },
      ideas: { frueh: ["Rührei mit Speck und Tomaten", "Griechischer Joghurt mit Nüssen", "Omelett mit Käse und Paprika", "Avocado mit Ei und Lachs"], mittag: ["Rindersteak mit Bohnen und Kräuterbutter", "Caesar Salad ohne Croutons", "Hähnchen-Curry mit Blumenkohlreis", "Thunfisch-Salat mit Ei und Oliven"], snack: ["Handvoll Mandeln", "Käsewürfel und Gurke", "Gekochtes Ei", "Beef Jerky"], abend: ["Lachs mit Spargel oder Brokkoli", "Zucchininudeln mit Hackfleisch-Sauce", "Hähnchenschenkel mit Ofengemüse", "Gemüse-Frittata"] },
      foods: { "Eiweiß": "Fleisch, Fisch, Eier, Käse, Quark, Tofu", "Fette": "Olivenöl, Avocado, Nüsse, Butter, Oliven", "Gemüse": "Alles Grüne, Blumenkohl, Zucchini, Pilze, Paprika", "In Maßen": "Beeren, Hülsenfrüchte", "Eher meiden": "Brot, Nudeln, Reis, Kartoffeln, Zucker, Saft, Bier" } },
    protein: { n: "High Protein (Recomp)", g: "Fett ab, Muskeln auf", ic: "dumbbell", kcal: -200, p: 2.2, fat: 0.28,
      d: "Leichtes Defizit mit viel Eiweiß – ideal mit Krafttraining: Fett runter, Muskeln bleiben oder wachsen.",
      rules: { frueh: "Mindestens 30 g Eiweiß zum Start.", mittag: "Faustgroße Eiweißportion + Gemüse + kleine Beilage.", snack: "20–30 g Eiweiß, gern nach dem Training.", abend: "Eiweiß + Gemüse, Quark vor dem Schlafen ist top." },
      ideas: { frueh: ["Proteinporridge mit Beeren", "3 Eier, Vollkornbrot, Hüttenkäse", "Skyr-Bowl mit Nüssen", "Protein-Pancakes mit Quark"], mittag: ["Hähnchenbrust mit Reis und Gemüse", "Rinderhack-Bowl mit Bohnen", "Thunfisch-Wrap mit Salat", "Linsen-Bolognese mit Vollkornnudeln"], snack: ["Proteinshake und Banane", "Magerquark mit Beeren", "Edamame", "Hüttenkäse mit Paprika"], abend: ["Lachs mit Kartoffeln und Salat", "Putensteak mit Ofengemüse", "Tofu-Gemüse-Pfanne", "Magerquark mit Leinöl und Kräutern"] },
      foods: { "Eiweiß": "Hähnchen, Pute, mageres Rind, Fisch, Eier, Skyr, Quark, Hüttenkäse, Whey, Linsen, Tofu", "Kohlenhydrate": "Rund ums Training: Reis, Haferflocken, Kartoffeln, Obst", "Fette": "Nüsse, Olivenöl, Lachs", "Gemüse": "Zu jeder Mahlzeit", "Eher meiden": "Alkohol – hemmt den Muskelaufbau" } },
    mediterran: { n: "Mediterran", g: "Gesund & leicht abnehmen", ic: "leaf", kcal: -250, p: 1.6, fat: 0.35,
      d: "Gemüse, Hülsenfrüchte, Fisch, Olivenöl, Vollkorn – gut erforscht für Herz und Gesundheit.",
      rules: { frueh: "Vollkorn, Joghurt, Obst oder Nüsse.", mittag: "Gemüse und Hülsenfrüchte, dazu Olivenöl.", snack: "Obst, Nüsse oder Oliven.", abend: "2–3× pro Woche Fisch, viel Gemüse, wenig rotes Fleisch." },
      ideas: { frueh: ["Joghurt mit Feigen, Walnüssen und Honig", "Vollkornbrot mit Tomate, Olivenöl und Ei", "Haferflocken mit Apfel und Mandeln", "Shakshuka mit Vollkornbrot"], mittag: ["Kichererbsensalat mit Gurke, Tomate, Feta", "Gemüse-Linsensuppe", "Vollkornpasta mit Gemüse und Pesto", "Couscous mit Ofengemüse und Hähnchen"], snack: ["Handvoll Nüsse und eine Orange", "Oliven und Gemüsesticks", "Hummus mit Paprika", "Naturjoghurt mit Beeren"], abend: ["Ofenfisch mit Zitrone, Kartoffeln und Bohnen", "Gefüllte Paprika mit Bulgur", "Garnelen mit Zucchini und Knoblauch", "Griechischer Salat mit Hähnchen"] },
      foods: { "Eiweiß": "Fisch, Meeresfrüchte, Hülsenfrüchte, Joghurt, Eier, Geflügel", "Kohlenhydrate": "Vollkornbrot, Bulgur, Vollkornpasta, Obst", "Fette": "Olivenöl, Nüsse, Oliven, Avocado", "Gemüse": "Tomaten, Auberginen, Paprika, Zucchini, Blattgemüse", "Eher meiden": "Wurst, viel rotes Fleisch, Fertigprodukte, Süßes" } },
    ausdauer: { n: "Ausdauer & Laufen", g: "Leistung", ic: "run", kcal: 0, p: 1.6, fat: 0.25,
      d: "Genug Energie für Training und Erholung. Kohlenhydrate rund um die Läufe, Eiweiß für die Regeneration.",
      rules: { frueh: "Kohlenhydrate + etwas Eiweiß – vor dem Lauf leicht verdaulich.", mittag: "Kohlenhydrate auffüllen, dazu Eiweiß und Gemüse.", snack: "Vor dem Training: Banane oder Brot mit Honig. Danach: Eiweiß + Kohlenhydrate.", abend: "Regeneration: Eiweiß, Kohlenhydrate, Gemüse." },
      ideas: { frueh: ["Haferflocken mit Banane und Honig", "Toast mit Erdnussbutter und Banane", "Müsli mit Milch und Beeren", "Bagel mit Frischkäse und Ei"], mittag: ["Pasta mit Hähnchen und Tomatensauce", "Reis-Bowl mit Lachs und Gemüse", "Kartoffeln mit Quark und Leinöl", "Wrap mit Pute, Hummus und Salat"], snack: ["Banane und Reiswaffeln", "Kakao mit Milch nach dem Lauf", "Joghurt mit Müsli", "Brot mit Honig"], abend: ["Süßkartoffeln mit Hähnchen und Brokkoli", "Risotto mit Erbsen und Parmesan", "Lachs mit Reis und Gemüse", "Chili con Carne mit Reis"] },
      foods: { "Kohlenhydrate": "Haferflocken, Reis, Nudeln, Kartoffeln, Süßkartoffeln, Bananen, Brot", "Eiweiß": "Milchprodukte, Eier, Fisch, Geflügel, Hülsenfrüchte", "Fette": "Nüsse, Lachs, Olivenöl", "Gemüse & Obst": "Bunt und reichlich – für Mikronährstoffe", "Vor langen Läufen meiden": "Viel Fett und Ballaststoffe kurz vorher" } },
    aufbau: { n: "Muskelaufbau (Lean Bulk)", g: "Zunehmen", ic: "chart", kcal: 300, p: 2.0, fat: 0.25,
      d: "Leichter Überschuss mit viel Eiweiß – Muskeln aufbauen, ohne viel Fett anzusetzen (ca. 0,25 kg pro Woche).",
      rules: { frueh: "Kräftig starten: Kohlenhydrate + Eiweiß.", mittag: "Große Portion mit Eiweiß, Beilage und Gemüse.", snack: "Kaloriendicht: Nüsse, Shake, Brot.", abend: "Eiweiß + Kohlenhydrate, gern nach dem Training." },
      ideas: { frueh: ["Haferflocken mit Milch, Whey, Banane und Erdnussbutter", "3 Eier, Vollkornbrot, Avocado", "Quark-Bowl mit Müsli und Honig", "Pancakes mit Joghurt und Obst"], mittag: ["Reis mit Rinderhack, Bohnen und Gemüse", "Nudeln mit Hähnchen und Pesto", "Kartoffeln, Lachs und Gemüse", "Burrito-Bowl mit Reis und Hähnchen"], snack: ["Shake mit Milch, Haferflocken und Banane", "Studentenfutter", "Vollkornbrot mit Erdnussbutter", "Skyr mit Granola"], abend: ["Steak mit Kartoffeln und Salat", "Lachs mit Reis und Brokkoli", "Pasta mit Thunfisch und Oliven", "Hähnchen-Curry mit Reis"] },
      foods: { "Eiweiß": "Fleisch, Fisch, Eier, Milch, Quark, Whey, Hülsenfrüchte", "Kohlenhydrate": "Reis, Nudeln, Haferflocken, Kartoffeln, Brot", "Fette": "Nüsse, Nussmus, Olivenöl, Avocado", "Gemüse": "Täglich – aber nicht nur Gemüse, sonst bist du zu schnell satt", "Tipp": "Lieber 4–5 Mahlzeiten als 2 riesige" } },
  };
  const ACT = { auto: "Automatisch", 1.35: "wenig (Büro, wenig Sport)", 1.55: "mittel (3–4× Sport/Woche)", 1.75: "hoch (fast täglich Training)" };

  async function cfg() { const kv = await F.kv(); return kv.nutrition || null; }
  const lastWeight = () => E().filter((e) => e.type === "weight").sort((a, b) => (a.ts < b.ts ? 1 : -1))[0]?.v1 || null;
  function autoFactor() { // Ø Trainingsminuten und Schritte der letzten 14 Tage
    const from = addDays(today(), -14), L = E().filter((e) => dayKey(e.ts) >= from && dayKey(e.ts) < today());
    const min = L.filter((e) => e.type === "activity").reduce((s, e) => s + (e.v2 || 0), 0) / 14 + L.filter((e) => e.type === "strength" || e.type === "pushups").length * 2 / 14;
    const st = L.filter((e) => e.type === "steps").map((e) => e.v1 || 0), steps = st.length ? st.reduce((a, b) => a + b, 0) / st.length : 6000;
    return Math.min(1.85, Math.round((1.3 + min / 20 * 0.1 + (steps > 10000 ? 0.05 : 0)) * 100) / 100);
  }
  function compute(c) {
    const m = M[c.method], kg = lastWeight() || c.weight || 80, age = c.birthYear ? new Date().getFullYear() - c.birthYear : 35;
    const bmr = Math.round(10 * kg + 6.25 * (c.height || 178) - 5 * age + (c.sex === "w" ? -161 : 5));
    const factor = c.activity && c.activity !== "auto" ? +c.activity : autoFactor(), tdee = Math.round(bmr * factor);
    let target = tdee + m.kcal, note = "";
    const floor = Math.max(Math.round(bmr * 1.1), c.sex === "w" ? 1200 : 1500);
    if (m.kcal < 0 && tdee - target > tdee * 0.25) target = Math.round(tdee * 0.75);
    if (target < floor) { target = floor; note = "Untergrenze greift – weniger wäre auf Dauer nicht gesund."; }
    target = Math.round(target / 10) * 10;
    const protein = Math.round(m.p * kg), carbs0 = m.cMax || null;
    const fat = Math.round(m.cMax ? (target - protein * 4 - m.cMax * 4) / 9 : (target * m.fat) / 9);
    const carbs = carbs0 || Math.max(0, Math.round((target - protein * 4 - fat * 9) / 4));
    return { m, kg, bmr, factor, tdee, target, protein, fat, carbs, note, delta: target - tdee };
  }
  // Mahlzeiten an Fastenfenster anpassen, kcal neu verteilen
  async function mealsFor(c, R) {
    const fast = (await F.kv()).fasting;
    let kinds = Object.keys(KIND).filter((k) => !c.mealsOn || c.mealsOn.includes(k)).map((k) => ({ kind: k, time: c.times?.[k] || KIND[k][2] })).sort((a, b) => (a.time < b.time ? -1 : 1));
    if (fast?.active && fast.method !== "5:2" && fast.start && fast.end) {
      const mn = (hm) => { const [h, m] = hm.split(":").map(Number); return h * 60 + m; }, s = mn(fast.start), e = mn(fast.end);
      const inWin = (t) => s < e ? t >= s && t <= e : t >= s || t <= e;
      kinds = kinds.filter((x) => inWin(mn(x.time)));
      if (!kinds.length) kinds = [{ kind: "abend", time: fast.start }];
    }
    const sum = kinds.reduce((a, x) => a + KIND[x.kind][3], 0);
    return kinds.map((x) => { const share = KIND[x.kind][3] / sum;
      return { kind: x.kind, label: KIND[x.kind][0], time: x.time, kcal: Math.round(R.target * share / 10) * 10, protein: Math.round(R.protein * share), rule: R.m.rules[x.kind], ideas: R.m.ideas[x.kind] }; });
  }
  async function persist(c) { const R = compute(c), meals = await mealsFor(c, R); const v = { ...c, kcal: R.target, meals }; await F.kvSet("nutrition", v); return v; }

  /* ---------- Seite #ernaehrung ---------- */
  F.ROUTES.ernaehrung = { tab: "heute", title: () => "Ernährungsplan", render: async (root, arg) => {
    let c = await cfg();
    const prof = (await F.kv()).profile || {};
    if (!c || arg === "neu") return chooser(root, c, prof);
    const R = compute(c), meals = await mealsFor(c, R);
    if (Math.abs((c.kcal || 0) - R.target) > 40 || JSON.stringify((c.meals || []).map((m) => m.kind + m.time)) !== JSON.stringify(meals.map((m) => m.kind + m.time))) { c = await persist(c); }
    const tm = E().filter((e) => e.type === "meal" && dayKey(e.ts) === today());
    const recs = F.recipes ? await F.recipes() : [];
    const doneOf = (k) => tm.find((e) => e.meta?.kind === k);
    const di = Math.floor(Date.now() / 864e5);
    const pct = (g, kcal) => Math.round((g * kcal / R.target) * 100);
    const w = R.kg, goal = c.goalWeight ? +c.goalWeight : null, perWeek = R.delta * 7 / 7700;
    const eta = goal && perWeek && Math.sign(goal - w) === Math.sign(perWeek) ? Math.ceil(Math.abs(goal - w) / Math.abs(perWeek)) : null;
    const fast = (await F.kv()).fasting;
    root.innerHTML = `
      <section class="card nhero">
        <div class="nh-top"><span class="pill">${esc(R.m.n)}</span><a class="small" href="#ernaehrung/neu">Wechseln</a></div>
        <div class="nh-kcal"><b>${fmt(R.target)}</b><span>kcal pro Tag</span></div>
        <div class="macro"><i style="width:${pct(R.protein, 4)}%;background:#FB3B63"></i><i style="width:${pct(R.carbs, 4)}%;background:#38bdf8"></i><i style="width:${pct(R.fat, 9)}%;background:#fbbf24"></i></div>
        <div class="nh-mac"><span><i style="background:#FB3B63"></i>Eiweiß <b>${R.protein} g</b></span><span><i style="background:#38bdf8"></i>Kohlenh. <b>${R.carbs} g</b></span><span><i style="background:#fbbf24"></i>Fett <b>${R.fat} g</b></span></div>
        <p class="small muted" style="margin:10px 0 0">Bedarf ≈ ${fmt(R.tdee)} kcal (Grundumsatz ${fmt(R.bmr)} × ${fmt(R.factor, 2)})${R.delta ? ` · ${R.delta > 0 ? "+" : "−"}${fmt(Math.abs(R.delta))} kcal` : ""}${perWeek ? ` · ≈ ${perWeek > 0 ? "+" : "−"}${fmt(Math.abs(perWeek), 2)} kg/Woche` : ""}${eta ? ` · Ziel ${fmt(goal, 1)} kg in ~${eta} Wochen` : ""}.${R.note ? " " + R.note : ""}</p>
      </section>

      <section class="card">
        <div class="card-head"><h2>Heute</h2><span class="small muted">${meals.filter((m) => doneOf(m.kind)).length}/${meals.length} gegessen</span></div>
        ${(() => { const eaten = tm.reduce((a, e) => a + (e.meta?.kcal || meals.find((m) => m.kind === e.meta?.kind)?.kcal || 0), 0); const pct = Math.min(100, (eaten / R.target) * 100);
          return `<div class="nbal"><div class="nbal-bar"><i style="width:${pct}%"></i></div><span class="small muted">~${fmt(eaten)} von ${fmt(R.target)} kcal${eaten > R.target * 1.1 ? " · über dem Ziel" : ""}</span></div>`; })()}
        ${fast?.active ? `<p class="small muted" style="margin:-4px 0 8px">An dein Essensfenster ${esc(fast.start || "")}–${esc(fast.end || "")} angepasst.</p>` : ""}
        <div class="nmeals">${meals.map((m, i) => { const d = doneOf(m.kind), idea = m.ideas[(di + i) % m.ideas.length];
          return `<div class="nmeal ${d ? "done" : ""}">
            <button class="nchk" data-eat="${m.kind}" ${d ? `data-id="${d.id}"` : ""} aria-label="${d ? "Gegessen – rückgängig" : "Als gegessen markieren"}">${d ? "✓" : KI(m.kind)}</button>
            <div class="nm-b"><div class="nm-h"><b>${esc(m.label)}</b><span class="small muted">${esc(m.time)} · ~${fmt(m.kcal)} kcal · ${m.protein} g Eiweiß</span></div>
              <div class="nm-row"><button class="nm-plate" data-show="${i}" aria-label="Gericht ansehen">${F.plate ? F.plate(F.food.scaleTo(F.food.parse(idea), m.kcal), { size: 64, seed: idea }) : ""}</button>
              <span class="nm-idea"><button class="linkish" data-show="${i}">${esc(idea)}</button> <button class="nm-next" data-idea="${i}" aria-label="Andere Idee">↻</button></span></div>
              <span class="small muted">${esc(m.rule)}</span></div></div>`; }).join("")}</div>
      </section>

      <section class="card"><div class="card-head"><h2>Meine Gerichte</h2><a class="btn small" href="#essen">+ Gericht bauen</a></div>
        ${recs.length ? `<div class="nrecs">${recs.map((r) => { const t = F.food.totals(r.items); return `<button class="nrec" data-rec="${r.id}">${F.plate(r.items, { size: 86, seed: r.name })}<b>${esc(r.name)}</b><span>${fmt(t.kcal)} kcal · ${fmt(t.p)} g Eiweiß</span></button>`; }).join("")}</div>`
          : `<p class="small muted" style="margin:0">Stell dir eigene Gerichte zusammen – die App zeichnet den Teller und rechnet Kalorien und Eiweiß aus.</p>`}</section>

      <details class="card"><summary><span class="sum-l"><span class="ico">${F.ic("leaf")}</span><span><h3>Gute Lebensmittel</h3><span class="small muted">für ${esc(R.m.n)}</span></span></span></summary>
        <div class="nfoods">${Object.entries(R.m.foods).map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join("")}</div></details>

      <details class="card" id="nCfg"><summary><span class="sum-l"><span class="ico">${F.icon("cog")}</span><span><h3>Plan anpassen</h3><span class="small muted">Zeiten, Erinnerungen, Körperdaten</span></span></span></summary>
        <div class="list">${Object.entries(KIND).map(([k, [l, ic, t0]]) => { const x = (c.meals || []).find((m) => m.kind === k), on = c.mealsOn ? c.mealsOn.includes(k) : true;
          return `<label class="li"><span>${F.ic(ic, "inl")} ${l}</span><span style="display:flex;gap:8px;align-items:center"><input type="time" data-t="${k}" value="${esc(c.times?.[k] || x?.time || t0)}" style="width:auto;padding:6px"><input type="checkbox" data-on="${k}" ${on ? "checked" : ""} style="width:auto"></span></label>`; }).join("")}
          <label class="li"><span>Erinnerung zu jeder Mahlzeit<br><span class="s">mit Idee und Knopf „Gegessen“</span></span><input type="checkbox" id="nRem" ${c.remind ? "checked" : ""} style="width:auto"></label></div>
        ${body(c, prof)}
        <div class="btns" style="margin-top:12px"><button class="btn block" id="nSave">Speichern</button></div>
        <p class="small muted" style="margin-top:10px">Richtwerte, keine medizinische Beratung. Bei Erkrankungen, Schwangerschaft oder Essstörungen in der Vorgeschichte bitte ärztlich begleiten lassen. <a href="#" id="nOff">Plan beenden</a></p></details>`;

    const pick = meals.map((m, i) => (di + i) % m.ideas.length);
    const ideaItems = (i) => F.food.scaleTo(F.food.parse(meals[i].ideas[pick[i]]), meals[i].kcal);
    const redraw = (i) => { const row = $$(".nmeal", root)[i], idea = meals[i].ideas[pick[i]]; $(".nm-plate", row).innerHTML = F.plate(ideaItems(i), { size: 64, seed: idea }); $(".linkish", row).textContent = idea; };
    $$("[data-idea]", root).forEach((b) => b.onclick = () => { const i = +b.dataset.idea; pick[i] = (pick[i] + 1) % meals[i].ideas.length; redraw(i); });
    $$("[data-show]", root).forEach((b) => b.onclick = () => { const i = +b.dataset.show, m = meals[i];
      F.showMeal({ title: m.ideas[pick[i]], items: ideaItems(i), kind: m.kind, onEat: async () => { await F.logRecipe({ name: m.ideas[pick[i]], kind: m.kind, items: ideaItems(i) }); F.render(); } }); });
    $$("[data-rec]", root).forEach((b) => b.onclick = () => { const r = recs.find((x) => x.id === b.dataset.rec);
      F.showMeal({ title: r.name, items: r.items, kind: r.kind, id: r.id, onEat: async () => { await F.logRecipe(r); F.render(); } }); });
    $$("[data-eat]", root).forEach((b) => b.onclick = async () => {
      if (b.dataset.id) { if (!confirm("Wieder als offen markieren?")) return; await api("entries_delete", { id: b.dataset.id }); await F.loadData(); return F.render(); }
      await F.addEntries([{ type: "meal", ts: isoLocal(), v1: 1, source: "plan", meta: { kind: b.dataset.eat, plan: c.method } }]); F.vibrate?.(20); toast(`${KIND[b.dataset.eat][0]} ✓`, "ok"); F.render(); });
    $("#nSave", root).onclick = async () => { const nc = readBody(root, { ...c });
      nc.times = Object.fromEntries($$("[data-t]", root).map((i) => [i.dataset.t, i.value]));
      nc.mealsOn = $$("[data-on]", root).filter((i) => i.checked).map((i) => i.dataset.on);
      if (!nc.mealsOn.length) return toast("Mindestens eine Mahlzeit auswählen.", "err");
      nc.remind = $("#nRem", root).checked;
      if (nc.remind && "Notification" in window && Notification.permission !== "granted") { try { await F.enablePush(); } catch (e) {} }
      await persist(nc); toast("Plan gespeichert ✓", "ok"); F.render(); };
    $("#nOff", root).onclick = async (ev) => { ev.preventDefault(); if (!confirm("Ernährungsplan beenden? Deine Einträge bleiben erhalten.")) return; await F.kvSet("nutrition", null); F.render(); };
  } };

  const body = (c, prof) => `<div class="row" style="gap:10px;flex-wrap:wrap;margin-top:12px">
      <label style="flex:1 1 90px">Geschlecht<select name="sex"><option value="m" ${c?.sex !== "w" ? "selected" : ""}>männlich</option><option value="w" ${c?.sex === "w" ? "selected" : ""}>weiblich</option></select></label>
      <label style="flex:1 1 90px">Größe (cm)<input name="height" type="number" inputmode="numeric" min="120" max="230" value="${esc(c?.height || "")}" required></label>
      <label style="flex:1 1 90px">Geburtsjahr<input name="birthYear" type="number" inputmode="numeric" min="1920" max="2015" value="${esc(c?.birthYear || prof.birthYear || "")}" required></label>
      <label style="flex:1 1 90px">Gewicht (kg)<input name="weight" type="number" inputmode="decimal" step="0.1" value="${esc(lastWeight() || c?.weight || "")}" ${lastWeight() ? "disabled title=\"aus deinen Messungen\"" : "required"}></label>
      <label style="flex:1 1 90px">Zielgewicht<input name="goalWeight" type="number" inputmode="decimal" step="0.5" value="${esc(c?.goalWeight || "")}" placeholder="optional"></label>
      <label style="flex:1 1 100%">Aktivität<select name="activity">${Object.entries(ACT).map(([k, v]) => `<option value="${k}" ${String(c?.activity || "auto") === k ? "selected" : ""}>${v}${k === "auto" ? ` (× ${fmt(autoFactor(), 2)})` : ""}</option>`).join("")}</select></label></div>`;
  const readBody = (root, c) => { const g = (n) => $(`[name=${n}]`, root)?.value;
    return Object.assign(c, { sex: g("sex"), height: +g("height") || null, birthYear: +g("birthYear") || null, weight: lastWeight() || +g("weight") || null, goalWeight: g("goalWeight") ? +String(g("goalWeight")).replace(",", ".") : null, activity: g("activity") }); };

  function chooser(root, c, prof) {
    let pick = c?.method || "defizit";
    root.innerHTML = `<section class="card"><h2>Was ist dein Ziel?</h2><p class="small muted" style="margin:-4px 0 12px">Wähle eine Methode – die App rechnet deinen Bedarf aus, plant deine Mahlzeiten und erinnert dich.</p>
      <div class="nmeth">${Object.entries(M).map(([k, m]) => `<button class="${k === pick ? "on" : ""}" data-m="${k}"><span class="ic">${F.ic(m.ic)}</span><span><b>${esc(m.n)}</b><span class="g">${esc(m.g)}</span><span class="d">${esc(m.d)}</span></span></button>`).join("")}</div></section>
      <section class="card"><h2>Deine Daten</h2>${body(c, prof)}
      <label class="li" style="padding:12px 0 0"><span>Erinnerungen zu den Mahlzeiten</span><input type="checkbox" id="nRem0" ${c?.remind !== false ? "checked" : ""} style="width:auto"></label>
      <div class="btns" style="margin-top:14px"><button class="btn block" id="nGo">${c ? "Plan übernehmen" : "Plan erstellen"}</button>${c ? `<a class="btn ghost block" href="#ernaehrung">Abbrechen</a>` : ""}</div></section>`;
    $$("[data-m]", root).forEach((b) => b.onclick = () => { pick = b.dataset.m; $$("[data-m]", root).forEach((x) => x.classList.toggle("on", x === b)); });
    $("#nGo", root).onclick = async () => { const nc = readBody(root, { ...(c || {}), active: true, method: pick, remind: $("#nRem0", root).checked, created: c?.created || today() });
      if (!nc.height || !nc.birthYear || !nc.weight) return toast("Bitte Größe, Geburtsjahr und Gewicht angeben.", "err");
      if (nc.remind && "Notification" in window && Notification.permission !== "granted") { try { await F.enablePush(); } catch (e) {} }
      await persist(nc); toast(`${M[pick].n}: Plan erstellt ✓`, "ok"); if (location.hash === "#ernaehrung") F.render(); else location.hash = "#ernaehrung"; };
  }

  /* ---------- Heute: nächste Mahlzeit ---------- */
  F.hook("heute-mid", async (el) => {
    const c = await cfg(); if (!c?.active || !c.meals?.length) return;
    const now = new Date(), hm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const done = new Set(E().filter((e) => e.type === "meal" && dayKey(e.ts) === today()).map((e) => e.meta?.kind));
    const next = c.meals.find((m) => !done.has(m.kind) && m.time >= addMin(hm, -90)) ; if (!next) return;
    const idea = next.ideas[(Math.floor(Date.now() / 864e5) + c.meals.indexOf(next)) % next.ideas.length];
    el.insertAdjacentHTML("beforeend", `<a class="card nnext" href="#ernaehrung"><span class="ic">${KI(next.kind)}</span><span><b>${esc(next.label)} · ${esc(next.time)}</b><span class="s">${esc(idea)} · ~${fmt(next.kcal)} kcal</span></span><span class="muted">›</span></a>`);
  });
  const addMin = (hm, d) => { const [h, m] = hm.split(":").map(Number), t = Math.max(0, h * 60 + m + d); return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
})();

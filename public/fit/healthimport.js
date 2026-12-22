/* Todorotech Fit – Import des Apple-Health-Exports (export.zip / export.xml), kostenlos und ohne Zusatz-App.
   Die Datei wird im Browser gestreamt und ausgewertet; an den Server gehen nur Tageswerte und Workouts. */
(() => {
  const F = window.FIT; if (!F) return;
  const T = {
    HKQuantityTypeIdentifierStepCount: "steps", HKQuantityTypeIdentifierRestingHeartRate: "rhr", HKQuantityTypeIdentifierHeartRateVariabilitySDNN: "hrv",
    HKQuantityTypeIdentifierBodyMass: "w", HKQuantityTypeIdentifierActiveEnergyBurned: "kcal", HKQuantityTypeIdentifierAppleExerciseTime: "ex",
    HKQuantityTypeIdentifierBloodPressureSystolic: "sys", HKQuantityTypeIdentifierBloodPressureDiastolic: "dia", HKCategoryTypeIdentifierSleepAnalysis: "sleep",
  };
  const SPORT = { Running: ["Run", "Laufen"], Walking: ["Walk", "Gehen"], Cycling: ["Ride", "Radfahren"], Hiking: ["Hike", "Wandern"], Swimming: ["Swim", "Schwimmen"],
    TraditionalStrengthTraining: ["WeightTraining", "Krafttraining"], FunctionalStrengthTraining: ["WeightTraining", "Krafttraining"], HighIntensityIntervalTraining: ["HIIT", "HIIT"],
    Yoga: ["Yoga", "Yoga"], Rowing: ["Rowing", "Rudern"], Elliptical: ["Elliptical", "Crosstrainer"], CoreTraining: ["Workout", "Core-Training"] };
  const ASLEEP = /AsleepCore|AsleepDeep|AsleepREM|AsleepUnspecified|SleepAnalysisAsleep"/;
  const attr = (s, k) => { const m = s.match(new RegExp(`\\b${k}="([^"]*)"`)); return m ? m[1] : null; };
  const toDate = (s) => new Date(String(s).replace(" ", "T").replace(/ ([+-]\d{2})(\d{2})$/, "$1:$2"));
  const loadFflate = () => window.fflate ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/fflate.min.js"; s.onload = ok; s.onerror = () => no(new Error("Entpacker konnte nicht geladen werden.")); document.head.appendChild(s); });

  async function parse(file, since, onProgress) {
    // je Tag und Quelle summieren (iPhone + Uhr zählen sonst doppelt), am Ende die größte Quelle nehmen
    const acc = {}, wos = [];
    const put = (d, k, src, v, mode) => { const day = (acc[d] = acc[d] || {}); const slot = (day[k] = day[k] || {});
      if (mode === "sum") slot[src] = (slot[src] || 0) + v; else if (mode === "last") slot._ = v; else (slot._l = slot._l || []).push(v); };
    let buf = "", records = 0;
    const handle = () => {
      let pos = 0;
      for (;;) {
        const r = buf.indexOf("<Record ", pos), w = buf.indexOf("<Workout ", pos);
        const i = r < 0 ? w : w < 0 ? r : Math.min(r, w); if (i < 0) { pos = Math.max(pos, buf.length - 400); break; }
        if (i === w) {
          const end = buf.indexOf("</Workout>", i), head = buf.indexOf(">", i); if (head < 0) { pos = i; break; }
          const selfClose = buf[head - 1] === "/"; if (!selfClose && end < 0) { pos = i; break; }
          const block = buf.slice(i, selfClose ? head + 1 : end + 10); pos = i + block.length;
          const open = block.slice(0, block.indexOf(">") + 1), sd = attr(open, "startDate"); if (!sd || sd.slice(0, 10) < since) continue;
          const type = (attr(open, "workoutActivityType") || "").replace("HKWorkoutActivityType", ""), sp = SPORT[type] || ["Workout", "Workout"];
          let min = parseFloat(attr(open, "duration") || "0"); const du = attr(open, "durationUnit") || "min"; if (du === "s") min /= 60; if (du === "hr" || du === "h") min *= 60;
          let km = parseFloat(attr(open, "totalDistance") || "0"); const tu = attr(open, "totalDistanceUnit") || "km";
          const dist = block.match(/<WorkoutStatistics[^>]*type="HKQuantityTypeIdentifierDistance[^"]*"[^>]*>/); if (dist) { km = parseFloat(attr(dist[0], "sum") || km); const u = attr(dist[0], "unit"); if (u === "mi") km *= 1.60934; if (u === "m") km /= 1000; } else { if (tu === "mi") km *= 1.60934; if (tu === "m") km /= 1000; }
          const hrm = block.match(/<WorkoutStatistics[^>]*type="HKQuantityTypeIdentifierHeartRate"[^>]*>/); const hr = hrm ? parseFloat(attr(hrm[0], "average") || "0") : 0;
          wos.push({ start: toDate(sd).toISOString(), min: Math.round(min), km: Math.round(km * 100) / 100, hr: Math.round(hr), sport: sp[0], name: sp[1] });
          continue;
        }
        const e = buf.indexOf(">", i); if (e < 0) { pos = i; break; }
        const tag = buf.slice(i, e); pos = e + 1;
        const tm = tag.match(/type="([^"]+)"/); const k = tm && T[tm[1]]; if (!k) continue;
        const sd = attr(tag, "startDate"); if (!sd) continue;
        records++;
        const src = attr(tag, "sourceName") || "?";
        if (k === "sleep") {
          if (!ASLEEP.test(tag)) continue; const ed = attr(tag, "endDate"); if (!ed || ed.slice(0, 10) < since) continue;
          const h = (toDate(ed) - toDate(sd)) / 36e5; if (h > 0 && h < 16) put(ed.slice(0, 10), "sleep", src, h, "sum"); continue;
        }
        const d = sd.slice(0, 10); if (d < since) continue;
        let v = parseFloat(attr(tag, "value")); if (!isFinite(v)) continue;
        const u = attr(tag, "unit");
        if (k === "w" && u === "lb") v *= 0.45359;
        if (k === "kcal" && u === "kJ") v /= 4.184;
        if (k === "steps" || k === "kcal" || k === "ex") put(d, k, src, v, "sum");
        else if (k === "w") put(d, k, src, v, "last");
        else put(d, k, src, v, "avg");
      }
      buf = buf.slice(pos);
    };

    const isZip = /\.zip$/i.test(file.name) || file.type.includes("zip");
    const dec = new TextDecoder("utf-8");
    let read = 0, found = false, lastUi = 0;
    const progress = (force) => { const now = Date.now(); if (force || now - lastUi > 250) { lastUi = now; onProgress?.({ pct: file.size ? read / file.size : 0, records, days: Object.keys(acc).length, workouts: wos.length }); } };
    const reader = file.stream().getReader();
    if (isZip) {
      await loadFflate();
      const uz = new window.fflate.Unzip(); uz.register(window.fflate.UnzipInflate);
      uz.onfile = (f) => {
        const n = f.name.toLowerCase();
        if (!/\.xml$/.test(n) || /cda|__macosx|\/\._/.test(n)) return;
        found = true;
        f.ondata = (err, chunk) => { if (err) throw err; buf += dec.decode(chunk, { stream: true }); if (buf.length > 4e6) handle(); };
        f.start();
      };
      for (;;) { const { value, done } = await reader.read(); if (done) { uz.push(new Uint8Array(0), true); break; } read += value.length; uz.push(value, false); handle(); progress(); await new Promise((r) => setTimeout(r, 0)); }
      if (!found) throw new Error("In der ZIP-Datei wurde keine export.xml gefunden. Bitte die Datei „export.zip“ aus der Health-App wählen.");
    } else {
      for (;;) { const { value, done } = await reader.read(); if (done) break; read += value.length; buf += dec.decode(value, { stream: true }); handle(); progress(); await new Promise((r) => setTimeout(r, 0)); }
    }
    buf += dec.decode(); handle(); progress(true);

    const best = (slot) => slot ? Math.max(...Object.entries(slot).filter(([s]) => !s.startsWith("_")).map(([, v]) => v)) : null;
    const avg = (slot) => slot?._l?.length ? slot._l.reduce((a, b) => a + b, 0) / slot._l.length : null;
    const days = Object.entries(acc).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, x]) => ({
      date, steps: x.steps ? Math.round(best(x.steps)) : null, restingHr: avg(x.rhr), hrv: avg(x.hrv), weight: x.w?._ ?? null,
      sleepH: x.sleep ? Math.round(best(x.sleep) * 10) / 10 : null, bpSys: avg(x.sys), bpDia: avg(x.dia),
      exerciseMin: x.ex ? Math.round(best(x.ex)) : null, activeKcal: x.kcal ? Math.round(best(x.kcal)) : null,
    })).filter((d) => Object.entries(d).some(([k, v]) => k !== "date" && v != null));
    return { days, workouts: wos, records };
  }

  F.appleImport = async (file, since, onProgress) => {
    const { days, workouts, records } = await parse(file, since, onProgress);
    if (!days.length && !workouts.length) throw new Error(records ? "Keine Werte im gewählten Zeitraum gefunden." : "Keine Apple-Health-Daten erkannt. Bitte die Datei „export.zip“ aus der Health-App wählen.");
    let saved = 0, updated = 0;
    for (let i = 0; i < Math.max(days.length, 1); i += 100) {
      const r = await F.api("ingest", { days: days.slice(i, i + 100), workouts: i === 0 ? workouts.slice(0, 400) : [] });
      saved += r.added || 0; updated += r.updated || 0; onProgress?.({ pct: 1, upload: Math.min(1, (i + 100) / Math.max(1, days.length)), days: days.length, workouts: workouts.length, records });
    }
    await F.loadData();
    return { days: days.length, workouts: workouts.length, saved, updated, from: days[0]?.date, to: days[days.length - 1]?.date };
  };
})();

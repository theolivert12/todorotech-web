/* Todorotech Fit – einheitliche Linien-Icons (24×24, Strich) und Hell/Dunkel-Modus */
(() => {
  const F = window.FIT; if (!F) return;
  const P = {
    dumbbell: "M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11",
    route: "M6 19.5a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3zM18 7.5a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3zM7.5 18H14a3.5 3.5 0 0 0 0-7h-4a3.5 3.5 0 0 1 0-7h6.5",
    scan: "M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M12 15a3 3 0 1 0 0-6a3 3 0 0 0 0 6z",
    chart: "M4 4v16h16M8 15l3.5-4 3 2.5L20 7",
    target: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM12 12h.01",
    bell: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16zM10 20.5a2.2 2.2 0 0 0 4 0",
    flag: "M5 21V4M5 4h12l-2.5 4L17 12H5",
    trophy: "M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5.5a2.5 2.5 0 0 0 2.6 3.6M16 6h2.5a2.5 2.5 0 0 1-2.6 3.6M12 13v4M9 20h6M10 17h4",
    utensils: "M7 3v7a2 2 0 0 0 2 2M5 3v5a2 2 0 0 0 2 2M9 3v5a2 2 0 0 1-2 2M7 12v9M17 21V3c-2 1.2-3 3.7-3 7.5V13h3",
    timer: "M12 21a7.5 7.5 0 1 0 0-15a7.5 7.5 0 0 0 0 15zM12 13.5V10M10 2.5h4M18.6 6.4l1.4-1.4",
    pill: "M10.5 4.5a5 5 0 0 1 7 7l-6 6a5 5 0 0 1-7-7l6-6zM8 9l7 7",
    cross: "M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z",
    pulse: "M3 12h4l2.5-6 5 12L17 12h4",
    heart: "M20.4 5.6a5 5 0 0 0-7.1 0L12 6.9l-1.3-1.3a5 5 0 0 0-7.1 7.1L12 21l8.4-8.3a5 5 0 0 0 0-7.1z",
    wind: "M3 8h10.5a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7",
    share: "M12 3v12M7.5 7.5L12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6",
    sliders: "M4 6h9M17 6h3M15 4v4M4 12h3M11 12h9M9 10v4M4 18h11M19 18h1M17 16v4",
    watch: "M8 6.5h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM9 6.5l.6-3.5h4.8l.6 3.5M9 17.5l.6 3.5h4.8l.6-3.5M12 10v2.2l1.5 1",
    users: "M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14.2A6.5 6.5 0 0 1 21.5 20",
    lock: "M6.5 10.5h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-7a1.5 1.5 0 0 1 1.5-1.5zM8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2",
    shield: "M12 3l7.5 3v5.5c0 4.5-3 8-7.5 9.5c-4.5-1.5-7.5-5-7.5-9.5V6L12 3zM9 12l2.2 2.2L15.2 10",
    file: "M13.5 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V8l-5-5zM13.5 3v5h5M12 11.5v6M9.5 15l2.5 2.5 2.5-2.5",
    logout: "M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15.5 8l4 4-4 4M19.5 12H9",
    star: "M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z",
    scale: "M5 3.5h14a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5zM8.5 9.5a5 5 0 0 1 7 0M12 9.5l1.4-2.4",
    moon: "M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
    smile: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01",
    plus: "M12 5v14M5 12h14",
    pen: "M4 20l1-4.5L16 4.5a1.8 1.8 0 0 1 2.5 0l1 1a1.8 1.8 0 0 1 0 2.5L8.5 19 4 20zM14 6.5l3.5 3.5",
    trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.5h6.4a1.5 1.5 0 0 0 1.5-1.5l.8-12M10 11v5.5M14 11v5.5",
    sun: "M12 16a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4",
    sunrise: "M12 3v4M5.6 9.6l1.4 1.4M18.4 9.6L17 11M3 18h18M7.5 18a4.5 4.5 0 0 1 9 0M2 21.5h20",
    apple: "M12 7.5c-1.5-1.5-6.5-1.8-6.5 4.5c0 4 2.5 8 4.5 8c1 0 1.2-.5 2-.5s1 .5 2 .5c2 0 4.5-4 4.5-8c0-6.3-5-6-6.5-4.5zM12 7.5c0-2 1-3.5 3-4",
    auto: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM12 3v18",
    calendar: "M5 5h14a1.5 1.5 0 0 1 1.5 1.5v12.5A1.5 1.5 0 0 1 19 20.5H5A1.5 1.5 0 0 1 3.5 19V6.5A1.5 1.5 0 0 1 5 5zM3.5 9.5h17M8 3v4M16 3v4",
    leaf: "M5 19c0-8 5-14 15-14c0 10-6 15-14 15M5 19l7-7",
    flame: "M12 21c-3.6 0-6-2.6-6-6c0-3.6 3-5.5 3-9c3 1.5 4.5 4 4.5 6c1-1 1.5-2 1.5-3.5c2 1.5 3 4 3 6.5c0 3.4-2.4 6-6 6z",
    posture: "M12 5.5a1.75 1.75 0 1 0 0-3.5a1.75 1.75 0 0 0 0 3.5zM12 7.5v7M7.5 10l4.5-1.5 4.5 1.5M12 14.5l-2.5 7M12 14.5l2.5 7",
    run: "M13.5 4.5a1.5 1.5 0 1 0 0-.01M9 21l2.5-6 3 2.5V21M6.5 12l2.5-4h5l2 3.5h3M11.5 15l1.5-7",
  };
  const ic = (n, cls = "") => `<svg viewBox="0 0 24 24" class="ic-svg ${cls}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${P[n] || P.plus}"/></svg>`;
  F.ic = ic; F.IC = P;

  /* ---------- Hell / Dunkel ---------- */
  const mq = matchMedia("(prefers-color-scheme: light)");
  const pref = () => { try { return localStorage.getItem("fitTheme") || "auto"; } catch (e) { return "auto"; } };
  function apply() {
    const p = pref(), light = p === "light" || (p === "auto" && mq.matches);
    document.documentElement.dataset.theme = light ? "light" : "dark";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#F3F5F7" : "#090B0E");
  }
  F.theme = { get: pref, set: (v) => { try { localStorage.setItem("fitTheme", v); } catch (e) {} apply(); } };
  mq.addEventListener?.("change", apply); apply();
})();

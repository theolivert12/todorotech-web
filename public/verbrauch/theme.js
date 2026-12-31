/* Vor dem ersten Zeichnen, damit nichts aufblitzt */
try { const t = localStorage.getItem("hv_theme"); if (t) document.documentElement.dataset.theme = t; } catch (e) { /* Speicher gesperrt */ }

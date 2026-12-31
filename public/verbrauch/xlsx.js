/* Liest Excel-Dateien (.xlsx) ohne Fremdbibliothek: ZIP auspacken, Tabellen als Zeilen zurückgeben */
const Xlsx = (() => {
  async function unzip(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf), files = {}; let e = buf.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error("Keine gültige Excel-Datei.");
    let p = v.getUint32(e + 16, true);
    for (let n = v.getUint16(e + 10, true); n--;) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), loc = v.getUint32(p + 42, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
      const start = loc + 30 + v.getUint16(loc + 26, true) + v.getUint16(loc + 28, true), raw = u.slice(start, start + size);
      files[name] = async () => (method === 0 ? new TextDecoder().decode(raw) : new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text());
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return files;
  }
  const xml = (t) => new DOMParser().parseFromString(t, "application/xml"), all = (n, t) => [...n.getElementsByTagNameNS("*", t)];
  async function read(buf) {
    const f = await unzip(buf), get = async (n) => (f[n] ? xml(await f[n]()) : null), book = await get("xl/workbook.xml"), rels = await get("xl/_rels/workbook.xml.rels"), strings = await get("xl/sharedStrings.xml"), styles = await get("xl/styles.xml");
    if (!book) throw new Error("Keine gültige Excel-Datei.");
    const text = (n) => all(n, "t").map((x) => x.textContent).join(""), shared = strings ? all(strings, "si").map(text) : [], base = all(book, "workbookPr")[0]?.getAttribute("date1904") === "1" ? 24107 : 25569;
    /* Welche Zellformate sind Datumsformate? */
    const own = Object.fromEntries(styles ? all(styles, "numFmt").map((x) => [x.getAttribute("numFmtId"), x.getAttribute("formatCode").replace(/"[^"]*"|\[[^\]]*\]/g, "")]) : []);
    const isDate = styles ? all(all(styles, "cellXfs")[0], "xf").map((x) => { const id = x.getAttribute("numFmtId"); return own[id] ? /[dy]/i.test(own[id]) : (+id >= 14 && +id <= 17) || +id === 22; }) : [];
    const target = Object.fromEntries(all(rels, "Relationship").map((r) => [r.getAttribute("Id"), r.getAttribute("Target").replace(/^\/?(xl\/)?/, "xl/")])), out = [];
    for (const s of all(book, "sheet")) {
      const d = await get(target[s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || s.getAttribute("r:id")]); if (!d) continue;
      const rows = all(d, "row").map((r) => { const o = []; for (const c of all(r, "c")) {
        const ref = (c.getAttribute("r") || "").replace(/\d/g, ""), i = ref ? [...ref].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1 : o.length, t = c.getAttribute("t"), v = all(c, "v")[0]?.textContent ?? "";
        while (o.length < i) o.push("");
        o[i] = t === "s" ? shared[+v] ?? "" : t === "inlineStr" ? text(c) : v !== "" && isDate[+c.getAttribute("s")] ? new Date(Math.floor(+v - base) * 864e5).toISOString().slice(0, 10) : t === "str" || t === "d" || v === "" ? v : String(+(+v).toFixed(6)).replace(".", ","); /* Komma: eindeutig dezimal */
      } return o; });
      out.push({ name: s.getAttribute("name"), rows });
    }
    return out;
  }
  return { read };
})();

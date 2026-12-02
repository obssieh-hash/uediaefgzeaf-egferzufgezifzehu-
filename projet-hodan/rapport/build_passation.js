// PASSATION_IA.md -> Passation_Projet_Hodan.docx (même charte que le rapport)
const fs = require("fs"), path = require("path");
const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, BorderStyle, Footer, Header, PageNumber, LevelFormat, TabStopType, TableLayoutType, VerticalAlign } = require("docx");
const B = path.join(__dirname, "..");
const md = fs.readFileSync(path.join(B, "PASSATION_IA.md"), "utf8").split("\n");
const NAVY = "1F3864", TEAL = "1F6F8B", LINE = "BFC7D1", FONT = "Calibri", MONO = "Consolas", W = 9354;

// texte en ligne : **gras**, `code`
function runs(s, base = {}) {
  const out = []; const re = /(\*\*[^*]+\*\*|`[^`]+`)/g; let last = 0, m;
  s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(new TextRun({ text: s.slice(last, m.index), font: FONT, size: 21, ...base }));
    const tok = m[0];
    if (tok.startsWith("**")) out.push(new TextRun({ text: tok.slice(2, -2), font: FONT, size: 21, bold: true, ...base }));
    else out.push(new TextRun({ text: tok.slice(1, -1), font: MONO, size: 18, color: "8B1A1A", ...base }));
    last = m.index + tok.length;
  }
  if (last < s.length) out.push(new TextRun({ text: s.slice(last), font: FONT, size: 21, ...base }));
  return out;
}
const brd = { style: BorderStyle.SINGLE, size: 4, color: LINE };
function table(rows) {
  const n = rows[0].length;
  const lens = rows[0].map((_, i) => Math.max(...rows.map(r => (r[i] || "").length)));
  const tot = lens.reduce((a, b) => a + Math.max(b, 6), 0);
  const widths = lens.map(l => Math.round(W * Math.max(l, 6) / tot)); widths[n - 1] = W - widths.slice(0, -1).reduce((a, b) => a + b, 0);
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED,
    rows: rows.map((r, ri) => new TableRow({ tableHeader: ri === 0, cantSplit: true, children: r.map((c, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
      borders: { top: brd, left: brd, bottom: brd, right: brd }, margins: { top: 40, bottom: 40, left: 80, right: 80 },
      shading: { type: ShadingType.CLEAR, color: "auto", fill: ri === 0 ? NAVY : (ri % 2 ? "FFFFFF" : "F5F8FC") },
      children: [new Paragraph({ spacing: { after: 0 }, children: runs(c.trim(), ri === 0 ? { bold: true, color: "FFFFFF", size: 18 } : { size: 18 }) })] })) })) });
}
const body = []; let i = 0, numInst = 0, inNum = false;
while (i < md.length) {
  let l = md[i];
  if (l.startsWith("```")) {
    const code = []; i++;
    while (i < md.length && !md[i].startsWith("```")) code.push(md[i++]);
    i++;
    code.forEach(c => body.push(new Paragraph({ spacing: { after: 0, line: 220 }, shading: { type: ShadingType.CLEAR, color: "auto", fill: "F3F4F6" },
      border: { left: { style: BorderStyle.SINGLE, size: 18, color: TEAL, space: 6 } },
      children: [new TextRun({ text: c || " ", font: MONO, size: 16 })] })));
    body.push(new Paragraph({ spacing: { after: 100 }, children: [] })); continue;
  }
  if (l.startsWith("|")) {
    const rows = [];
    while (i < md.length && md[i].startsWith("|")) {
      if (!/^\|[\s:|-]+\|$/.test(md[i])) rows.push(md[i].slice(1, -1).split("|"));
      i++;
    }
    body.push(table(rows), new Paragraph({ spacing: { after: 140 }, children: [] })); continue;
  }
  if (!/^\d+\. /.test(l)) inNum = false;
  if (l.startsWith("# ")) { i++; continue; }  // titre principal -> page de garde
  else if (l.startsWith("## ")) body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(l.slice(3))] }));
  else if (l.startsWith("### ")) body.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(l.slice(4))] }));
  else if (l.startsWith("> ")) {
    const q = []; while (i < md.length && md[i].startsWith(">")) q.push(md[i++].replace(/^>\s?/, ""));
    body.push(new Paragraph({ spacing: { after: 160 }, shading: { type: ShadingType.CLEAR, color: "auto", fill: "EEF5FA" },
      border: { left: { style: BorderStyle.SINGLE, size: 30, color: TEAL, space: 8 } }, children: runs(q.join(" "), { italics: true }) }));
    continue;
  }
  else if (/^\s*- /.test(l)) body.push(new Paragraph({ numbering: { reference: "puces", level: 0 }, spacing: { after: 50 }, children: runs(l.replace(/^\s*- /, "")) }));
  else if (/^\d+\. /.test(l)) { if (!inNum) { numInst++; inNum = true; }
    body.push(new Paragraph({ numbering: { reference: "numeros", level: 0, instance: numInst }, spacing: { after: 50 }, children: runs(l.replace(/^\d+\. /, "")) })); }
  else if (l.trim() === "---" || l.trim() === "") { }
  else body.push(new Paragraph({ spacing: { after: 100, line: 276 }, alignment: AlignmentType.JUSTIFIED, children: runs(l) }));
  i++;
}
const garde = [
  new Paragraph({ spacing: { before: 2600, after: 120 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: "DOCUMENT DE PASSATION", font: FONT, size: 26, bold: true, color: TEAL })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: "Projet Université Hodan", font: FONT, size: 56, bold: true, color: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: TEAL, space: 8 } },
    children: [new TextRun({ text: "M2 Sécurité Réseau · sujet n° 3 · reprise du projet par une autre session d’IA", font: FONT, size: 24, italics: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new TextRun({ text: "Dépôt : obssieh-hash/uediaefgzeaf-egferzufgezifzehu-", font: FONT, size: 20 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new TextRun({ text: "Branche : claude/quirky-mayer-kavzqf · dossier projet-hodan/", font: FONT, size: 20 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Novembre 2026", font: FONT, size: 20, color: "7F7F7F" })] }),
];
const hs = (size, color, before, after, border) => ({ run: { font: FONT, size, bold: true, color },
  paragraph: { spacing: { before, after }, keepNext: true, keepLines: true, ...(border ? { border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: TEAL, space: 4 } } } : {}) } });
const ftr = new Footer({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: W }],
  children: [new TextRun({ text: "Passation — Projet Université Hodan", font: FONT, size: 16, color: "7F7F7F" }),
    new TextRun({ font: FONT, size: 16, color: "7F7F7F", children: ["\tPage ", PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES] })] })] });
const doc = new Document({ title: "Passation — Projet Université Hodan",
  styles: { default: { document: { run: { font: FONT, size: 21 } }, heading1: hs(30, NAVY, 360, 160, true), heading2: hs(24, TEAL, 240, 100) } },
  numbering: { config: [
    { reference: "puces", levels: [{ level: 0, format: LevelFormat.BULLET, text: "▪", alignment: AlignmentType.LEFT, style: { run: { color: TEAL }, paragraph: { indent: { left: 500, hanging: 260 } } } }] },
    { reference: "numeros", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 300 } } } }] }] },
  sections: [{ properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1200, bottom: 1100, left: 1418, right: 1134 } } },
    footers: { default: ftr, first: new Footer({ children: [] }) }, headers: { first: new Header({ children: [] }) },
    children: [...garde, new Paragraph({ pageBreakBefore: true, children: [] }), ...body] }] });
Packer.toBuffer(doc).then(b => { const o = path.join(__dirname, "Passation_Projet_Hodan.docx"); fs.writeFileSync(o, b); console.log("écrit", o); });

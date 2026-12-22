import {
  clip, closePath, degrees, endPath, lineTo, moveTo, PDFDocument, PDFOperator, PDFOperatorNames, popGraphicsState, pushGraphicsState, rgb,
  setDashPattern, setFillingColor, setLineWidth, setStrokingColor, StandardFonts, stroke, type PDFFont, type PDFPage,
} from "pdf-lib";
import { fontSize, PAPER, PENS, type Line, type Prim, type Sheet } from "@/lib/tekening/sheets";

const MM = 72 / 25.4;
const colour = (hex: string) => rgb(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));

/** The standard PDF fonts only know Western European characters. */
const safe = (font: PDFFont, s: string) =>
  [...s].map((c) => { try { font.encodeText(c); return c; } catch { return "?"; } }).join("");

function draw(page: PDFPage, prims: Prim[], fonts: { normal: PDFFont; bold: PDFFont }) {
  const pen = (l: Line) => [setLineWidth(PENS[l].w * MM), setStrokingColor(colour(PENS[l].c)), setDashPattern((PENS[l].dash ?? []).map((v) => v * MM), 0)];
  for (const p of prims) {
    if (p.k === "line") {
      page.pushOperators(...pen(p.line), moveTo(p.a[0] * MM, p.a[1] * MM), lineTo(p.b[0] * MM, p.b[1] * MM), stroke());
    } else if (p.k === "poly") {
      const path = p.loops.flatMap((l) => [...l.map(([x, y], i) => (i ? lineTo : moveTo)(x * MM, y * MM)), closePath()]);
      if (p.fill) page.pushOperators(setFillingColor(colour(p.fill)), ...path, PDFOperator.of(PDFOperatorNames.FillEvenOdd));
      page.pushOperators(...pen(p.line), ...path, stroke());
    } else if (p.k === "clip") {
      const [a, b, c, d] = p.r.map((v) => v * MM);
      page.pushOperators(pushGraphicsState(), moveTo(a, b), lineTo(c, b), lineTo(c, d), lineTo(a, d), closePath(), clip(), endPath());
      draw(page, p.items, fonts);
      page.pushOperators(popGraphicsState());
    } else {
      const font = p.bold ? fonts.bold : fonts.normal, size = fontSize(p.h) * MM, s = safe(font, p.s), back = p.al === "l" ? 0 : font.widthOfTextAtSize(s, size) / (p.al === "c" ? 2 : 1);
      const t = ((p.rot ?? 0) * Math.PI) / 180;
      page.drawText(s, { x: p.at[0] * MM - back * Math.cos(t), y: p.at[1] * MM - back * Math.sin(t), size, font, rotate: degrees(p.rot ?? 0) });
    }
  }
}

export async function sheetsToPdf(sheets: Sheet[], title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setAuthor("Zebrano Studio");
  const fonts = { normal: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
  for (const s of sheets) draw(doc.addPage([PAPER[0] * MM, PAPER[1] * MM]), s.prims, fonts);
  return doc.save();
}

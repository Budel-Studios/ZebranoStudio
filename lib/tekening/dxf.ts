import type { Line, Prim } from "@/lib/tekening/sheets";

/** DXF R12 (opens in every CAD program), 1:1 in mm, one layer per line type. */
const LAYERS: Array<[string, number, string]> = [
  ["SNIJ", 7, "CONTINUOUS"], ["ZICHT", 7, "CONTINUOUS"], ["DUN", 8, "CONTINUOUS"], ["VERBORGEN", 4, "DASHED"], ["AS", 1, "DASHDOT"],
  ["MAAT", 3, "CONTINUOUS"], ["ARCERING", 8, "CONTINUOUS"], ["TEKST", 7, "CONTINUOUS"],
];
const LTYPES: Array<[string, string, number[]]> = [
  ["CONTINUOUS", "", []], ["DASHED", "__ __ __", [30, -15]], ["DASHDOT", "____ . ____", [90, -18, 15, -18]],
];

export function primsToDxf(prims: Prim[]): Uint8Array<ArrayBuffer> {
  const out: string[] = [], g = (...v: Array<string | number>) => { for (let i = 0; i < v.length; i += 2) out.push(String(v[i]), String(v[i + 1])); };
  const n = (v: number) => String(Math.round(v * 1e4) / 1e4), layer = (l: Line) => l.toUpperCase();
  const flat = prims.flatMap((p) => (p.k === "clip" ? p.items : [p]));
  const pts = flat.flatMap((p) => (p.k === "poly" ? p.loops.flat() : p.k === "line" ? [p.a, p.b] : []));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), low = (v: number[]) => v.reduce((a, b) => Math.min(a, b), 0), high = (v: number[]) => v.reduce((a, b) => Math.max(a, b), 0);
  g(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 9, "$DWGCODEPAGE", 3, "ANSI_1252");
  g(9, "$EXTMIN", 10, n(low(xs)), 20, n(low(ys)), 30, 0, 9, "$EXTMAX", 10, n(high(xs)), 20, n(high(ys)), 30, 0, 9, "$LTSCALE", 40, 1, 0, "ENDSEC");
  g(0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LTYPE", 70, LTYPES.length);
  for (const [name, text, dash] of LTYPES) {
    g(0, "LTYPE", 2, name, 70, 0, 3, text, 72, 65, 73, dash.length, 40, dash.reduce((a, b) => a + Math.abs(b), 0));
    for (const d of dash) g(49, d);
  }
  g(0, "ENDTAB", 0, "TABLE", 2, "LAYER", 70, LAYERS.length);
  for (const [name, colour, type] of LAYERS) g(0, "LAYER", 2, name, 70, 0, 62, colour, 6, type);
  g(0, "ENDTAB", 0, "TABLE", 2, "STYLE", 70, 1, 0, "STYLE", 2, "STANDARD", 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 2.5, 3, "arial.ttf", 4, "", 0, "ENDTAB", 0, "ENDSEC");
  g(0, "SECTION", 2, "ENTITIES");
  for (const p of flat) {
    if (p.k === "line") g(0, "LINE", 8, layer(p.line), 10, n(p.a[0]), 20, n(p.a[1]), 30, 0, 11, n(p.b[0]), 21, n(p.b[1]), 31, 0);
    else if (p.k === "poly")
      for (const l of p.loops) {
        g(0, "POLYLINE", 8, layer(p.line), 66, 1, 10, 0, 20, 0, 30, 0, 70, 1);
        for (const [x, y] of l) g(0, "VERTEX", 8, layer(p.line), 10, n(x), 20, n(y), 30, 0);
        g(0, "SEQEND", 8, layer(p.line));
      }
    else if (p.k === "text") {
      const [x, y] = p.at.map(n);
      g(0, "TEXT", 8, "TEKST", 10, x, 20, y, 30, 0, 40, n(p.h), 1, p.s, 50, p.rot ?? 0, 7, "STANDARD");
      if (p.al !== "l") g(72, p.al === "c" ? 1 : 2, 11, x, 21, y, 31, 0);
    }
  }
  g(0, "ENDSEC", 0, "EOF");
  const text = out.join("\r\n") + "\r\n";
  return Uint8Array.from(text, (c) => (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63));
}

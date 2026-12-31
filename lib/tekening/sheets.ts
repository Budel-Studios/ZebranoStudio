import {
  acrossAt, type Detail, glassList, leafWeight, LT, mouldLoops, nl, partList, rectPts, sectionH, sectionV, woodVolume, type Door, type Pane, type Part, type Pt, type Rect, type Span, techDesign, uprightAt,
} from "@/lib/tekening/model";
import { handle } from "@/lib/tekening/handles";
import { holeOutline, PROFILES } from "@/lib/profiel";

/**
 * Turns a door into drawings: A3 sheets (front view and vertical section,
 * horizontal section with details, a second sheet of details when they do not
 * fit, parts list) and a 1:1 set for CAD. The result is a list of plain shapes, so the screen (SVG), the PDF and
 * the DXF all show exactly the same drawing. Paper: mm, origin bottom-left.
 */

export type Line = "snij" | "zicht" | "dun" | "verborgen" | "maat" | "as" | "arcering";
export type Prim =
  | { k: "poly"; loops: Pt[][]; line: Line; fill?: string }
  | { k: "line"; a: Pt; b: Pt; line: Line }
  | { k: "text"; at: Pt; s: string; h: number; al: "l" | "c" | "r"; bold?: boolean; rot?: number }
  | { k: "clip"; r: Rect; items: Prim[] };

export const PAPER: [number, number] = [420, 297];
export const PENS: Record<Line, { w: number; c: string; dash?: number[] }> = {
  snij: { w: 0.5, c: "#000000" }, zicht: { w: 0.25, c: "#000000" }, dun: { w: 0.13, c: "#595959" }, arcering: { w: 0.07, c: "#735440" },
  verborgen: { w: 0.18, c: "#000000", dash: [2, 1] }, maat: { w: 0.13, c: "#595959" }, as: { w: 0.13, c: "#000000", dash: [6, 1.2, 1, 1.2] },
};
/** Font size in mm for a nominal text height. */
export const fontSize = (h: number) => h * 1.4;

const WOOD = "#dbc2a8", LIGHT = "#f2e8de", WALL = "#e6e6e6", STEEL = "#6b7885", FITTING = "#b8bdc2", GLASS = "#d4e8eb";
const GLASS_FILL: Partial<Record<Pane["glass"], string>> = { rook: "#9e9e9c", grijs: "#b4b9bd", brons: "#c9b49f", satijn: "#e9eded" };
const glassFill = (g: Pane) => GLASS_FILL[g.glass] ?? GLASS;
const wavy = (g: Pane) => g.glass === "ribbel" || g.glass === "blokjes";

/** A view at scale 1:sc; `k` = drawing units per mm on paper, for text and dimensions. */
class View {
  constructor(public out: Prim[], readonly ox: number, readonly oy: number, readonly sc: number, readonly k = sc) {}
  p([x, y]: Pt): Pt { return [this.ox + x / this.sc, this.oy + y / this.sc]; }
  poly(loops: Pt[][], line: Line = "zicht", fill?: string, hatch = false) {
    const q = loops.map((l) => l.map((a) => this.p(a)));
    if (!hatch) { this.out.push({ k: "poly", loops: q, line, fill }); return; }
    this.out.push({ k: "poly", loops: q, line, fill });
    // At 1:1 for CAD the outline is enough.
    if (this.sc !== 1) this.out.push(...hatchLines(q, 1.6));
  }
  rect(r: Rect, line: Line = "zicht", fill?: string) { this.poly([rectPts(r)], line, fill); }
  line(a: Pt, b: Pt, line: Line = "zicht") { this.out.push({ k: "line", a: this.p(a), b: this.p(b), line }); }
  text(at: Pt, s: string, h = 2.5, al: "l" | "c" | "r" = "l", bold = false, rot = 0) {
    this.out.push({ k: "text", at: this.p(at), s, h: (h * this.k) / this.sc, al, bold, rot });
  }
  dim([a, b]: Span, at: number, vert = false, from?: number | ((q: number) => number), under = false) {
    const { k } = this, X = (u: number, v: number): Pt => (vert ? [v, u] : [u, v]), s = nl(Math.abs(b - a));
    this.line(X(a, at), X(b, at), "maat");
    for (const q of [a, b]) {
      const m = X(q, at), ext = typeof from === "function" ? from(q) : from;
      this.line([m[0] - 0.8 * k, m[1] - 0.8 * k], [m[0] + 0.8 * k, m[1] + 0.8 * k], "zicht");
      if (ext !== undefined) this.line(X(q, ext + (at > ext ? 1.5 : -1.5) * k), X(q, at + (at > ext ? 1.2 : -1.2) * k), "maat");
    }
    // A number that does not fit between the ticks moves one line up, or to the other side of the line.
    const off = (under ? -2.8 : this.tight([a, b]) ? 3.4 : 0.8) * k, m = X((a + b) / 2, at + (vert ? -off : off));
    this.text(m, s, 2, "c", false, vert ? 90 : 0);
  }
  private room = (s: Span) => nl(Math.abs(s[1] - s[0])).length * 1.6 + 1;
  private tight = (s: Span) => Math.abs(s[1] - s[0]) / this.k < this.room(s);
  /** A row of dimensions. Clearances between door and side light are in the list of sizes; here they would cover the numbers next to them. */
  chain(list: Span[], at: number, vert = false, from?: number | ((q: number) => number)) {
    let last: Span | null = null;
    for (const s of list) {
      const small = this.tight(s), hit: boolean = small && !!last && (s[0] + s[1] - last[0] - last[1]) / 2 / this.k < (this.room(s) + this.room(last)) / 2;
      if (list.length > 1 && s[1] - s[0] < 10 && small) continue;
      this.dim(s, at, vert, from, hit);
      if (small) last = hit ? null : s;
    }
  }
}

/** 45° hatch inside closed loops, as separate lines. */
function hatchLines(loops: Pt[][], step: number): Prim[] {
  const out: Prim[] = [], all = loops.flat(), c = (p: Pt) => p[1] - p[0], lo = Math.min(...all.map(c)), hi = Math.max(...all.map(c));
  for (let v = Math.ceil(lo / step) * step + 0.013; v < hi; v += step) {
    const hits: number[] = [];
    for (const l of loops)
      l.forEach((a, i) => {
        const b = l[(i + 1) % l.length], da = c(a) - v, db = c(b) - v;
        if (da > 0 !== db > 0) hits.push(a[0] + (da / (da - db)) * (b[0] - a[0]));
      });
    hits.sort((a, b) => a - b);
    for (let i = 0; i + 1 < hits.length; i += 2) out.push({ k: "line", a: [hits[i], hits[i] + v], b: [hits[i + 1], hits[i + 1] + v], line: "arcering" });
  }
  return out;
}

const roundRect = (r: Rect, q: number): Pt[] =>
  ([[r[2] - q, r[3] - q, 0], [r[0] + q, r[3] - q, 90], [r[0] + q, r[1] + q, 180], [r[2] - q, r[1] + q, 270]] as const).flatMap(([x, y, a]) =>
    Array.from({ length: 7 }, (_, i): Pt => { const t = ((a + i * 15) * Math.PI) / 180; return [x + q * Math.cos(t), y + q * Math.sin(t)]; }));

function front(v: View, d: Door) {
  const items = [
    ...d.parts.filter((p) => (p.y0 < 60 || p.group === "Zijlicht" || p.group === "Bovenlicht" || (p.leaf && p.group !== "Kozijn" && p.y0 < 128)) && !p.hidden && p.group !== "Glaslatten").map((p) => ({ y: p.y0 + (p.name === "Hoekstuk met boog" ? 0.5 : 0), p, g: null as Pane | null })), // corner pieces sit behind the frame of the leaf
    ...d.glass.map((g) => ({ y: g.y, p: null as Part | null, g })),
  ].sort((a, b) => b.y - a.y);
  for (const { p, g } of items) {
    if (p?.name === "Geribbeld paneel") {
      v.rect(p.r, "zicht", LIGHT);
      for (const c of p.cuts) if (c.r[2] - c.r[0] < 5 && c.y0 < 0) v.line([(c.r[0] + c.r[2]) / 2, p.r[1]], [(c.r[0] + c.r[2]) / 2, p.r[3]], "dun");
      continue;
    }
    if (p) { v.poly([p.poly ?? (p.round ? roundRect(p.r, p.round) : rectPts(p.r))], "zicht", ["Roeden", "Staven", "Beslag in hout"].includes(p.group) ? WOOD : LIGHT); continue; }
    if (!g) continue;
    const [a, b, c, e] = g.r, s = g.glass === "blokjes" ? 45 : 24;
    v.poly([g.poly ?? rectPts(g.r)], "zicht", glassFill(g));
    if (wavy(g) && !g.across) for (let x = a + s; x < c - 2; x += s) for (const [p, q] of uprightAt(g, x)) v.line([x, p], [x, q], "dun");
    if (g.across || g.glass === "blokjes") for (let z = b + s; z < e - 2; z += s) for (const [p, q] of acrossAt(g, z)) v.line([p, z], [q, z], "dun");
  }
  // Moulded edges: where they start on the face, with the mitres in the corners.
  const id = techDesign(d.input.design).slim!.profile;
  if (id) for (const m of d.mouldings) {
    const t = PROFILES[id].width, outer = holeOutline(m, t), inner = holeOutline(m), n = outer.length;
    outer.forEach((a, k) => {
      const b = outer[(k + 1) % n], closing = m.flat && Math.abs(a[0] - b[0]) < 0.01 && Math.abs(Math.abs(a[0] - m.flat.x) - t) < 0.01 && m.flat;
      if (!closing) v.line(a, b, "dun");
      else { const s = Math.sign(b[1] - a[1]), [lo, hi] = closing.z; v.line(a, [a[0], s > 0 ? lo : hi], "dun"); v.line([a[0], s > 0 ? hi : lo], b, "dun"); }
      if (k < 2 || (!m.arch && k < 4)) v.line(inner[k], a, "dun");
    });
  }
  for (const l of d.leaves) {
    const [x0, z0, x1, z1] = l.r, m = (z0 + z1) / 2;
    if (l.slide !== undefined) {
      const s = Math.sign(l.slide), from = s > 0 ? x1 : x0, tip = from + l.slide - s * 160;
      v.rect([x0 + l.slide, z0, x1 + l.slide, z1], "verborgen");
      v.line([from + s * 60, m], [tip, m]);
      for (const q of [25, -25]) v.line([tip, m], [tip - s * 60, m + q]);
    } else if (l.axis !== undefined && l.free !== undefined) {
      v.line([l.free, z0], [l.axis, m], "as");
      // With a round top the line ends where the leaf stops being straight.
      v.line([l.free, d.parts.some((p) => p.name.startsWith("Boogsegment met")) ? z1 - (x1 - x0) / 2 : z1], [l.axis, m], "as");
    }
  }
  const [a, b] = extent(d);
  v.line([a - 12 * v.k, 0], [b + 12 * v.k, 0], "snij");
}
/** Left and right end of the front view, open position of a sliding door included. */
function extent(d: Door): Span {
  const xs = [...d.parts.flatMap((p) => [p.r[0], p.r[2]]), ...d.leaves.flatMap((l) => (l.slide ? [l.r[0] + l.slide, l.r[2] + l.slide] : []))];
  return [Math.min(0, ...xs), Math.max(d.W, ...xs)];
}
/** Gap between frame and wall. */
const slack = (d: Door) => (d.hasFrame ? 10 : 0);

function drawSection(v: View, p: Part, loops: Pt[][]) {
  if (!loops.length) return;
  if (p.mat === "hout") for (const l of splitLoops(loops)) v.poly(l, "snij", WOOD, true);
  else v.poly(loops, "zicht", p.mat === "staal" ? STEEL : FITTING);
}
/** Separate pieces get their own outline; a hole stays with its piece (only steel tubes have one). */
const splitLoops = (loops: Pt[][]) => loops.map((l) => [l]);

function glassSection(v: View, g: Pane, a: number, b: number, map: (u: number, y: number) => Pt) {
  if (!wavy(g) || g.across) { v.poly([[map(a, g.y), map(b, g.y), map(b, g.y + 8), map(a, g.y + 8)]], "zicht", glassFill(g)); return; }
  const c = g.glass === "ribbel" ? 12 : 15, n = Math.max(8, Math.round(((b - a) / c) * 8));
  const top = Array.from({ length: n + 1 }, (_, i): Pt => { const u = ((b - a) * i) / n; return map(a + u, g.y + 1.6 * Math.cos((u * 2 * Math.PI) / c)); });
  v.poly([[...top, map(b, g.y + 7), map(a, g.y + 7)]], "zicht", glassFill(g));
}
/** Horizontal section, front of the door at the top. */
function horizontal(v: View, d: Door) {
  const flip = (loops: Pt[][]) => loops.map((l) => l.map(([x, y]): Pt => [x, -y])), w = slack(d);
  if (d.hasOpening) for (const [a, b] of [[-w - 160, -w], [d.W + w, d.W + w + 160]]) v.rect([a, -d.wy[1], b, -d.wy[0]], "snij", WALL);
  for (const p of d.parts) drawSection(v, p, flip(mouldLoops(d, p, sectionH(p, d.hz), d.hz)));
  for (const g of d.glass) for (const [a, b] of acrossAt(g, d.hz)) glassSection(v, g, a, b, (x, y) => [x, -y]);
}
function vertical(v: View, d: Door, x: number) {
  if (d.hasOpening) v.rect([d.wy[0], d.H + slack(d), d.wy[1], d.H + slack(d) + 200], "snij", WALL);
  else v.rect([-90, d.H, 150, d.H + 80], "snij", WALL);
  v.line([Math.min(-120, d.wy[0] - 30), 0], [d.wy[1] + 80, 0], "snij");
  for (const p of d.parts) drawSection(v, p, mouldLoops(d, p, sectionV(p, x), x, true));
  for (const g of d.glass) for (const [a, b] of uprightAt(g, x)) {
    if (g.across) glassSection(v, { ...g, across: false }, a, b, (z, y) => [y, z]);
    else { const q = wavy(g) ? -0.8 : 0; v.rect([g.y + q, a, g.y + (wavy(g) ? 7 : 8), b], "zicht", glassFill(g)); }
  }
}
/** Rows of dimensions under a view. A line that would cross the numbers of the first row stays short. */
function rows(v: View, chains: Span[][], base: number, first: number, step: number) {
  const row = chains[0] ?? [];
  chains.forEach((c, i) => {
    const at = base - (first + i * step) * v.k;
    v.chain(c, at, false, (q) => (i > 0 && row.some(([a, b]) => q > a + 0.5 && q < b - 0.5) ? at + 4 * v.k : base));
  });
}
function frontDims(v: View, d: Door) {
  const [left, right] = extent(d), { k } = v, edge = Math.min(0, left), high = Math.max(d.H, d.top);
  rows(v, d.hd, 0, 6, 6.5);
  d.vd.forEach((c, i) => v.chain(c, edge - (6 + i * 6.5) * k, true, edge));
  d.hTop.forEach((s) => v.dim(s, high + 6 * k, false, high));
  for (const { c, r, deg } of d.radii) {
    const a = (deg * Math.PI) / 180, end: Pt = [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)], m = 1.5 * k;
    v.line(c, end, "maat"); v.line([c[0] - m, c[1]], [c[0] + m, c[1]], "maat"); v.line([c[0], c[1] - m], [c[0], c[1] + m], "maat");
    v.text([(c[0] + end[0]) / 2, (c[1] + end[1]) / 2 + k], `R ${nl(r)}`, 2, "c");
  }
  v.chain(d.vRight, right + 7 * k, true, right);
}

export type SheetInfo = { project: string; date: string };
export type Sheet = { title: string; prims: Prim[] };

const pickScale = (need: number, scales: number[]) => scales.find((s) => s >= need) ?? scales[scales.length - 1];

/** Break text into lines that fit `w` mm at text height `h`. */
function wrap(s: string, w: number, h: number): string[] {
  const max = w / (fontSize(h) * 0.5), out = [""];
  for (const word of s.split(" ")) {
    const last = out[out.length - 1];
    if (last && last.length + word.length + 1 > max) out.push(word);
    else out[out.length - 1] = last ? `${last} ${word}` : word;
  }
  return out;
}

type Page = { n: number; of: number; info: SheetInfo };
function sheetFrame(d: Door, { n, of, info }: Page, title: string, scale: string): View {
  const v = new View([], 0, 0, 1);
  v.rect([10, 10, 410, 287], "snij");
  v.rect([250, 10, 410, 40], "snij", "#ffffff");
  for (const [a, b] of [[[250, 22], [410, 22]], [[250, 34], [410, 34]], [[330, 10], [330, 22]], [[370, 10], [370, 34]]] as Array<[Pt, Pt]>) v.line(a, b);
  v.text([253, 36], info.project ? `Project: ${info.project.slice(0, 70)}` : "Project:", 1.9);
  v.text([253, 28.6], "ZEBRANO STUDIO", 2.6, "l", true);
  v.text([253, 24.2], `${d.nr}  ${d.title}`, 1.9);
  v.text([253, 17], title, 1.9, "l", true);
  v.text([253, 12.8], "Maten in mm. Concept, niet voor productie", 1.7);
  v.text([333, 17], "Schaal", 1.6); v.text([333, 12.8], scale, 1.8, "l", true);
  v.text([373, 17], "Datum", 1.6); v.text([373, 12.8], info.date, 2, "l", true);
  v.text([373, 30], "Blad", 1.6); v.text([373, 25], `${n} / ${of}`, 2.6, "l", true);
  return v;
}
type Block = [string, string[]];
function blocks(v: View, list: Block[], x: number, y: number, w: number, bullets = false) {
  for (const [head, lines] of list) {
    v.text([x, y], head, 2.3, "l", true);
    y -= 5.2;
    for (const l of lines) wrap(l, w - 3, 1.9).forEach((s, i) => {
      if (bullets && i === 0) v.text([x, y], "•", 1.9);
      v.text([x + (bullets ? 3 : 0), y], s, 1.9);
      y -= 4.7;
    });
    y -= 3.5;
  }
}

function sheet1(d: Door, on: Page): Sheet {
  const [x0, x1] = extent(d), high = Math.max(d.H, d.top), vd = d.vd.length;
  const left = 17 + 6.5 * vd, right = d.vRight.length ? 22 : 16, vWidth = d.hasOpening ? d.wy[1] - Math.min(0, d.wy[0]) : 240;
  // Room for the front view next to the section and at least 72 mm of text.
  const need = Math.max((x1 - x0 + vWidth) / (396 - left - right - 50 - 72), high / 182);
  const sc = pickScale(need, [10, 15, 20, 25, 30, 40, 50]), title = "Aanzicht en verticale doorsnede";
  const page = sheetFrame(d, on, title, `1:${sc} (A3)`), ox = 13 + left - x0 / sc, oy = 76;
  const v = new View(page.out, ox, oy, sc), k = sc;
  front(v, d); frontDims(v, d);
  v.text([d.W / 2, high + (d.hTop.length ? 20 : 13) * k], "Aanzicht voorzijde", 2.6, "c", true);
  // Section marks
  const hl = x0 - (6.5 * vd + 6) * k, hr = x1 + (d.vRight.length ? 14 : 8) * k;
  v.line([hl, d.hz], [hl + 2.7 * k, d.hz], "snij"); v.text([hl - 0.8 * k, d.hz - 0.8 * k], "H", 2.4, "r", true);
  v.line([hr, d.hz], [hr + 2.7 * k, d.hz], "snij"); v.text([hr + 3.5 * k, d.hz - 0.8 * k], "H", 2.4, "l", true);
  const vb = high + (d.hTop.length ? 13 : 5) * k;
  v.line([d.vx, vb], [d.vx, vb + 2.7 * k], "snij"); v.text([d.vx + 0.8 * k, vb + 0.4 * k], "V", 2.4, "l", true);

  const back = d.hasOpening ? d.wy[1] : 150, frontY = d.hasOpening ? Math.min(-45, d.wy[0]) : -90;
  const sx = ox + x1 / sc + right + 8 - frontY / sc, s = new View(page.out, sx, oy, sc);
  vertical(s, d, d.vx);
  s.text([(frontY + back) / 2, high + (d.hasOpening ? 200 : 80) + 4 * k], "V-V", 2.6, "c", true);
  s.dim([0, d.H], back + 9 * k, true, back + 2 * k);
  if (d.hasOpening) s.dim(d.wy, -6 * k, false, 0);
  if (!d.hasFrame) s.dim([0, LT], -12.5 * k, false, 0);

  const tx = sx + back / sc + 16;
  const sizes = d.facts.map(([a, b]) => `${a}: ${b}`);
  blocks(page, [["Ontwerp", [`${d.sub[0].toUpperCase()}${d.sub.slice(1)}.`]], ["Maten", sizes], ...(d.action ? [[d.action.title, d.action.lines] as Block] : []), ...(d.warnings.length ? [["Let op", d.warnings] as Block] : [])], tx, 262, 407 - tx);
  return { title, prims: page.out };
}

/** Details at 1:2 that fit next to each other on a sheet; the numbering runs on over the rows. */
type Row = Array<{ e: Detail; n: number }>;
const detailWidth = (e: Detail) => (e.box[2] - e.box[0]) / 2;
function detailRows(d: Door): Row[] {
  const out: Row[] = [[]];
  d.details.forEach((e, i) => {
    const row = out[out.length - 1], used = row.reduce((t, q) => t + detailWidth(q.e) + 13, 0);
    if (row.length && used + detailWidth(e) > 382) out.push([{ e, n: i + 1 }]);
    else row.push({ e, n: i + 1 });
  });
  return out;
}
function drawDetails(page: View, d: Door, row: Row, y: number) {
  const total = row.reduce((t, { e }) => t + detailWidth(e), 0), gap = Math.min(20, (386 - total) / row.length);
  let x = 18;
  for (const { e, n } of row) {
    const [a, b, c, f] = e.box, clip: Rect = e.t === "H" ? [a, -f, c, -b] : e.box, items: Prim[] = [];
    const w = new View(items, x - clip[0] / 2, y - clip[1] / 2, 2), h = (clip[3] - clip[1]) / 2;
    if (e.t === "H") horizontal(w, d);
    else vertical(w, d, e.at ?? d.vx);
    const [p, q] = [w.p([clip[0], clip[1]]), w.p([clip[2], clip[3]])];
    page.out.push({ k: "clip", r: [p[0], p[1], q[0], q[1]], items });
    w.out = page.out;
    w.rect(clip, "dun");
    page.text([x, y + h + 6.6], `${n}  ${e.name}`, 1.9, "l", true);
    page.text([x, y + h + 2.4], `${e.t === "H" ? "Horizontaal" : "Verticaal"}, 1:2`, 1.6);
    const [lo, hi] = e.t === "H" ? [a, c] : [b, f];
    for (const s of (e.t === "H" ? d.hDetail : d.vd[0]).filter((s) => s[0] >= lo && s[1] <= hi)) {
      if (e.t === "H") w.dim(s, clip[1] - 8, false, clip[1]);
      else w.dim(s, clip[2] + 8, true, clip[2]);
    }
    for (const q of e.dims ?? []) w.dim(e.t === "V" ? q.s : q.vert ? [-q.s[1], -q.s[0]] : q.s, e.t === "V" || q.vert ? q.at : -q.at, q.vert);
    if (e.t === "H") w.dim([-LT, 0], clip[2] + 8, true, clip[2]);
    x += (clip[2] - clip[0]) / 2 + gap;
  }
}
function sheet2(d: Door, on: Page, row: Row): Sheet {
  const title = "Doorsnede H-H en details", [x0, x1] = extentH(d), sc = pickScale((x1 - x0) / 384, [5, 8, 10, 15, 20, 25, 30]);
  const page = sheetFrame(d, on, title, `1:${sc} en 1:2 (A3)`), v = new View(page.out, 18 - x0 / sc, 262, sc);
  page.text([16, 280], `Doorsnede H-H op ${nl(d.hz)} mm, 1:${sc} (voorzijde boven)`, 2.4, "l", true);
  horizontal(v, d);
  // A pivot door has the standard grip on the back as well: keep the sizes clear of it.
  const grip = d.input.handle !== "eigen" && d.input.exec === "taatsdeur" ? handle(d.input.handle).out : 0;
  const low = -(d.hasOpening ? Math.max(d.wy[1], LT + 40, grip && LT + grip + 5) : LT);
  rows(v, d.hd, low, 6, 6);
  drawDetails(page, d, row, 52);
  return { title, prims: page.out };
}
function sheetDetails(d: Door, on: Page, rows: Row[]): Sheet {
  const title = "Details, vervolg", page = sheetFrame(d, on, title, "1:2 (A3)");
  rows.forEach((r, i) => drawDetails(page, d, r, 185 - i * 118));
  return { title, prims: page.out };
}
const extentH = (d: Door): Span => (d.hasOpening ? [-slack(d) - 160, d.W + slack(d) + 160] : [0, d.W]);

function sheetParts(d: Door, on: Page): Sheet {
  const title = "Stuklijst en materiaal", v = sheetFrame(d, on, title, "-"), rows = [...partList(d), ...glassList(d)];
  v.text([16, 280], "Stuklijst (netto maten, pennen inbegrepen)", 2.8, "l", true);
  const cols = [16, 46, 120, 144, 162, 180], groups = new Set(rows.map((r) => r.group)).size, step = Math.min(5.4, 252 / (rows.length + groups * 0.4 + 2));
  const h = Math.min(1.8, step * 0.46);
  let y = 273, last = "";
  const row = (c: string[], bold = false) => c.forEach((s, i) => v.text([cols[i] + (i > 1 ? 10 : 0), y], s, h, i > 1 ? "r" : "l", bold));
  row(["Onderdeel", "Omschrijving", "Aantal", "Lengte", "Breedte", "Dikte"], true);
  v.line([16, y - 1.6], [195, y - 1.6]);
  for (const r of rows) {
    y -= step * (r.group === last ? 1 : 1.4);
    row([r.group === last ? "" : r.group, r.name, String(r.n), nl(r.l), nl(r.b), nl(r.t)]);
    last = r.group;
  }
  const doors = d.leaves.some((l) => !l.fixed), list: Block[] = [
    ["Hout", [d.wood.line, "Geen fineer en geen plaatmateriaal. Verwerken op 8 tot 10% houtvocht.", `Netto hout: ca. ${nl(woodVolume(d), 2)} m³. Zaagverlies apart rekenen.`]],
    ["Verbindingen", d.joints],
    ...(d.glass.length ? [["Glas", ["Veiligheidsglas 8 mm, 3 mm speling rondom. Lengte = hoogte van het glas.", "Achterste glaslatten demontabel.", "Letselveiligheid laten bevestigen door de glasleverancier (NEN 3569)."]] as Block] : []),
    ["Bij dit ontwerp", d.notes],
    ["Afwerking", ["Matte hardwaxolie of matte lak, alle zijden en kopse kanten gelijk behandelen."]],
    ["Nog vast te stellen", doors
      ? ["Definitieve maten, ter plaatse ingemeten.", `Beslag en eventuele sluiting, op basis van het bladgewicht (ca. ${Math.round(leafWeight(d, d.leaves[0].id))} kg).`]
      : ["Definitieve maten, ter plaatse ingemeten, en bevestiging aan het plafond."]],
  ];
  blocks(v, list, 208, 280, 198, true);
  return { title, prims: v.out };
}

export function buildSheets(d: Door, info: SheetInfo): Sheet[] {
  const [first, ...rest] = detailRows(d), of = rest.length ? 4 : 3, on = (n: number): Page => ({ n, of, info });
  return [sheet1(d, on(1)), sheet2(d, on(2), first), ...(rest.length ? [sheetDetails(d, on(3), rest)] : []), sheetParts(d, on(of))];
}

/** Full-size (1:1) front view and sections, for the DXF. */
export function buildModelSpace(d: Door): Prim[] {
  const out: Prim[] = [], [x0, x1] = extent(d), high = Math.max(d.H, d.top), a = new View(out, 0, 0, 1, 15), b = new View(out, x1 - Math.min(0, d.wy[0]) + 700, 0, 1, 15);
  front(a, d); frontDims(a, d);
  a.text([d.W / 2, high + 300], `${d.nr} ${d.title}, aanzicht`, 4, "c");
  a.text([d.W / 2, high + 220], "Maten in mm. Concept, niet voor productie", 2.5, "c");
  vertical(b, d, d.vx);
  b.dim([0, d.H], Math.max(150, d.wy[1]) + 135, true, Math.max(150, d.wy[1]) + 30);
  b.text([50, high + 300], "V-V", 4, "c");
  const c = new View(out, 0, -900, 1, 5), low = -(d.hasOpening ? Math.max(d.wy[1], LT + 40) : LT);
  horizontal(c, d);
  rows(c, d.hd, low, 10, 9);
  c.text([Math.min(0, x0), 100], `H-H op ${nl(d.hz)} mm`, 5);
  return out;
}

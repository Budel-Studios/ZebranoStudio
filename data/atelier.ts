import type { GlassId, GrainId, Region } from "@/data/configurator";

/**
 * Atelier (/atelier) — the visitor divides the door himself: panes made with
 * uprights and rails, each with its own glass, wood panel or 3D structure
 * (Robbert, 23-12-2026). Pure rules and geometry; the editor is
 * components/configurator/pane-editor.tsx, the rest is the configurator.
 *
 * A layout is a list of rectangles that together fill the glazed area, in
 * whole units of 1/10000 (origin bottom-left, as the visitor sees the door).
 * The bars follow from the edges the panes share, so any division that can be
 * made with straight bars is possible, also one without a bar that runs through.
 *
 * A new glass type: add it to GLASS in data/configurator.ts and give it a
 * letter in CODES. A new wood panel: one object in WOOD_FILLS, a letter and
 * its geometry in panel().
 */

export type WoodFillId = "hout" | "lamellen" | "ribbels" | "diagonaal" | "punt" | "latten" | "blokken" | "kruislatten";
export type FillId = Exclude<GlassId, "mix"> | WoodFillId;
export type Pane = { l: number; r: number; b: number; t: number; fill: FillId; dir: GrainId };
export type PartId = "deur" | "zij" | "boven";
export type Atelier = Record<PartId, Pane[]> & { bar: number };

export const UNIT = 10000;
/** Example values, to be confirmed: smallest clear size of a pane (mm) and the most panes per part. */
export const ATELIER_RULES = { minPane: 60, maxPanes: { deur: 20, zij: 8, boven: 8 } as Record<PartId, number>, bevestigd: false };
/** Leaf thickness in metres: 54 mm, or 68 mm as soon as one pane has a 3D structure (as drawn for designs 17 and 18). */
export const ATELIER_T = { vlak: 0.054, diep: 0.068 };
export const BAR_WIDTHS = [
  { id: "22", name: "Fijn", sub: "22 mm" },
  { id: "32", name: "Midden", sub: "32 mm" },
  { id: "42", name: "Stevig", sub: "42 mm" },
];

export const WOOD_FILLS: Array<{ id: WoodFillId; name: string; sub: string; deep?: boolean; noDir?: boolean }> = [
  { id: "hout", name: "Glad paneel", sub: "Massief, je kiest de nerf" },
  { id: "lamellen", name: "Lamellen", sub: "Om de 40 mm" },
  { id: "ribbels", name: "Fijne ribbel", sub: "Om de 15 mm" },
  { id: "diagonaal", name: "Diagonaal", sub: "Schuin, 45°" },
  { id: "punt", name: "Hongaarse punt", sub: "Smalle delen in V-vorm" },
  { id: "latten", name: "Open latten", sub: "Zonder glas, half open" },
  { id: "blokken", name: "Blokken", sub: "Schuin geschaafd", deep: true, noDir: true },
  { id: "kruislatten", name: "Kruislatten", sub: "Dubbele latten met schaduwvoeg", deep: true, noDir: true },
];
const woodFill = (id: FillId) => WOOD_FILLS.find((f) => f.id === id);
export const isWoodFill = (id: FillId): id is WoodFillId => !!woodFill(id);
export const isDeep = (id: FillId) => !!woodFill(id)?.deep;
/** Clear and tinted glass look the same either way up. */
export const hasDirection = (id: FillId) => (isWoodFill(id) ? !woodFill(id)!.noDir : id === "ribbel");
export const hasDepth = (a: Atelier) => [...a.deur, ...a.zij, ...a.boven].some((p) => isDeep(p.fill));

/* ---------------- shareable code ---------------- */

/** One letter per fill in the link; never reuse a letter. */
const CODES: Record<FillId, string> = {
  helder: "h", satijn: "s", ribbel: "r", blokjes: "b", grijs: "g", brons: "z", rook: "k",
  hout: "H", lamellen: "L", ribbels: "R", diagonaal: "D", punt: "P", latten: "O", blokken: "B", kruislatten: "K",
};
const FILL_OF = Object.fromEntries(Object.entries(CODES).map(([k, v]) => [v, k as FillId]));
const PARTS: PartId[] = ["deur", "zij", "boven"];

const encodePanes = (list: Pane[]) =>
  list.map((p) => [p.l, p.r, p.b, p.t].map((v) => v.toString(36).padStart(3, "0")).join("") + CODES[p.fill] + p.dir).join("");
export const encodeAtelier = (a: Atelier) => [a.bar, ...PARTS.map((k) => encodePanes(a[k]))].join(".");

const area = (p: Pick<Pane, "l" | "r" | "b" | "t">) => (p.r - p.l) * (p.t - p.b);
const overlap = (p: Pane, q: Pane) => p.l < q.r && q.l < p.r && p.b < q.t && q.b < p.t;

/** Null unless the rectangles fill the whole area exactly once. */
function decodePanes(v: string, max: number): Pane[] | null {
  if (!v || v.length % 14 || v.length / 14 > max) return null;
  const out: Pane[] = [];
  for (let i = 0; i < v.length; i += 14) {
    const [l, r, b, t] = [0, 3, 6, 9].map((k) => parseInt(v.slice(i + k, i + k + 3), 36)), fill = FILL_OF[v[i + 12]], dir = v[i + 13];
    if (!(l >= 0 && r > l && r <= UNIT && b >= 0 && t > b && t <= UNIT) || !fill || (dir !== "v" && dir !== "h")) return null;
    out.push({ l, r, b, t, fill, dir });
  }
  if (out.reduce((n, p) => n + area(p), 0) !== UNIT * UNIT) return null;
  return out.some((p, i) => out.some((q, j) => j > i && overlap(p, q))) ? null : sorted(out);
}

export function parseAtelier(v: string | undefined): Atelier {
  const [bar, ...parts] = (v ?? "").split("."), base = PRESETS[0].make();
  const out = { ...base, bar: BAR_WIDTHS.some((b) => b.id === bar) ? Number(bar) : base.bar };
  PARTS.forEach((k, i) => (out[k] = decodePanes(parts[i] ?? "", ATELIER_RULES.maxPanes[k]) ?? base[k]));
  return out;
}

/** Reading order: from the top down, then from left to right. That is also the order of the letters A, B, C. */
export const sorted = (list: Pane[]) => [...list].sort((p, q) => q.t - p.t || p.l - q.l);
export const letter = (i: number) => String.fromCharCode(65 + i);

/* ---------------- starting points ---------------- */

const pane = (l: number, r: number, b: number, t: number, fill: FillId, dir: GrainId = "v"): Pane => ({
  l: Math.round(l * UNIT), r: Math.round(r * UNIT), b: Math.round(b * UNIT), t: Math.round(t * UNIT), fill, dir,
});
export function gridPanes(cols: number, rows: number, fill: FillId = "helder", dir: GrainId = "v"): Pane[] {
  const at = (i: number, n: number) => Math.round((UNIT * i) / n), out: Pane[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out.push({ l: at(i, cols), r: at(i + 1, cols), b: at(j, rows), t: at(j + 1, rows), fill, dir });
  return sorted(out);
}
const start = (deur: Pane[], bar = 32, fill: FillId = "ribbel"): Atelier => ({ bar, deur: sorted(deur), zij: gridPanes(1, 1, fill), boven: gridPanes(1, 1, fill) });

export const PRESETS: Array<{ id: string; name: string; make: () => Atelier }> = [
  {
    // The division of Mees, the door in Robbert's photo.
    id: "mees",
    name: "Mees",
    make: () => start([
      pane(0, 0.62, 0.8, 1, "ribbel"), pane(0.62, 1, 0.88, 1, "helder"), pane(0.62, 1, 0.56, 0.88, "ribbel"),
      pane(0, 0.34, 0.4, 0.8, "ribbel"), pane(0.34, 0.62, 0.56, 0.8, "blokjes"), pane(0.34, 1, 0.4, 0.56, "ribbel", "h"),
      pane(0, 0.66, 0.14, 0.4, "ribbel", "h"), pane(0.66, 1, 0, 0.4, "ribbel"), pane(0, 0.66, 0, 0.14, "helder"),
    ]),
  },
  { id: "leeg", name: "Leeg", make: () => start([pane(0, 1, 0, 1, "helder")], 32, "helder") },
  { id: "raster", name: "Raster", make: () => start(gridPanes(2, 4), 22, "helder") },
  { id: "half", name: "Half hout", make: () => start([pane(0, 1, 0.42, 1, "ribbel"), pane(0, 1, 0, 0.42, "lamellen")]) },
  { id: "blokken", name: "3D-band", make: () => start([pane(0, 1, 0.6, 1, "hout"), pane(0, 1, 0.4, 0.6, "blokken"), pane(0, 1, 0, 0.4, "hout")], 32, "hout") },
];

/* ---------------- editing ---------------- */

/** The glazed area of a part, in metres. */
export type Clear = { w: number; h: number };
/** Clear size of a pane between its bars, in metres: an edge against another pane loses half a bar. */
export function clearRect(p: Pick<Pane, "l" | "r" | "b" | "t">, c: Clear, bar: number) {
  const m = bar / 2000, X = (v: number) => (c.w * v) / UNIT, Y = (v: number) => (c.h * v) / UNIT;
  const x = X(p.l) + (p.l > 0 ? m : 0), y = Y(p.b) + (p.b > 0 ? m : 0);
  return { x, y, w: Math.max(0.002, X(p.r) - (p.r < UNIT ? m : 0) - x), h: Math.max(0.002, Y(p.t) - (p.t < UNIT ? m : 0) - y) };
}
export const tooSmall = (p: Pane, c: Clear, bar: number) => {
  const q = clearRect(p, c, bar);
  return Math.min(q.w, q.h) * 1000 < ATELIER_RULES.minPane - 0.6;
};

/** Divide panes in two equal halves with an upright ("v") or a rail ("h"). */
export function splitPanes(list: Pane[], which: number[], dir: GrainId, c: Clear, bar: number): Pane[] {
  return sorted(list.flatMap((p, i) => {
    if (!which.includes(i)) return [p];
    const q = clearRect(p, c, bar), mid = dir === "v" ? Math.round(((q.x + q.w / 2) / c.w) * UNIT) : Math.round(((q.y + q.h / 2) / c.h) * UNIT);
    return dir === "v" ? [{ ...p, r: mid }, { ...p, l: mid }] : [{ ...p, t: mid }, { ...p, b: mid }];
  }));
}
export function canSplit(list: Pane[], which: number[], dir: GrainId, c: Clear, bar: number, max: number) {
  if (!which.length || list.length + which.length > max) return false;
  return which.every((i) => {
    const q = clearRect(list[i], c, bar);
    return ((dir === "v" ? q.w : q.h) * 1000 - bar) / 2 >= ATELIER_RULES.minPane;
  });
}

/** Selected panes become one, if together they form a rectangle. The first one (top left) decides the fill. */
export function mergePanes(list: Pane[], which: number[]): Pane[] | null {
  if (which.length < 2) return null;
  const sel = which.map((i) => list[i]);
  const box = { l: Math.min(...sel.map((p) => p.l)), r: Math.max(...sel.map((p) => p.r)), b: Math.min(...sel.map((p) => p.b)), t: Math.max(...sel.map((p) => p.t)) };
  if (sel.reduce((n, p) => n + area(p), 0) !== area(box)) return null;
  const first = list[Math.min(...which)];
  return sorted([...list.filter((_, i) => !which.includes(i)), { ...first, ...box }]);
}

/** An upright ("v", at = x) or a rail ("h", at = y), over its full length. */
export type Bar = { dir: GrainId; at: number; from: number; to: number };
export function barsOf(list: Pane[]): Bar[] {
  const out: Bar[] = [];
  for (const dir of ["v", "h"] as const) {
    const at = new Map<number, Array<[number, number]>>();
    for (const p of list) {
      const e = dir === "v" ? p.r : p.t, span: [number, number] = dir === "v" ? [p.b, p.t] : [p.l, p.r];
      if (e < UNIT) at.set(e, [...(at.get(e) ?? []), span]);
    }
    for (const [e, spans] of at) {
      let cur: Bar | null = null;
      for (const [a, b] of spans.sort((p, q) => p[0] - q[0])) {
        if (cur && a <= cur.to) cur.to = Math.max(cur.to, b);
        else out.push((cur = { dir, at: e, from: a, to: b }));
      }
    }
  }
  return out;
}

/** Slide a bar to a new place, as far as the panes on both sides allow. It clicks onto bars that are nearly in line. */
export function moveBar(list: Pane[], bar: Bar, to: number, c: Clear, width: number): Pane[] {
  const v = bar.dir === "v", size = v ? c.w : c.h, unit = UNIT / size, half = width / 2000, min = ATELIER_RULES.minPane / 1000;
  const inside = (p: Pane) => (v ? p.b >= bar.from && p.t <= bar.to : p.l >= bar.from && p.r <= bar.to);
  const before = (p: Pane) => inside(p) && (v ? p.r : p.t) === bar.at, after = (p: Pane) => inside(p) && (v ? p.l : p.b) === bar.at;
  let lo = 0, hi = UNIT;
  for (const p of list) {
    if (before(p)) lo = Math.max(lo, Math.ceil((v ? p.l : p.b) + (min + half + ((v ? p.l : p.b) > 0 ? half : 0)) * unit));
    if (after(p)) hi = Math.min(hi, Math.floor((v ? p.r : p.t) - (min + half + ((v ? p.r : p.t) < UNIT ? half : 0)) * unit));
  }
  if (lo > hi) return list;
  const near = barsOf(list).filter((b) => b.dir === bar.dir && b.at !== bar.at).map((b) => b.at).find((q) => Math.abs(q - to) < 0.012 * unit);
  const at = Math.max(lo, Math.min(hi, Math.round(near ?? to)));
  return list.map((p) => (before(p) ? { ...p, [v ? "r" : "t"]: at } : after(p) ? { ...p, [v ? "l" : "b"]: at } : p));
}

/** The panes as seen from the other side, for a leaf that is drawn mirrored. */
export const mirrorPanes = (list: Pane[]) => list.map((p) => ({ ...p, l: UNIT - p.r, r: UNIT - p.l }));

/* ---------------- geometry ---------------- */

type Pt = [number, number];
/** The part of a convex shape inside the rectangle 0..w × 0..h. */
function clip(path: Pt[], w: number, h: number): Pt[] {
  const sides: Array<(p: Pt) => number> = [(p) => p[0], (p) => w - p[0], (p) => p[1], (p) => h - p[1]];
  return sides.reduce<Pt[]>((poly, f) => poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length], a = f(p), b = f(q), cut: Pt = [p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)];
    return a >= 0 ? (b >= 0 ? [q] : [cut]) : b >= 0 ? [cut, q] : [];
  }), path);
}
const shape = (path: Pt[], more: Partial<Region>): Region | null => {
  if (path.length < 3) return null;
  const xs = path.map((p) => p[0]), ys = path.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  return w < 0.002 || h < 0.002 ? null : { k: "wood", x, y, w, h, path, ...more };
};
const some = (list: Array<Region | null>) => list.filter((r): r is Region => !!r);

/** A wood panel of w × h metres, standing; `T` is the thickness of the leaf. Both sides are the same. */
function panel(id: WoodFillId, w: number, h: number, T: number): Region[] {
  const back = (t: number, more: Partial<Region> = {}): Region => ({ k: "wood", x: 0, y: 0, w, h, t, ...more });
  const slats = (pitch: number, part: number, t: number) => {
    const n = Math.max(1, Math.round(w / pitch)), p = w / n;
    return Array.from({ length: n }, (_, i): Region => ({ k: "wood", x: (i + (1 - part) / 2) * p, y: 0, w: p * part, h, t }));
  };
  switch (id) {
    case "hout":
      return [back(0.034)];
    case "lamellen":
      return [back(0.03, { tone: "shade" }), ...slats(0.04, 0.72, 0.046)];
    case "ribbels":
      return [back(0.032, { tone: "shade" }), ...slats(0.015, 0.7, 0.042)];
    case "diagonaal": {
      const pitch = 0.05 * Math.SQRT2, wide = 0.036 * Math.SQRT2, out: Array<Region | null> = [];
      for (let q = -w; q < h; q += pitch) out.push(shape(clip([[0, q], [w, q + w], [w, q + w + wide], [0, q + wide]], w, h), { t: 0.046, turn: -45 }));
      return [back(0.03, { tone: "shade" }), ...some(out)];
    }
    case "punt": {
      const n = 2 * Math.max(1, Math.round(w / 0.36)), cw = w / n, high = 0.09, gap = 0.0015, out: Array<Region | null> = [];
      for (let i = 0; i < n; i++) {
        const up = i % 2 === 0, x = i * cw + gap / 2, e = (i + 1) * cw - gap / 2, a = up ? 0 : cw, b = up ? cw : 0;
        for (let q = -cw; q < h; q += high)
          out.push(shape(clip([[x, q + a], [e, q + b], [e, q + b + high - gap], [x, q + a + high - gap]], w, h), { t: 0.038, turn: up ? -45 : 45 }));
      }
      return [back(0.034, { tone: "slot" }), ...some(out)];
    }
    case "latten": {
      // As in the room divider Latten: slats of 30 mm with a narrow groove, about 31 mm apart.
      const slat = Math.min(0.03, w), n = Math.max(1, Math.round((w - 0.031) / 0.061)), gap = (w - n * slat) / (n + 1), g = 0.004, half = (slat - g) / 2;
      return Array.from({ length: n }, (_, i) => gap + i * (slat + gap)).flatMap((x): Region[] => [
        { k: "wood", x, y: 0, w: half, h, t: 0.05 }, { k: "wood", x: x + half, y: 0, w: g, h, t: 0.042, tone: "shade" }, { k: "wood", x: x + half + g, y: 0, w: half, h, t: 0.05 },
      ]);
    }
    case "blokken": {
      const cols = Math.max(1, Math.round(w / 0.143)), rows = Math.max(1, Math.round(h / 0.143)), bw = w / cols, bh = h / rows, g = 0.0008;
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      rnd();
      return Array.from({ length: rows * cols }, (_, k): Region => {
        const i = k % cols, j = Math.floor(k / cols), tilt = (((i + j) % 2) + 2 * Math.round(rnd())) as Region["tilt"];
        return { k: "block", x: i * bw + g / 2, y: j * bh + g / 2, w: bw - g, h: bh - g, t: T - 0.004, tilt, rail: tilt! % 2 === 0 };
      });
    }
    case "kruislatten": {
      const la = 0.022, vg = 0.014, p = 2 * la + vg, t = T - 0.004, out: Region[] = [back(0.028, { tone: "warm" })];
      const lath = (x: number, y: number, lw: number, lh: number, rail = false) => { if (lw > 0.001 && lh > 0.001) out.push({ k: "wood", x, y, w: lw, h: lh, t, rail }); };
      const dark = (x: number, y: number, lw: number, lh: number) => { if (lw > 0.001 && lh > 0.001) out.push({ k: "wood", x, y, w: lw, h: lh, t: 0.03, tone: "slot" }); };
      const xa = w > 0.2 ? w * 0.28 : (w - p) / 2, xb = xa + la + vg, zs = h > 1 ? [h * 0.33, h * 0.7] : h > 0.2 ? [h * 0.36] : [];
      // The four laths butt against each other in turn at every crossing.
      let a = 0, b = 0;
      for (const z of zs) {
        lath(xa, a, la, z - a);
        lath(xb, b, la, z + la + vg - b);
        a = z + la;
        b = z + p;
        lath(0, z, xb, la, true);
        lath(xb + la, z, w - xb - la, la, true);
        lath(0, z + la + vg, xa, la, true);
        lath(xa + la, z + la + vg, w - xa - la, la, true);
        dark(0, z + la, xa, vg);
        dark(xb + la, z + la, w - xb - la, vg);
      }
      lath(xa, a, la, h - a);
      lath(xb, b, la, h - b);
      let from = 0;
      for (const z of zs) {
        dark(xa + la, from, vg, z - from);
        dark(xa + la, z + la, vg, vg);
        from = z + p;
      }
      dark(xa + la, from, vg, h - from);
      return out;
    }
  }
}

/** The same part lying down: x and y change places. */
const lying = (r: Region): Region => ({
  ...r, x: r.y, y: r.x, w: r.h, h: r.w, rail: !r.rail,
  ...(r.path ? { path: r.path.map(([x, y]): Pt => [y, x]) } : {}), ...(r.turn === undefined ? {} : { turn: 90 - r.turn }),
});
export const shifted = (r: Region, x: number, y: number): Region => ({
  ...r, x: r.x + x, y: r.y + y, ...(r.path ? { path: r.path.map(([a, b]): Pt => [a + x, b + y]) } : {}),
});

/** What fills one pane, from (0, 0) to (w, h). */
export function fillRegions(fill: FillId, dir: GrainId, w: number, h: number, T: number): Region[] {
  if (!isWoodFill(fill)) return [{ k: "glass", x: 0, y: 0, w, h, glass: fill, across: dir === "h" && hasDirection(fill) }];
  const flat = dir === "h" && hasDirection(fill);
  return flat ? panel(fill, h, w, T).map(lying) : panel(fill, w, h, T);
}

/** Everything inside the frame of a part whose glazed area starts at (x0, y0): the fills and the bars. */
export function atelierRegions(list: Pane[], x0: number, y0: number, c: Clear, bar: number, T: number): Region[] {
  const m = bar / 2000, X = (v: number) => x0 + (c.w * v) / UNIT, Y = (v: number) => y0 + (c.h * v) / UNIT, all = barsOf(list), ups = all.filter((b) => b.dir === "v");
  const lo = (f: (v: number) => number, v: number) => f(v) + (v > 0 ? m : 0), hi = (f: (v: number) => number, v: number) => f(v) - (v < UNIT ? m : 0);
  const out = list.flatMap((p, i) => {
    const q = clearRect(p, c, bar);
    return fillRegions(p.fill, p.dir, q.w, q.h, T).map((r) => ({ ...shifted(r, x0 + q.x, y0 + q.y), pane: i }));
  });
  for (const b of all) {
    if (b.dir === "v") {
      out.push({ k: "wood", x: X(b.at) - m, y: lo(Y, b.from), w: 2 * m, h: hi(Y, b.to) - lo(Y, b.from), pane: -1 });
      continue;
    }
    // Where two bars cross, the upright runs through.
    const cuts = ups.filter((u) => u.at > b.from && u.at < b.to && u.from < b.at && u.to > b.at).map((u) => u.at).sort((p, q) => p - q);
    const ends = [b.from, ...cuts, b.to];
    for (let i = 0; i < ends.length - 1; i++) out.push({ k: "wood", x: lo(X, ends[i]), y: Y(b.at) - m, w: hi(X, ends[i + 1]) - lo(X, ends[i]), h: 2 * m, rail: true, pane: -1 });
  }
  return out;
}

import { DESIGNS, EXECS, RULES, type GlassId, type SpeciesId } from "@/data/configurator";
import type { UitvoeringSlug } from "@/data/uitvoeringen";

/**
 * Parametric construction of the slim solid-wood doors, for the drawing tool
 * on /admin. Same rules as the owner's drawing scripts (collectie, slank,
 * uitvoeringen, ontwerp10, ontwerp11), but for every size.
 *
 * Everything in mm. x = right, y = depth (front face of the leaf = 0, + is
 * behind it), z = up from the finished floor. Not structurally calculated.
 */

export type Pt = [number, number];
/** x0, z0, x1, z1 */
export type Rect = [number, number, number, number];
export type Cut = { r: Rect; y0: number; y1: number };
export type Mat = "hout" | "staal" | "beslag";

export type Part = {
  group: string;
  name: string;
  r: Rect;
  y0: number;
  y1: number;
  /** Direction of the length (and the grain). */
  dir: "v" | "h";
  leaf?: string;
  cuts: Cut[];
  mat: Mat;
  /** Mass in kg/m³ of the drawn volume. */
  rho: number;
  hidden: boolean;
  /** Tenon length per end. */
  pen: number;
  /** Cross-section (x, y) of a moulded upright part; otherwise it is a box. */
  prof?: Pt[];
  /** Corner radius in the front view. */
  round?: number;
  /** Mitred at both ends. */
  mitre?: boolean;
  /** Rectangular steel tube, wall 2 mm. */
  tube?: boolean;
};
export type Pane = { r: Rect; glass: GlassId; across: boolean; leaf: string; y: number };
export type Leaf = {
  id: string;
  r: Rect;
  fixed: boolean;
  /** x of the hinge or pivot, and of the closing edge. */
  axis?: number;
  free?: number;
  /** Travel of a sliding door (negative = to the left). */
  slide?: number;
};
/** Enlarged detail: H = horizontal section (x, y), V = vertical section (y, z). */
export type Detail = { t: "H" | "V"; box: Rect; name: string; at?: number };
export type Span = [number, number];

export type TechInput = {
  design: string;
  exec: UitvoeringSlug;
  /** Finished wall opening; for a room divider the total size. */
  width: number;
  height: number;
  wall: number;
  /** Side of the hinges or pivot; for a sliding door the side it opens to. */
  side: "links" | "rechts";
  sidePanel: boolean;
  sidePanelWidth: number;
  panels: number;
  gap: number;
  species: SpeciesId;
  glass: GlassId;
  gripCentre: number;
};

export type Door = {
  input: TechInput;
  nr: string;
  title: string;
  sub: string;
  /** Outside of the frame, or the opening itself without a frame. */
  W: number;
  H: number;
  hasFrame: boolean;
  hasOpening: boolean;
  /** Front and back of the wall. */
  wy: Span;
  /** Highest point of the drawing above the door (rail cover). */
  top: number;
  parts: Part[];
  glass: Pane[];
  leaves: Leaf[];
  /** Section positions. */
  hz: number;
  vx: number;
  hd: Span[][];
  vd: Span[][];
  hTop: Span[];
  vRight: Span[];
  hDetail: Span[];
  details: Detail[];
  notes: string[];
  joints: string[];
  action: { title: string; lines: string[] } | null;
  /** Calculated sizes, as label and value. */
  facts: Array<[string, string]>;
  warnings: string[];
  wood: { name: string; line: string; rho: number };
};

export const LT = 54;
const S = 42, SP = 12, ST0 = 9, ST1 = 24, GAP = 3, UH = 48, LZ0 = 8;
const SY: Span = [12, 42], UY: Span = [7, 47];
const STEEL = 7850, TUBE = (164 / 450) * STEEL;
/** Pivot door: rails of 65 mm, 11 mm below and 8 mm above the leaf, pivot 70 mm from the edge. */
const TR = 65, TZ = 11, TTOP = 8, PIVOT = 70;
const RAIL_MAX_KG = 100;

const WOOD: Partial<Record<SpeciesId, Door["wood"]>> = {
  noten: { name: "walnoot", line: "Amerikaans walnoot (Juglans nigra), massief kernhout, op kleur geselecteerd.", rho: 640 },
  eik: { name: "eiken", line: "Europees eiken (Quercus robur/petraea), massief, op kleur en rechte draad geselecteerd.", rho: 700 },
  wenge: { name: "wengé", line: "Wengé (Millettia laurentii), massief kernhout, op kleur geselecteerd.", rho: 870 },
};

/** Designs that can be drawn, with their drawing number. A new design needs its construction here. */
const TECH: Record<string, string> = {
  "slank-10": "10", "walnoot-02": "02", "walnoot-03": "03", "walnoot-05": "05",
  "massief-11": "11", "massief-12": "12", "massief-13": "13",
};
export const TECH_DESIGNS = DESIGNS.filter((d) => TECH[d.id] && d.slim);
export const techDesign = (id: string) => TECH_DESIGNS.find((d) => d.id === id) ?? TECH_DESIGNS[0];
export const frameWidth = (id: string) => (techDesign(id).slim!.frame * 1000);

export const nl = (v: number, digits = 1) => String(Math.round(v * 10 ** digits) / 10 ** digits).replace(".", ",");

// ---------- sizes: wall opening <-> leaf ----------

/** What the opening is larger than the leaf (or leaf plus fixed panel). */
function allowance(i: Pick<TechInput, "design" | "exec" | "sidePanel">): [number, number] {
  const J = frameWidth(i.design);
  if (i.exec === "draaideur") return [20 + 2 * J + 2 * GAP, 10 + J + GAP + LZ0];
  if (i.exec === "taatsdeur") return [12, TZ + TTOP];
  if (i.exec === "schuifdeur") return [-45, -25];
  return [0, 0];
}
export const canSidePanel = (i: Pick<TechInput, "design" | "exec">) =>
  !!techDesign(i.design).slim!.sidePanel && (i.exec === "draaideur" || i.exec === "taatsdeur");

export function leafSize(i: TechInput): [number, number] {
  const [a, b] = allowance(i);
  if (i.exec === "roomdivider") {
    if (techDesign(i.design).slim!.screen) return [i.width, i.height];
    return [Math.floor((i.width - (i.panels - 1) * i.gap) / i.panels), i.height];
  }
  return [i.width - a - (i.sidePanel ? i.sidePanelWidth : 0), i.height - b];
}
/** Opening that belongs to a leaf of this size. */
export function openingFor(i: TechInput, leafW: number, leafH: number): [number, number] {
  const [a, b] = allowance(i);
  return [leafW + a + (i.sidePanel ? i.sidePanelWidth : 0), leafH + b];
}

export function defaults(design: string, exec: UitvoeringSlug): TechInput {
  const d = techDesign(design), slim = d.slim!;
  const e = d.execs && !d.execs.includes(exec) ? d.execs[0] : exec;
  const base: TechInput = {
    design: d.id, exec: e, width: 0, height: 0, wall: 100, side: "rechts", sidePanel: false, sidePanelWidth: 930, panels: 3, gap: 220,
    species: slim.species[0], glass: slim.glass[0] ?? "helder", gripCentre: slim.grip[0] * 1000,
  };
  base.sidePanel = canSidePanel(base);
  if (base.sidePanel) base.side = "links";
  if (e === "roomdivider") [base.width, base.height] = slim.size.roomdivider;
  else [base.width, base.height] = openingFor(base, 930, 2315);
  return base;
}

/** Other design or uitvoering: keep the opening in the wall and what still applies. */
export function change(prev: TechInput, design: string, exec: UitvoeringSlug): TechInput {
  const n = defaults(design, exec), keep = (...k: Array<keyof TechInput>) => Object.assign(n, Object.fromEntries(k.map((q) => [q, prev[q]])));
  if ((n.exec === "roomdivider") !== (prev.exec === "roomdivider")) return n;
  if (n.exec === "roomdivider") return keep("height", "gap", ...(techDesign(n.design).slim!.screen === techDesign(prev.design).slim!.screen ? (["width", "panels"] as const) : []));
  keep("height", "wall");
  if (n.sidePanel === prev.sidePanel) keep("width", "side", "sidePanelWidth");
  if (n.design === prev.design) keep("species", "glass", "gripCentre");
  return n;
}
/** With or without the fixed panel: the leaf keeps its size, the opening follows. */
export function toggleSidePanel(i: TechInput, on: boolean): TechInput {
  const [w, h] = leafSize(i), n = { ...i, sidePanel: on && canSidePanel(i) }, [width, height] = openingFor(n, w, h);
  return { ...n, width, height };
}

/** The chosen values in the page address (?t=…), so a drawing can be reopened or shared. */
const KEYS = ["design", "exec", "width", "height", "wall", "side", "sidePanel", "sidePanelWidth", "panels", "gap", "species", "glass", "gripCentre"] as const;
export const encodeTech = (i: TechInput) => KEYS.map((k) => String(i[k])).join("~");
export function decodeTech(v: unknown): TechInput {
  const parts = typeof v === "string" ? v.split("~") : [], first = defaults(TECH_DESIGNS[0].id, "taatsdeur");
  if (parts.length !== KEYS.length) return first;
  const q = Object.fromEntries(KEYS.map((k, n) => [k, parts[n]])) as Record<(typeof KEYS)[number], string>;
  const d = TECH_DESIGNS.find((x) => x.id === q.design), exec = EXECS.find((e) => e.id === q.exec)?.id;
  if (!d || !exec) return first;
  const n = defaults(d.id, exec), slim = d.slim!;
  if (n.exec !== exec) return n;
  const i: TechInput = {
    ...n, width: Number(q.width), height: Number(q.height), wall: Number(q.wall), side: q.side === "links" ? "links" : "rechts",
    sidePanel: q.sidePanel === "true" && canSidePanel(n), sidePanelWidth: Number(q.sidePanelWidth), panels: Number(q.panels), gap: Number(q.gap),
    species: slim.species.find((x) => x === q.species) ?? n.species, glass: slim.glass.find((x) => x === q.glass) ?? n.glass, gripCentre: Number(q.gripCentre),
  };
  return Object.keys(check(i)).length ? n : i;
}

/** Errors that make a drawing impossible; the panel keeps the last good drawing. */
export function check(i: TechInput): Partial<Record<keyof TechInput, string>> {
  const e: Partial<Record<keyof TechInput, string>> = {};
  const num = (k: keyof TechInput, a: number, b: number) => {
    const v = i[k] as number;
    if (!Number.isFinite(v) || v < a || v > b) e[k] = `Vul een maat in tussen ${nl(a)} en ${nl(b)} mm.`;
  };
  if (i.exec !== "roomdivider") {
    num("wall", 70, 500);
    if (i.sidePanel) num("sidePanelWidth", 250, 1500);
  }
  if (i.exec === "roomdivider") {
    num("width", 300, 8000);
    num("height", 1800, 3400);
    if (!techDesign(i.design).slim!.screen) {
      num("gap", 0, 600);
      if (!Number.isInteger(i.panels) || i.panels < 1 || i.panels > 8) e.panels = "Kies 1 tot en met 8 panelen.";
      else if (!e.width && !e.gap && (leafSize(i)[0] < 300 || leafSize(i)[0] > 1500)) e.width = `Een paneel wordt ${nl(leafSize(i)[0])} mm breed. Kies 300 tot 1500 mm per paneel.`;
    }
    return e;
  }
  const [w, h] = leafSize(i);
  if (!e.sidePanelWidth && !(w >= 400 && w <= 1600)) e.width = `Het deurblad wordt ${Number.isFinite(w) ? nl(w) : "?"} mm breed. Dat moet 400 tot 1600 mm zijn.`;
  if (!(h >= 1800 && h <= 3300)) e.height = `Het deurblad wordt ${Number.isFinite(h) ? nl(h) : "?"} mm hoog. Dat moet 1800 tot 3300 mm zijn.`;
  num("gripCentre", 700, 1400);
  return e;
}

// ---------- geometry helpers ----------

const inter = (a: Rect, b: Rect): Rect | null => {
  const r: Rect = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  return r[2] - r[0] > 0.01 && r[3] - r[1] > 0.01 ? r : null;
};
const area = (r: Rect) => (r[2] - r[0]) * (r[3] - r[1]);
const grow = (r: Rect, d: number): Rect => [r[0] - d, r[1] - d, r[2] + d, r[3] + d];
const uniq = (v: number[]) => [...new Set(v.map((n) => Math.round(n * 1000) / 1000))].sort((a, b) => a - b);

/** Area covered by a set of rectangles, overlaps counted once. */
function unionArea(rs: Rect[]): number {
  const xs = uniq(rs.flatMap((r) => [r[0], r[2]])), zs = uniq(rs.flatMap((r) => [r[1], r[3]]));
  let t = 0;
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < zs.length; j++) {
      const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2;
      if (rs.some((r) => r[0] < x && x < r[2] && r[1] < z && z < r[3])) t += (xs[i + 1] - xs[i]) * (zs[j + 1] - zs[j]);
    }
  return t;
}
/** Outline (one or more closed loops) of a rectangle minus rectangles. */
export function subtract(base: Rect, holes: Rect[]): Pt[][] {
  const hs = holes.map((h) => inter(base, h)).filter((h): h is Rect => !!h);
  if (!hs.length) return [rectPts(base)];
  const xs = uniq([base[0], base[2], ...hs.flatMap((h) => [h[0], h[2]])]), ys = uniq([base[1], base[3], ...hs.flatMap((h) => [h[1], h[3]])]);
  const solid = (i: number, j: number) => {
    if (i < 0 || j < 0 || i + 1 >= xs.length || j + 1 >= ys.length) return false;
    const x = (xs[i] + xs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2;
    return !hs.some((h) => h[0] < x && x < h[2] && h[1] < y && y < h[3]);
  };
  // Directed edges with the material on the left, chained into loops.
  const next = new Map<string, Array<[number, number]>>();
  const edge = (a: [number, number], b: [number, number]) => next.set(a.join(), [...(next.get(a.join()) ?? []), b]);
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < ys.length; j++) {
      if (!solid(i, j)) continue;
      if (!solid(i, j - 1)) edge([i, j], [i + 1, j]);
      if (!solid(i + 1, j)) edge([i + 1, j], [i + 1, j + 1]);
      if (!solid(i, j + 1)) edge([i + 1, j + 1], [i, j + 1]);
      if (!solid(i - 1, j)) edge([i, j + 1], [i, j]);
    }
  const loops: Pt[][] = [];
  while (next.size) {
    const start = [...next.keys()][0];
    let k = start;
    const loop: Pt[] = [];
    do {
      const to = next.get(k)!, b = to.pop()!;
      if (!to.length) next.delete(k);
      loop.push([xs[b[0]], ys[b[1]]]);
      k = b.join();
    } while (k !== start && next.has(k));
    loops.push(loop.filter((p, n) => {
      const a = loop[(n + loop.length - 1) % loop.length], b = loop[(n + 1) % loop.length];
      return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
    }));
  }
  return loops;
}
export const rectPts = (r: Rect): Pt[] => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const polyArea = (p: Pt[]) => Math.abs(p.reduce((t, a, i) => { const b = p[(i + 1) % p.length]; return t + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;

/** Horizontal section at height z, as loops in (x, y). */
export function sectionH(p: Part, z: number): Pt[][] {
  if (!(p.r[1] < z && z < p.r[3])) return [];
  if (p.prof) return [p.prof];
  const base: Rect = [p.r[0], p.y0, p.r[2], p.y1];
  const loops = subtract(base, p.cuts.filter((c) => c.r[1] < z && z < c.r[3]).map((c): Rect => [c.r[0], c.y0, c.r[2], c.y1]));
  if (p.tube && p.dir === "v") loops.push(rectPts(grow(base, -2)));
  return loops;
}
/** Vertical section at x, as loops in (y, z). */
export function sectionV(p: Part, x: number): Pt[][] {
  if (!(p.r[0] < x && x < p.r[2])) return [];
  if (p.prof) {
    const ys: number[] = [];
    p.prof.forEach((a, i) => {
      const b = p.prof![(i + 1) % p.prof!.length];
      if (a[0] > x !== b[0] > x) ys.push(a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]));
    });
    ys.sort((a, b) => a - b);
    const out: Pt[][] = [];
    for (let i = 0; i + 1 < ys.length; i += 2) out.push(rectPts([ys[i], p.r[1], ys[i + 1], p.r[3]]));
    return out;
  }
  const base: Rect = [p.y0, p.r[1], p.y1, p.r[3]];
  const loops = subtract(base, p.cuts.filter((c) => c.r[0] < x && x < c.r[2]).map((c): Rect => [c.y0, c.r[1], c.y1, c.r[3]]));
  if (p.tube && p.dir === "h") loops.push(rectPts(grow(base, -2)));
  return loops;
}
/** Net size: length (tenons included), width, thickness. */
export function partSize(p: Part): [number, number, number] {
  const w = p.r[2] - p.r[0], h = p.r[3] - p.r[1];
  return p.dir === "v" ? [h + 2 * p.pen, w, p.y1 - p.y0] : [w + 2 * p.pen, h, p.y1 - p.y0];
}
export function partVolume(p: Part): number {
  if (p.prof) return polyArea(p.prof) * (p.r[3] - p.r[1]);
  const t = p.y1 - p.y0;
  let v = area(p.r) * t;
  if (p.round) v -= (4 - Math.PI) * p.round ** 2 * t;
  if (p.mitre) v -= Math.min(p.r[2] - p.r[0], p.r[3] - p.r[1]) ** 2 * t;
  const ys = uniq(p.cuts.flatMap((c) => [Math.max(p.y0, Math.min(p.y1, c.y0)), Math.max(p.y0, Math.min(p.y1, c.y1))]));
  for (let i = 0; i + 1 < ys.length; i++) {
    const here = p.cuts.filter((c) => c.y0 <= ys[i] && c.y1 >= ys[i + 1]).map((c) => inter(c.r, p.r)).filter((r): r is Rect => !!r);
    v -= unionArea(here) * (ys[i + 1] - ys[i]);
  }
  return v;
}
export function leafWeight(d: Door, id: string): number {
  const wood = d.parts.filter((p) => p.leaf === id).reduce((t, p) => t + partVolume(p) * p.rho, 0);
  const glass = d.glass.filter((g) => g.leaf === id).reduce((t, g) => t + area(g.r) * 8, 0) * 2500;
  return (wood + glass) * 1e-9;
}

// ---------- construction ----------

const NOTE_GLASS = "Glas opsluiten met stelblokjes in de hoeken en rondom lijmen: het glas helpt het blad recht te houden.";
const NOTE_CALC = "Laat raamwerk, hoeklassen en beslag narekenen door een constructeur.";
const NOTE_RODS = "Staven met ronde pen Ø16 x 15 mm in boven- en onderregel.";
const GLASS_WORD: Record<string, string> = {
  "10": "glas in één vlak", "02": "drie glasvelden", "03": "glas in één vlak", "05": "ronde staven voor het glas", "11": "raster van twaalf vakken", "12": "negen vakken",
};

/** Vlakken: panes as fractions of the glazed area (left, right, bottom, top), and the bars between them. */
const PANES: Array<[number, number, number, number, GlassId, boolean?]> = [
  [0, 0.62, 0.8, 1, "ribbel"], [0.62, 1, 0.88, 1, "helder"], [0.62, 1, 0.56, 0.88, "ribbel"], [0, 0.34, 0.4, 0.8, "ribbel"],
  [0.34, 0.62, 0.56, 0.8, "blokjes"], [0.34, 1, 0.4, 0.56, "ribbel", true], [0, 0.66, 0.14, 0.4, "ribbel", true],
  [0.66, 1, 0, 0.4, "ribbel"], [0, 0.66, 0, 0.14, "helder"],
];
const BARS: Array<["v" | "h", number, number, number]> = [
  ["v", 0.62, 0.56, 1], ["h", 0.8, 0, 0.62], ["h", 0.88, 0.62, 1], ["h", 0.56, 0.34, 1],
  ["v", 0.34, 0.4, 0.8], ["h", 0.4, 0, 1], ["v", 0.66, 0, 0.4], ["h", 0.14, 0, 0.66],
];

class Builder {
  parts: Part[] = [];
  glass: Pane[] = [];
  leaves: Leaf[] = [];
  constructor(readonly i: TechInput, readonly nr: string, readonly rho: number) {}

  add(group: string, name: string, r: Rect, y0: number, y1: number, dir: "v" | "h" = "v", o: Partial<Part> = {}): Part {
    const mat = o.mat ?? "hout";
    const p: Part = { group, name, r, y0, y1, dir, cuts: [], mat, rho: mat === "hout" ? this.rho : STEEL, hidden: mat === "staal", pen: 0, ...o };
    this.parts.push(p);
    return p;
  }
  profile(group: string, name: string, prof: Pt[], z0: number, z1: number, o: Partial<Part> = {}) {
    const xs = prof.map((p) => p[0]), ys = prof.map((p) => p[1]);
    return this.add(group, name, [Math.min(...xs), z0, Math.max(...xs), z1], Math.min(...ys), Math.max(...ys), "v", { prof, ...o });
  }
  /** Four mitred glazing beads around a rectangle (outside size). */
  beads(r: Rect, y0: number, leaf: string, w = SP) {
    const o = { leaf, mitre: true };
    this.add("Glaslatten", "Glaslat achterzijde", [r[0], r[1], r[2], r[1] + w], y0, LT, "h", o);
    this.add("Glaslatten", "Glaslat achterzijde", [r[0], r[3] - w, r[2], r[3]], y0, LT, "h", o);
    this.add("Glaslatten", "Glaslat achterzijde", [r[0], r[1], r[0] + w, r[3]], y0, LT, "v", o);
    this.add("Glaslatten", "Glaslat achterzijde", [r[2] - w, r[1], r[2], r[3]], y0, LT, "v", o);
  }

  /** One leaf or fixed panel: solid wood around a hidden steel frame, with its glass. */
  leaf(id: string, x0: number, x1: number, z0: number, z1: number, o: { group?: string; steel?: "koker" | "taats" | "schuif"; fixed?: boolean; flip?: boolean } = {}) {
    const { nr } = this, group = o.group ?? "Deurblad", steel = o.steel ?? "koker", pivot = steel === "taats", slide = steel === "schuif";
    // A fixed panel next to a pivot door has the same 65 mm rails, measured from the leaf beside it.
    const rb = pivot ? TR : o.group === "Vast paneel" && this.i.exec === "taatsdeur" ? TZ + TR : S;
    const rt = pivot ? TR : o.group === "Vast paneel" && this.i.exec === "taatsdeur" ? TTOP + TR : S;
    const [ly, gy, yb] = nr === "05" ? [35, 37.5, 46] : [22, 24, 33];
    const a = x0 + S, c = x1 - S;
    this.leaves.push({ id, r: [x0, z0, x1, z1], fixed: !!o.fixed });

    const main = this.i.glass;
    let fields: Array<[number, number, GlassId]> = [[z0 + rb, z1 - rt, main]];
    if (nr === "02") {
      const [lo, hi] = this.i.exec === "roomdivider" ? [300, 360] : [290, 290];
      fields = [[z0 + rb, z0 + lo, "helder"], [z0 + lo + 36, z1 - hi - 36, main], [z1 - hi, z1 - rt, "helder"]];
    }
    const rebates: Cut[] = fields.map(([u, v]) => ({ r: [a - SP, u - SP, c + SP, v + SP], y0: ly, y1: LT + 1 }));
    const grooves: Cut[] = [
      { r: [x0 - 1, z0 - 1, x0 + ST1, z1 + 1], y0: SY[0], y1: SY[1] },
      { r: [x1 - ST1, z0 - 1, x1 + 1, z1 + 1], y0: SY[0], y1: SY[1] },
      ...(pivot
        ? [{ r: [x0 + ST0, z0 - 1, x1 - ST0, z0 + UH] as Rect, y0: UY[0], y1: UY[1] }, { r: [x0 + ST0, z1 - UH, x1 - ST0, z1 + 1] as Rect, y0: UY[0], y1: UY[1] }]
        : [{ r: [x0 - 1, z0 - 1, x1 + 1, z0 + (slide ? 26 : ST1)] as Rect, y0: SY[0], y1: SY[1] }, { r: [x0 - 1, z1 - ST1, x1 + 1, z1 + 1] as Rect, y0: SY[0], y1: SY[1] }]),
    ];
    const wood = (name: string, r: Rect, dir: "v" | "h") =>
      this.add(group, name, r, 0, LT, dir, { leaf: id, cuts: [...rebates, ...grooves].filter((q) => inter(q.r, r)) });
    wood("Stijl met sponning en groef", [x0, z0, a, z1], "v");
    wood("Stijl met sponning en groef", [c, z0, x1, z1], "v");
    wood("Regel met sponning en groef", [a, z0, c, z0 + rb], "h");
    wood("Regel met sponning en groef", [a, z1 - rt, c, z1], "h");
    for (let k = 0; k + 1 < fields.length; k++) wood("Tussenregel met sponningen", [a, fields[k][1], c, fields[k + 1][0]], "h");

    // Hidden steel
    const st = (name: string, r: Rect, y: Span, dir: "v" | "h", x: Partial<Part>) => this.add("Staal", name, r, y[0], y[1], dir, { leaf: id, mat: "staal", ...x });
    const tube = { tube: true, rho: TUBE };
    const [so, sb] = pivot ? [UH, UH] : slide ? [26, ST0] : [ST0, ST0];
    st("Koker 30 x 15 x 2 staand", [x0 + ST0, z0 + so, x0 + ST1, z1 - sb], SY, "v", tube);
    st("Koker 30 x 15 x 2 staand", [x1 - ST1, z0 + so, x1 - ST0, z1 - sb], SY, "v", tube);
    if (pivot)
      for (const [za, zb, u, v] of [[z0, z0 + UH, z0 - 1, z0 + UH - 3], [z1 - UH, z1, z1 - UH + 3, z1 + 1]])
        st("U-profiel 40 x 48 x 3 (zetwerk)", [x0 + ST0, za, x1 - ST0, zb], UY, "h", { cuts: [{ r: [x0, u, x1, v], y0: UY[0] + 3, y1: UY[1] - 3 }] });
    if (slide) st("U-profiel 30 x 20 x 3 (zetwerk)", [x0 + ST0, z0 + 6, x1 - ST0, z0 + 26], SY, "h", { cuts: [{ r: [x0, z0, x1, z0 + 23], y0: 15, y1: 39 }] });
    if (!pivot) {
      st("Koker 30 x 15 x 2 liggend", [x0 + ST1, z1 - ST1, x1 - ST1, z1 - ST0], SY, "h", tube);
      if (!slide) st("Koker 30 x 15 x 2 liggend", [x0 + ST1, z0 + ST0, x1 - ST1, z0 + ST1], SY, "h", tube);
    }
    const strip = (r: Rect, dir: "v" | "h", y: Span = SY) => this.add(group, "Afdekstrip op staal", r, y[0], y[1], dir, { leaf: id, hidden: true });
    strip([x0, z0, x0 + ST0, z1], "v");
    strip([x1 - ST0, z0, x1, z1], "v");
    if (!pivot) {
      strip([x0 + ST0, z1 - ST0, x1 - ST0, z1], "h");
      if (slide) { strip([x0 + ST0, z0, x1 - ST0, z0 + 6], "h", [12, 21]); strip([x0 + ST0, z0, x1 - ST0, z0 + 6], "h", [33, 42]); }
      else strip([x0 + ST0, z0, x1 - ST0, z0 + ST0], "h");
    }

    if (nr === "12") return this.panes(id, group, [a, z0 + rb, c, z1 - rt], !!o.flip);
    for (const [u, v, glass] of fields) {
      this.glass.push({ r: grow([a, u, c, v], 9), glass, across: false, leaf: id, y: gy });
      this.beads(grow([a, u, c, v], SP), yb, id);
    }
    if (nr === "05") {
      const n = this.rods(c - a), r = 14;
      for (let k = 1; k < n; k++) {
        const x = a + ((c - a) / n) * k;
        this.profile("Staven", "Ronde staaf Ø28", Array.from({ length: 48 }, (_, q): Pt => [x + r * Math.cos((q * Math.PI) / 24), 17 + r * Math.sin((q * Math.PI) / 24)]), z0 + rb, z1 - rt, { leaf: id, pen: 15 });
      }
    }
    if (nr === "11") this.grid(id, [a, z0 + rb, c, z1 - rt]);
  }
  rods(w: number) { return Math.max(2, Math.round(w / 105)); }

  /** Lucas: three by four panes, bars of 22 mm on both sides of one sheet of glass. */
  grid(leaf: string, f: Rect) {
    const xs = [1, 2].map((k) => f[0] + ((f[2] - f[0]) * k) / 3), zs = [1, 2, 3].map((k) => f[1] + ((f[3] - f[1]) * k) / 4), b = 11;
    const both = (name: string, r: Rect, dir: "v" | "h") => { for (const [u, v] of [[3, 23], [33, 51]]) this.add("Roeden", name, r, u, v, dir, { leaf }); };
    for (const x of xs) both("Roede staand", [x - b, f[1], x + b, f[3]], "v");
    const cut = [f[0], ...xs.flatMap((x) => [x - b, x + b]), f[2]];
    for (const z of zs) for (const k of [0, 2, 4]) both("Roede liggend", [cut[k], z - b, cut[k + 1], z + b], "h");
  }
  /** Vlakken: nine panes, each with its own sheet of glass. */
  panes(leaf: string, group: string, f: Rect, flip: boolean) {
    const m = 16, X = (q: number) => Math.round(f[0] + (f[2] - f[0]) * q), Z = (q: number) => Math.round(f[1] + (f[3] - f[1]) * q);
    const lo = (g: (q: number) => number, q: number) => g(q) + (q === 0 ? 0 : m), hi = (g: (q: number) => number, q: number) => g(q) - (q === 1 ? 0 : m);
    const rebates: Cut[] = [];
    for (const [l0, r0, o, b, own, across] of PANES) {
      const [l, r] = flip ? [1 - r0, 1 - l0] : [l0, r0];
      const c: Rect = [lo(X, l), lo(Z, o), hi(X, r), hi(Z, b)];
      const out = (i: number, e: number): Rect => [c[0] - (l === 0 ? e : i), c[1] - (o === 0 ? e : i), c[2] + (r === 1 ? e : i), c[3] + (b === 1 ? e : i)];
      const mix = this.i.glass === "mix", glass = mix ? own : this.i.glass;
      this.glass.push({ r: out(7, 9), glass, across: glass === "ribbel" && !!across, leaf, y: 24 });
      this.beads(out(10, SP), 33, leaf, 10);
      rebates.push({ r: out(10, SP), y0: 22, y1: LT + 1 });
    }
    for (const [dir, p0, a0, b0] of BARS) {
      const p = flip && dir === "v" ? 1 - p0 : p0, [a, b] = flip && dir === "h" ? [1 - b0, 1 - a0] : [a0, b0];
      const r: Rect = dir === "v" ? [X(p) - m, lo(Z, a), X(p) + m, hi(Z, b)] : [lo(X, a), Z(p) - m, hi(X, b), Z(p) + m];
      this.add(group, dir === "v" ? "Tussenstijl met sponningen" : "Tussenregel met sponningen", r, 0, LT, dir, { leaf, pen: 15, cuts: rebates.filter((q) => inter(q.r, r)) });
    }
  }

  /** Solid grip on both faces; `edge` is the closing edge of the leaf, `dir` points into the leaf. */
  grip(leaf: string, edge: number, dir: 1 | -1) {
    const slim = techDesign(this.i.design).slim!, half = slim.grip[1] * 500, z0 = this.i.gripCentre - half, z1 = this.i.gripCentre + half;
    const X = (u: number) => edge + dir * u, span = (u: number, v: number): Span => (dir > 0 ? [X(u), X(v)] : [X(v), X(u)]);
    if (slim.flatGrip) {
      const [a, b] = span(13, 78), [c, d] = span(17, 39);
      for (const [y0, y1, back] of [[-34, -14, false], [LT + 14, LT + 34, true]] as const) {
        this.add("Beslag in hout", "Greep, plat met ronde hoeken", [a, z0, b, z1], y0, y1, "v", { leaf, round: 26 });
        this.add("Beslag in hout", "Afstandslat achter greep", [c, z0 + 26, d, z1 - 26], back ? LT : -14, back ? LT + 14 : 0, "v", { leaf });
      }
      return;
    }
    // Finger groove on the side of the glass.
    const front: Pt[] = [[X(51), -40], [X(17), -40], [X(17), 0], [X(38), 0], [X(38), -20], [X(51), -20]];
    this.profile("Beslag in hout", "Greep met vingergroef", front, z0, z1, { leaf });
    this.profile("Beslag in hout", "Greep met vingergroef", front.map(([x, y]): Pt => [x, LT - y]), z0, z1, { leaf });
  }
}

const cutsOf = (p: Part) => p.group === "Deurblad" || p.group === "Paneel" || p.group === "Vast paneel" || p.group === "Roeden";
const spans = (v: number[]): Span[] => { const u = uniq(v); return u.slice(1).map((b, k): Span => [u[k], b]); };

export function buildDoor(i: TechInput): Door {
  const design = techDesign(i.design), slim = design.slim!, nr = TECH[design.id], wood = WOOD[i.species] ?? WOOD.noten!;
  const b = new Builder(i, nr, wood.rho), [LW, HB] = leafSize(i);
  const d: Door = {
    input: i, nr, title: "", sub: "", W: i.width, H: i.height, hasFrame: false, hasOpening: i.exec !== "roomdivider", wy: [0, i.wall], top: 0,
    parts: b.parts, glass: b.glass, leaves: b.leaves, hz: i.gripCentre, vx: 0, hd: [], vd: [], hTop: [], vRight: [], hDetail: [],
    details: [], notes: [], joints: [], action: null, facts: [], warnings: [], wood,
  };
  const execName = { draaideur: "draaideur", taatsdeur: "taatsdeur", schuifdeur: "schuifdeur", roomdivider: "roomdivider" }[i.exec];
  d.title = `${design.name}, ${execName}${i.sidePanel ? " met vast paneel" : ""}`;
  d.sub = nr === "13" ? `Latten van 30 mm met een smalle groef, massief ${wood.name}` : `${GLASS_WORD[nr]}, ${S} mm zichtbaar ${wood.name}`;
  const weldNotes = [
    "Stalen kokers in de hoeken gelast tot een gesloten raamwerk. Hout eromheen met elastische lijm.",
    "Hout op de hoeken met deuvels verlijmd. De sterkte zit in het staal en het glas.",
    `Afdekstrip van ${wood.name} sluit de groef: het staal is ook bij een open deur niet zichtbaar.`,
  ];
  const own: string[] = [];
  if (nr === "11") own.push("Eén ruit over de volle hoogte. Roeden van 22 mm aan beide zijden op het glas, in lijn.");
  if (nr === "11" || i.species === "wenge") own.push("Wengé: herkomst en legaliteit laten aantonen door de leverancier (EUDR).");
  if (nr === "12") own.push("Tussenstijlen 32 mm, elk vak een eigen ruit. Glasmaten per vak in de stuklijst.");
  const fact = (k: string, v: string) => d.facts.push([k, v]);
  const mm = (...v: number[]) => `${v.map((n) => nl(n)).join(" x ")} mm`;

  /** Canonical closing edge and hinge side: grip left, hinge right; with a fixed panel the other way round. */
  let mirrored = false;

  if (i.exec === "roomdivider" && slim.screen) {
    screen(b, d);
  } else if (i.exec === "roomdivider") {
    const n = i.panels, step = n > 1 ? (i.width - n * LW) / (n - 1) : 0;
    for (let k = 0; k < n; k++) b.leaf(`P${k + 1}`, k * (LW + step), k * (LW + step) + LW, 0, i.height, { group: "Paneel", fixed: true, flip: k % 2 === 1 });
    d.hz = 1200;
    d.vx = nr === "05" ? S + ((LW - 2 * S) / b.rods(LW - 2 * S)) * Math.floor(b.rods(LW - 2 * S) / 2) : LW / 2;
    d.hd = [[], [[0, LW]], [[0, i.width]]];
    d.details = [
      { t: "H", box: [-20, -25, Math.min(170, LW + 20), 79], name: "Stijl met staal en glas" },
      ...(nr === "02" ? [{ t: "V", box: [-25, i.height - 450, 80, i.height - 340], name: "Tussenregel" } as Detail] : []),
      { t: "V", box: [-25, i.height - 100, 80, i.height + 20], name: "Bovenregel met staal" },
      { t: "V", box: [-25, -15, 80, 110], name: "Onderregel met staal" },
    ];
    d.notes = [
      "Panelen vast tussen vloer en plafond, met stelpennen in het stalen raamwerk.", "Kamerhoogte ter plaatse inmeten.",
      ...(nr === "05" ? [NOTE_RODS] : []), NOTE_GLASS, "Laat raamwerk en bevestiging narekenen door een constructeur.",
    ];
    d.joints = weldNotes;
    fact("Totale maat", mm(i.width, i.height));
    fact("Paneel", `${n} x ${mm(LW, i.height, LT)}`);
    if (n > 1) fact("Tussenruimte", mm(step));
  } else if (i.exec === "draaideur") {
    const J = slim.frame * 1000, W = i.width - 20, H = i.height - 10, D = i.wall, x = J + GAP, z1 = LZ0 + HB, y = LT + GAP, e = x + LW;
    d.W = W; d.H = H; d.hasFrame = true;
    if (nr === "10") {
      // Frame in two steps: 20 mm in front, 8 mm deep.
      b.add("Kozijn", "Stijl met trede", [0, 0, J, H - J], 0, D, "v", { cuts: [{ r: [20, -1, J + 1, H], y0: -1, y1: 8 }] });
      b.add("Kozijn", "Stijl met trede", [W - J, 0, W, H - J], 0, D, "v", { cuts: [{ r: [W - J - 1, -1, W - 20, H], y0: -1, y1: 8 }] });
      b.add("Kozijn", "Bovendorpel met trede", [0, H - J, W, H], 0, D, "h", { cuts: [{ r: [20, H - J - 1, W - 20, H - 20], y0: -1, y1: 8 }] });
    } else {
      b.add("Kozijn", "Stijl", [0, 0, J, H - J], 0, D);
      b.add("Kozijn", "Stijl", [W - J, 0, W, H - J], 0, D);
      b.add("Kozijn", "Bovendorpel", [0, H - J, W, H], 0, D, "h");
    }
    b.add("Kozijn", "Aanslaglat", [J, 0, J + 12, H - J], y, D);
    b.add("Kozijn", "Aanslaglat", [J + 12, H - J - 12, W - J, H - J], y, D, "h");
    if (!i.sidePanel) b.add("Kozijn", "Aanslaglat", [W - J - 12, 0, W - J, H - J - 12], y, D);
    b.leaf("1", x, e, LZ0, z1, { flip: i.side === "links" && !i.sidePanel });
    const leaf = b.leaves[0];
    if (i.sidePanel) {
      const x2 = e + GAP;
      b.leaf("V", x2, x2 + i.sidePanelWidth, 0, z1 + GAP, { group: "Vast paneel", fixed: true });
      b.profile("Kozijn", "Aanslagprofiel op vast paneel", [[x2 - 12, 57], [x2, 57], [x2, LT], [x2 + 30, LT], [x2 + 30, 72], [x2 - 12, 72]], 0, H - J - 12, { leaf: "V" });
      b.grip("1", e, -1);
      [leaf.axis, leaf.free] = [x, e];
      mirrored = i.side === "rechts";
    } else {
      b.grip("1", x, 1);
      [leaf.axis, leaf.free] = [e, x];
      mirrored = i.side === "links";
    }
    d.vx = sectionX(b, nr, x, LW);
    d.hd = [[], [[0, J], [x, e], ...(i.sidePanel ? [] : [[W - J, W] as Span])], [[0, W]]];
    d.hDetail = [[0, J], [x, x + S], [e - S, e], [W - J, W]];
    const deep = Math.min(D + 14, 124);
    d.details = i.sidePanel
      ? [
          { t: "H", box: [d.vx - 80, -20, d.vx + 80, 74], name: "Staven voor het glas" },
          { t: "H", box: [e - 83, -55, e + 87, 90], name: "Greep, deur en vast paneel" },
        ]
      : [
          { t: "H", box: [-15, -55, 150, deep], name: nr === "10" ? "Kozijn met trede, stijl en greep" : "Kozijn, stijl met staal en greep" },
          { t: "H", box: [W - 116, -20, W + 19, deep], name: "Scharnierzijde" },
        ];
    d.details.push({ t: "V", box: [-45, H - 116, 120, H + 14], name: "Bovenregel en kozijn" }, { t: "V", box: [-45, -15, 120, 110], name: "Onderregel" });
    d.notes = [
      ...(i.sidePanel ? ["Geen tussenstijl: de deur sluit tegen het vaste paneel.", NOTE_RODS] : []), NOTE_GLASS,
      "Scharnieren en greep in het staal schroeven, met ingelaste moeren of draadbussen.", NOTE_CALC,
    ];
    d.joints = weldNotes;
    d.action = { title: "Draaien", lines: ["Stippellijn: punt aan de scharnierzijde.", "Draait naar de kijker toe."] };
    fact("Wandopening", mm(i.width, i.height));
    fact("Kozijn buitenwerks", mm(W, H, D));
    fact("Deurblad", mm(LW, HB, LT));
    if (i.sidePanel) fact("Vast paneel", mm(i.sidePanelWidth, z1 + GAP, LT));
    else fact("Dagmaat tussen de aanslaglatten", mm(W - 2 * (J + 12), H - J - 12));
    fact("Speling", `${GAP} mm rondom, ${LZ0} mm onder`);
  } else if (i.exec === "taatsdeur") {
    const W = i.width, H = i.height, side = i.sidePanel, x = side ? 8 : 4, e = x + LW, z0 = TZ, z1 = TZ + HB;
    const px = side ? x + PIVOT : e - PIVOT, k = side ? 1 : -1;
    d.wy = [27 - i.wall / 2, 27 + i.wall / 2];
    b.leaf("1", x, e, z0, z1, { steel: "taats", flip: i.side === "links" && !side });
    if (side) b.leaf("V", e + 4, W, 0, H, { group: "Vast paneel", fixed: true });
    b.grip("1", side ? e : x, side ? -1 : 1);
    const leaf = b.leaves[0];
    [leaf.axis, leaf.free] = side ? [px, e] : [px, x];
    mirrored = i.side === (side ? "rechts" : "links");
    const at = (u: number, v: number, a: number, c: number): Rect => [Math.min(px + k * u, px + k * v), a, Math.max(px + k * u, px + k * v), c];
    const fit = (name: string, r: Rect, y0: number, y1: number) => b.add("Beslag", name, r, y0, y1, "h", { mat: "beslag", hidden: true });
    fit("Onderspeun System Fx 70 mm", at(-35, 175, z0, z0 + 38), 11, 43);
    fit("Bovenspeun 70 mm", at(-35, 136.5, z1 - 44, z1), 11, 43);
    fit("Vloerplaat 80 x 40 x 9", at(-40, 40, 0, 9), 7, 47);
    fit("Plafondplaat 70 x 40 x 23", at(-35, 35, H, H + 23), 7, 47);
    d.vx = sectionX(b, nr, x, LW);
    d.hd = [[], [[x, e], ...(side ? [[e + 4, W] as Span] : [])], [[0, W]]];
    d.hDetail = [[x, x + S], [e - S, e], ...(side ? [[e + 4, e + 4 + S] as Span] : [])];
    const deep = Math.min(d.wy[1] + 27, 114), sx = side ? x : e;
    d.details = [
      { t: "H", box: side ? [e - 55, -50, e + 65, 104] : [x - 20, -50, x + 110, 104], name: side ? "Greep en vast paneel" : "Sluitzijde met greep" },
      { t: "H", box: side ? [sx - 20, -30, sx + 110, deep] : [sx - 110, -30, sx + 20, deep], name: "Taatszijde" },
      { t: "V", box: [-30, z1 - 95, 85, H + 35], name: "Bovenspeun in de regel", at: px + k * 30 },
      { t: "V", box: [-30, -15, 85, z0 + 100], name: "Onderspeun in de regel", at: px + k * 30 },
    ];
    d.notes = [
      "Getekend op FritsJurgens System Fx, 70 mm. Exacte freesmaten bij de leverancier opvragen.",
      "U-profiel om de taats: daardoor zijn boven- en onderregel 65 mm.",
      `Speling: ${TZ} mm onder, ${TTOP} mm boven, 8 mm aan de taatszijde.`, "Vloerverwarming bij de vloerplaat uitsluiten.",
      ...(nr === "05" ? [NOTE_RODS] : []), NOTE_GLASS, NOTE_CALC,
    ];
    d.joints = [
      "Kokers en U-profielen gelast tot een gesloten raamwerk. Hout eromheen met elastische lijm.",
      "Taatsbeslag in het U-profiel schroeven, niet alleen in het hout.", weldNotes[1],
    ];
    d.action = { title: "Draaien", lines: [`Taats ${PIVOT} mm uit de zijkant van het blad.`, "Draait twee kanten op. Vaste standen op 0 en 90 graden."] };
    fact("Wandopening, afgewerkt", mm(W, H));
    fact("Deurblad", mm(LW, HB, LT));
    if (side) fact("Vast paneel", mm(i.sidePanelWidth, H, LT));
    fact("Hart taats uit de zijkant", mm(PIVOT));
    fact("Vrije doorgang bij 90 graden, zonder greep", `ca. ${mm(LW - PIVOT - LT / 2 + 4)}`);
    fact("Speling", `${TZ} mm onder, ${TTOP} mm boven, 4 en 8 mm opzij`);
  } else {
    const W = i.width, H = i.height, x = -10, e = x + LW, z1 = LZ0 + HB, travel = LW - (slim.flatGrip ? 130 : 95);
    d.wy = [64, 64 + i.wall]; d.top = z1 + 83;
    b.leaf("1", x, e, LZ0, z1, { steel: "schuif", flip: i.side === "links" });
    b.grip("1", x, 1);
    b.leaves[0].slide = travel;
    mirrored = i.side === "links";
    const a = x - 24, c = e + travel + 24, ka = a + 20, kc = c - 20;
    b.add("Koof", "Voorstuk", [a, z1 - 10, c, z1 + 83], -24, -4, "h");
    b.add("Koof", "Bovenstuk", [a, z1 + 63, c, z1 + 83], -4, 64, "h");
    for (const u of [a, c - 20]) b.add("Koof", "Kopstuk", [u, z1 - 10, u + 20, z1 + 63], -4, 64);
    const fit = (name: string, r: Rect, y0: number, y1: number, seen = false, dir: "v" | "h" = "h") => b.add("Beslag", name, r, y0, y1, dir, { mat: "beslag", hidden: !seen });
    fit("Looprail 34 x 40", [ka, z1 + 15, kc, z1 + 55], 10, 44, true);
    fit("Hoeklijn 60 x 60 x 6, liggend been", [ka, z1 + 55, kc, z1 + 61], 4, 64, true);
    fit("Hoeklijn 60 x 60 x 6, staand been", [ka, z1 + 1, kc, z1 + 55], 58, 64, true);
    for (const u of [x + 90, e - 90]) fit("Ophangbout M10", [u - 5, z1 - 22, u + 5, z1 + 15], 22, 32, false, "v");
    fit("Vloergeleider", [W - 50, 0, W, 4], 14, 40);
    fit("Vloergeleider, vin", [W - 50, 4, W, 24], 22, 32);
    d.vx = sectionX(b, nr, x, LW);
    d.hd = [[], [[x, e]], [[0, W]]];
    d.hDetail = [[x, x + S], [e - S, e]];
    const deep = 64 + Math.min(i.wall, 100) + 10;
    d.details = [
      { t: "H", box: [-50, -50, 80, deep], name: "Greepzijde en wandopening" },
      { t: "H", box: [W - 50, -20, W + 75, deep], name: "Overlap op de wand" },
      { t: "V", box: [-40, z1 - 73, Math.min(175, d.wy[1] + 11), z1 + 97], name: "Rail, hoeklijn en koof", at: x + 90 },
      { t: "V", box: [-40, -15, 85, 110], name: "Onderregel met vloergeleider", at: W - 25 },
    ];
    d.notes = [
      "Getekend op rail 34 x 40 mm (Hawa Junior 100 of gelijkwaardig, tot 100 kg), met demping.",
      "Hoogte tussen rail en blad (15 mm) en ophanging bij de leverancier controleren.",
      "Hoeklijn in een dragende wand verankeren. Lichte wand eerst verstevigen.", "Railstop zo stellen dat de greep niet tegen de wand komt.",
      ...(nr === "05" ? [NOTE_RODS] : []), NOTE_GLASS, NOTE_CALC,
    ];
    d.joints = [
      "Kokers en U-profiel gelast tot een gesloten raamwerk. Hout eromheen met elastische lijm.", "Ophangbouten in moeren, gelast in de bovenste koker.",
      "U-profiel onderin is tegelijk de sleuf voor de vloergeleider.", weldNotes[1],
    ];
    d.action = { title: "Schuiven", lines: [`Stippellijn: open stand. Schuift naar ${i.side}.`] };
    fact("Wandopening, afgewerkt", mm(W, H));
    fact("Deurblad", mm(LW, HB, LT));
    fact("Slag", mm(travel));
    fact("Vrije doorgang", `ca. ${mm(travel - 10)}`);
    fact("Koof, lengte x hoogte x diepte", mm(c - a, 93, 88));
    fact("Vrije wand nodig naast de opening", mm(c - W));
    fact("Vrije wand nodig boven de opening", mm(d.top - H));
  }

  // Keep the horizontal section clear of horizontal bars.
  const bars = b.parts.filter((p) => p.dir === "h" && cutsOf(p)).map((p): Span => [p.r[1], p.r[3]]);
  const free = (z: number) => !bars.some(([u, v]) => z > u - 8 && z < v + 8);
  d.hz = [0, 30, -30, 60, -60, 90, -90].map((o) => d.hz + o).find(free) ?? d.hz;

  // Dimension chains follow the visible wood along the section lines.
  const along = (z: number, ok: (p: Part) => boolean = () => true) =>
    b.parts.filter((p) => p.dir === "v" && !p.hidden && !p.prof && cutsOf(p) && ok(p) && p.r[1] < z && z < p.r[3]).flatMap((p) => [p.r[0], p.r[2]]);
  const upright = (x: number) => b.parts.filter((p) => p.dir === "h" && !p.hidden && cutsOf(p) && p.r[0] < x && x < p.r[2]).flatMap((p) => [p.r[1], p.r[3]]);
  const [lx0, lz0, lx1, lz1] = b.leaves[0].r;
  if (nr !== "13") {
    d.hd[0] = spans(along(d.hz));
    d.vd = [spans(upright(d.vx)), [[lz0, lz1]], [[0, d.H]]];
    if (i.exec === "roomdivider") d.vd = d.vd.slice(0, 1).concat([[[0, d.H]]]);
    if (i.exec === "schuifdeur") d.vd[2] = [[0, d.top]];
    if (!d.hDetail.length) d.hDetail = [[0, S]];
  }
  if (nr === "12") {
    const first = (p: Part) => p.leaf === b.leaves[0].id, iz = lz1 - lz0;
    d.hTop = spans(along(lz0 + iz * 0.94, first));
    d.hd.splice(1, 0, spans(along(lz0 + iz * 0.2, first)));
    if (b.leaves.length === 1) d.vRight = spans(upright(lx0 + (lx1 - lx0) * (b.i.side === "links" && i.exec !== "roomdivider" ? 0.12 : 0.88)));
  }
  if (i.exec === "roomdivider") d.hd = d.hd.filter((c) => c.length);

  if (i.exec !== "roomdivider") fact("Hart greep boven de vloer", mm(i.gripCentre));
  if (nr === "05") {
    const w = LW - 2 * S, n = b.rods(w);
    fact("Staven", `${n - 1} per blad, hart op hart ${mm(w / n)}`);
    if (i.sidePanel) { const v = i.sidePanelWidth - 2 * S, m = b.rods(v); fact("Staven in het vaste paneel", `${m - 1}, hart op hart ${mm(v / m)}`); }
  }
  d.notes = [...own, ...d.notes];
  if (mirrored) mirror(d);
  if (nr === "12" && mirrored) d.vRight = [];

  // Weights and warnings
  let heaviest = 0;
  const seen = new Set<string>();
  for (const l of b.leaves) {
    const kg = leafWeight(d, l.id), name = l.id === "V" ? "Gewicht vast paneel" : l.fixed ? (slim.screen ? "Gewicht" : "Gewicht per paneel") : "Gewicht deurblad";
    if (!l.fixed) heaviest = Math.max(heaviest, kg);
    if (!seen.has(name)) fact(name, `ca. ${Math.round(kg)} kg`);
    seen.add(name);
  }
  if (i.exec === "schuifdeur" && heaviest > RAIL_MAX_KG) d.warnings.push(`Het blad weegt ca. ${Math.round(heaviest)} kg. De getekende rail draagt tot ${RAIL_MAX_KG} kg: kies een zwaardere rail.`);
  if (i.exec !== "roomdivider") {
    const L = RULES[i.exec], out = (v: number, [p, q]: Span) => v < p || v > q;
    if (out(LW, L.w)) d.warnings.push(`Een deurblad van ${nl(LW)} mm breed valt buiten de voorlopige grenzen (${L.w[0]} tot ${L.w[1]} mm).`);
    if (out(HB, L.h)) d.warnings.push(`Een deurblad van ${nl(HB)} mm hoog valt buiten de voorlopige grenzen (${L.h[0]} tot ${L.h[1]} mm).`);
  } else {
    const L = RULES.roomdivider;
    if (i.height > L.h[1] || i.height < L.h[0]) d.warnings.push(`Een hoogte van ${nl(i.height)} mm valt buiten de voorlopige grenzen (${L.h[0]} tot ${L.h[1]} mm).`);
  }
  return d;
}

/** Section through the middle of the leaf, or through the rod closest to it. */
function sectionX(b: Builder, nr: string, x: number, w: number): number {
  const iw = w - 2 * S;
  if (nr !== "05") return x + w / 2;
  const n = b.rods(iw);
  return x + S + (iw / n) * Math.floor(n / 2);
}

/** Latten: slats of 30 mm with a groove, about 31 mm apart, one screen without glass. */
function screen(b: Builder, d: Door) {
  const { width: W, height: H } = b.i, ES = 36, LB = 30, PH = 62, BH = 42, RZ: Span = [1060, 1088];
  const n = Math.max(3, Math.round((W - 2 * ES - 31) / 61)), g = (W - 2 * ES - n * LB) / (n + 1), o = { leaf: "P1" };
  b.leaves.push({ id: "P1", r: [0, 0, W, H], fixed: true });
  const groove = (x: number, z0: number, z1: number): Cut[] => [[-1, 5], [LT - 5, LT + 1]].map(([y0, y1]) => ({ r: [x - 2, z0 - 1, x + 2, z1 + 1], y0, y1 }));
  for (const x of [0, W - ES]) b.add("Paneel", "Eindstijl met groef", [x, 0, x + ES, H], 0, LT, "v", { ...o, cuts: groove(x + ES / 2, 0, H) });
  b.add("Paneel", "Plint", [ES, 0, W - ES, PH], 0, LT, "h", o);
  b.add("Paneel", "Bovenregel", [ES, H - BH, W - ES, H], 0, LT, "h", o);
  b.add("Paneel", "Tussenregel, door de latten", [ES, RZ[0], W - ES, RZ[1]], 13, 41, "h", o);
  for (let k = 0; k < n; k++) {
    const x = ES + g + k * (LB + g);
    b.add("Paneel", "Lat met groef", [x, PH, x + LB, H - BH], 0, LT, "v", { ...o, pen: 20, cuts: [...groove(x + LB / 2, PH, H - BH), { r: [x - 1, RZ[0], x + LB + 1, RZ[1]], y0: 13, y1: 41 }] });
  }
  const x = ES + g;
  d.vx = ES + g / 2; d.hz = 1300;
  d.hDetail = [[0, ES], [ES, x], [x, x + LB], [x + LB, x + LB + g], [x + LB + g, x + 2 * LB + g]];
  d.hd = [[[0, W]]];
  d.vd = [[[0, PH], [PH, RZ[0]], RZ, [RZ[1], H - BH], [H - BH, H]], [[0, H]]];
  d.details = [
    { t: "H", box: [-15, -25, 190, 79], name: "Eindstijl en latten met groef" }, { t: "V", box: [-25, 1010, 80, 1140], name: "Tussenregel" },
    { t: "V", box: [-25, H - 100, 80, H + 20], name: "Bovenregel" }, { t: "V", box: [-25, -15, 80, 110], name: "Plint" },
  ];
  d.joints = [
    "Latten met pen van 20 mm in plint en bovenregel. Tussenregel loopt door een sleuf in de latten.",
    "Eindstijlen met pen-en-gat aan plint en bovenregel. Geen beslag in het zicht.",
  ];
  d.notes = [
    `${n} latten, opening tussen de latten ${nl(g)} mm.`, "Vast tussen vloer en plafond, met stelpennen in plint en bovenregel.", "Kamerhoogte en breedte ter plaatse inmeten.",
    "Laat de bevestiging narekenen door een constructeur.",
  ];
  d.facts.push(["Totale maat", `${nl(W)} x ${nl(H)} x ${LT} mm`], ["Latten", `${n} stuks van ${LB} mm`], ["Opening tussen de latten", `${nl(g)} mm`]);
}

/** Mirror the whole door left to right. */
function mirror(d: Door) {
  const X = (x: number) => d.W - x, R = (r: Rect): Rect => [X(r[2]), r[1], X(r[0]), r[3]], M = (s: Span): Span => [X(s[1]), X(s[0])];
  for (const p of d.parts) {
    p.r = R(p.r);
    p.cuts = p.cuts.map((c) => ({ ...c, r: R(c.r) }));
    if (p.prof) p.prof = p.prof.map(([x, y]): Pt => [X(x), y]);
  }
  for (const g of d.glass) g.r = R(g.r);
  for (const l of d.leaves) {
    l.r = R(l.r);
    if (l.axis !== undefined) l.axis = X(l.axis);
    if (l.free !== undefined) l.free = X(l.free);
    if (l.slide !== undefined) l.slide = -l.slide;
  }
  d.vx = X(d.vx);
  d.hd = d.hd.map((c) => c.map(M));
  d.hTop = d.hTop.map(M);
  d.hDetail = d.hDetail.map(M);
  for (const t of d.details) {
    if (t.t === "H") t.box = R(t.box);
    if (t.at !== undefined) t.at = X(t.at);
  }
}

// ---------- lists ----------

export type PartRow = { group: string; name: string; n: number; l: number; b: number; t: number };
const ORDER = ["Deurblad", "Paneel", "Vast paneel", "Staal", "Staven", "Roeden", "Beslag in hout", "Kozijn", "Glaslatten", "Koof", "Beslag"];
export function partList(d: Door): PartRow[] {
  const rows = new Map<string, PartRow>();
  for (const p of d.parts) {
    const [l, b, t] = partSize(p).map((v) => Math.round(v * 10) / 10), k = [p.group, p.name, Math.round(l), Math.round(b), t].join("|");
    const row = rows.get(k);
    if (row) row.n++;
    else rows.set(k, { group: p.group, name: p.name, n: 1, l: Math.round(l), b: Math.round(b), t });
  }
  return [...rows.values()].sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group));
}
const GLASS_NAME: Record<GlassId, string> = {
  helder: "Helder", ribbel: "Geribbeld", blokjes: "Blokjesglas", satijn: "Satijnglas", grijs: "Grijs getint", brons: "Brons getint", rook: "Rookglas", mix: "Gemengd",
};
export function glassList(d: Door): PartRow[] {
  const rows = new Map<string, PartRow>();
  for (const g of d.glass) {
    const l = Math.round(g.r[3] - g.r[1]), b = Math.round(g.r[2] - g.r[0]), name = GLASS_NAME[g.glass] + (g.across ? ", liggend" : ""), k = [name, l, b].join("|");
    const row = rows.get(k);
    if (row) row.n++;
    else rows.set(k, { group: "Glas 8 mm", name, n: 1, l, b, t: 8 });
  }
  return [...rows.values()];
}
export const woodVolume = (d: Door) => d.parts.filter((p) => p.mat === "hout").reduce((t, p) => t + partVolume(p), 0) * 1e-9;

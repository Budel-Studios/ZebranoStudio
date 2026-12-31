import { allowance, DEFAULT_STATE, DESIGNS, EXECS, isArched, layout, MERLE_BARS, OLD_DESIGNS, RULES, type ConfigState, type GlassId, type Layout, type SpeciesId } from "@/data/configurator";
import type { UitvoeringSlug } from "@/data/uitvoeringen";
import { BAR, barPins, behind, CUP, CUP_DEEP, GEUL, GRIP_POSITIONS, GRIP_SIZES, handle, HANDLES, leafGrip, RAIL, railShape, VLEUGEL, VLEUGEL_ANGLE, VOUW, VOUW_GROOVE, type GripPos, type GripSize, type HandleId } from "@/lib/tekening/handles";
import { type Hole, holeOutline, holesBetween, PROFILES } from "@/lib/profiel";

/**
 * Parametric construction of the slim solid-wood doors, for the drawing tool
 * on /admin. Same rules as the owner's drawing scripts (collectie, slank,
 * uitvoeringen, ontwerp11, ontwerp14, ontwerp15, ontwerp19), but for every size. How an
 * opening is divided into leaf, side lights and top light comes from layout()
 * in data/configurator.ts, so the 3D configurator and the drawings agree.
 *
 * Everything in mm. x = right, y = depth (front face of the leaf = 0, + is
 * behind it), z = up from the finished floor. Not structurally calculated.
 */

export type Pt = [number, number];
/** x0, z0, x1, z1 */
export type Rect = [number, number, number, number];
/** `poly` = outline in the front view when it is not a rectangle; r is then its bounds. */
export type Cut = { r: Rect; y0: number; y1: number; poly?: Pt[] };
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
  /** Cross-section of a moulded part, (x, y) when it stands and (y, z) when it lies; otherwise it is a box. */
  prof?: Pt[];
  /** Outline in the front view when the part is not a rectangle; r is then its bounds. */
  poly?: Pt[];
  /** Net size of a shaped part: length and width of the piece it is cut from. */
  size?: [number, number];
  /** Corner radius in the front view. */
  round?: number;
  /** Mitred at both ends. */
  mitre?: boolean;
  /** Rectangular steel tube, wall 2 mm. */
  tube?: boolean;
};
export type Pane = { r: Rect; poly?: Pt[]; glass: GlassId; across: boolean; leaf: string; y: number };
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
/** Moulded edge around one opening of a leaf. `flat` = where the groove of the Vouw takes its place on the closing stile, at x. */
export type Moulding = Hole & { leaf: string; dy: number; flat?: { x: number; z: Span } };
/** Enlarged detail: H = horizontal section (x, y), V = vertical section (y, z). */
export type Detail = { t: "H" | "V"; box: Rect; name: string; at?: number; dims?: DetailDim[] };
/** Extra size in a detail. H: a width (x) at depth `at`, or a depth (y) at width `at` when `vert`. V: a depth (y) at height `at`, or a height (z) at depth `at` when `vert`. */
export type DetailDim = { s: Span; at: number; vert?: boolean };
export type Span = [number, number];

export type Lights = "geen" | "links" | "rechts" | "beide";
export type TechInput = {
  design: string;
  exec: UitvoeringSlug;
  /** Finished wall opening; for a room divider the total size. */
  width: number;
  height: number;
  wall: number;
  /** Side of the hinges or pivot; for a sliding door the side it opens to. */
  side: "links" | "rechts";
  /** Chosen side lights; an opening that is too wide for one leaf gets one anyway, see divide(). */
  lights: Lights;
  topLight: boolean;
  /** Size of the leaf next to a side light and under a top light; 0 = as large as fits. */
  leafW: number;
  leafH: number;
  panels: number;
  gap: number;
  species: SpeciesId;
  glass: GlassId;
  gripCentre: number;
  /** "eigen" = the grip of the design itself, otherwise one of the standard grips. */
  handle: HandleId;
  /** Only for the raised standard grips; the position only for the large one. */
  gripSize: GripSize;
  gripPos: GripPos;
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
  mouldings: Moulding[];
  /** Section positions. */
  hz: number;
  vx: number;
  hd: Span[][];
  vd: Span[][];
  hTop: Span[];
  vRight: Span[];
  /** Radii in the front view: centre, radius, direction of the line in degrees. */
  radii: Array<{ c: Pt; r: number; deg: number }>;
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
  "walnoot-02": "02", "walnoot-03": "03", "walnoot-05": "05",
  "massief-11": "11", "massief-12": "12", "massief-13": "13", "massief-14": "14",
  "massief-15": "15", "massief-16": "16", "massief-19": "19",
};
export const TECH_DESIGNS = DESIGNS.filter((d) => TECH[d.id] && d.slim);
export const techDesign = (id: string) => TECH_DESIGNS.find((d) => d.id === id) ?? TECH_DESIGNS[0];
export const frameWidth = (id: string) => (techDesign(id).slim!.frame * 1000);

export const nl = (v: number, digits = 1) => String(Math.round(v * 10 ** digits) / 10 ** digits).replace(".", ",");

// ---------- sizes: wall opening <-> leaf ----------

const asConfig = (i: TechInput): ConfigState => ({
  ...DEFAULT_STATE, design: i.design, exec: i.exec, frame: i.exec === "taatsdeur" ? "geen" : "smal", mount: "op", width: i.width, height: i.height,
  side: i.lights, top: i.topLight ? "boven" : "geen", leafW: i.leafW, leafH: i.leafH,
});

export type Division = Layout & { lights: Lights; topLight: boolean };
/** Divide the opening into leaf, side lights and top light. Adds a light when one leaf cannot fill the opening. */
export function divide(i: TechInput): Division {
  const first = layout(asConfig(i)), n = { ...i };
  if (first.needBoth) n.lights = "beide";
  // The first side light goes on the closing side, away from the hinge or pivot.
  else if (first.needSide && i.lights === "geen") n.lights = i.side === "links" ? "rechts" : "links";
  if (first.needTop) n.topLight = true;
  return { ...layout(asConfig(n)), lights: n.lights, topLight: n.topLight };
}

export function leafSize(i: TechInput): [number, number] {
  if (i.exec !== "roomdivider") { const q = divide(i); return [q.leafW, q.leafH]; }
  if (techDesign(i.design).slim!.screen) return [i.width, i.height];
  return [Math.floor((i.width - (i.panels - 1) * i.gap) / i.panels), i.height];
}
/** Opening that belongs to a single leaf of this size, without side lights or top light. */
export function openingFor(i: TechInput, leafW: number, leafH: number): [number, number] {
  const [a, b] = allowance(asConfig(i));
  return [leafW + a, leafH + b];
}

/** Centre of the grip above the floor in the drawing. Newer designs measure it from the bottom of the leaf. */
function drawnGrip(nr: string, grip: number, exec: UitvoeringSlug): number {
  const fromLeaf: Record<string, number> = { "14": 1000, "15": 506, "16": 858 };
  return nr in fromLeaf ? fromLeaf[nr] + (exec === "taatsdeur" ? TZ : LZ0) : grip * 1000;
}
/** Jim starts just above the floor, so its centre is much lower. */
function gripRange(i: TechInput): [number, number] {
  const h = handle(i.handle);
  if (i.handle === "eigen") return TECH[i.design] === "15" ? [510, 900] : [700, 1400];
  if (h.id === "schaduwregel") return [900, 1200];
  // Within the straight part of the leaf, 20 mm clear at both ends.
  const [w, l] = leafSize(i), low = i.exec === "taatsdeur" ? TZ : LZ0, half = (GRIP_SIZES.find((s) => s.id === i.gripSize)?.length ?? 0) / 2;
  return [low + 20 + half, low + l - (rounded(i) ? w / 2 : 20) - half];
}
/** Lower and upper end of a raised standard grip above the floor. */
export function gripSpan(i: TechInput): Span {
  const low = i.exec === "taatsdeur" ? TZ : LZ0, [a, b] = leafGrip(leafSize(i)[1], i.gripSize, i.gripPos, i.gripCentre - low);
  return [low + a, low + b];
}
const rounded = (i: TechInput) => { const q = divide(i); return isArched({ design: i.design, exec: i.exec, side: q.lights, top: q.topLight ? "boven" : "geen" }); };

/** Standard grips that fit this door. A room divider has none. */
export function handlesFor(i: TechInput) {
  if (i.exec === "roomdivider") return [];
  const nr = TECH[i.design];
  return HANDLES.filter(({ id }) =>
    id === "geul" ? ["03", "14", "15"].includes(nr) : id === "schaduwregel" ? ["02", "03", "15"].includes(nr) : true);
}
/** Lengths that fit: on a round leaf a grip cannot run to the top. */
export const sizesFor = (i: TechInput) => GRIP_SIZES.filter((s) => s.id !== "volledig" || !rounded(i));
/** Choose a grip and put it at its drawn height. */
export function withHandle(i: TechInput, id: HandleId): TechInput {
  const h = handle(id), slim = techDesign(i.design).slim!, n = { ...i, handle: id };
  if (!h.centre) return { ...n, gripCentre: drawnGrip(TECH[i.design], slim.grip[0], i.exec) };
  const [lo, hi] = gripRange(n);
  return { ...n, gripCentre: Math.floor(Math.max(lo, Math.min(hi, h.centre + (i.exec === "taatsdeur" ? TZ : LZ0)))) };
}
export const isSized = (i: TechInput) => i.exec !== "roomdivider" && !!handle(i.handle).sized;
/** A grip that follows the height of the leaf has no centre to choose. */
export const hasCentre = (i: TechInput) => i.handle === "eigen" || !!handle(i.handle).length || (isSized(i) && (i.gripSize === "klein" || i.gripSize === "middel"));

export function defaults(design: string, exec: UitvoeringSlug): TechInput {
  const d = techDesign(design), slim = d.slim!;
  const e = d.execs && !d.execs.includes(exec) ? d.execs[0] : exec;
  const base: TechInput = {
    design: d.id, exec: e, width: 0, height: 0, wall: 100, side: "rechts", lights: "geen", topLight: false, leafW: 0, leafH: 0, panels: 3, gap: 220,
    species: slim.species[0], glass: slim.glass[0] ?? "helder", gripCentre: drawnGrip(TECH[d.id], slim.grip[0], e), handle: "eigen", gripSize: "groot", gripPos: "midden",
  };
  if (e === "roomdivider") [base.width, base.height] = slim.size.roomdivider;
  else {
    [base.width, base.height] = openingFor(base, ...slim.size.taatsdeur);
    // Drawn with a side light on the closing side.
    if (slim.sideLight) { base.width += slim.sideLight; base.lights = "links"; base.leafW = slim.size.taatsdeur[0]; }
    // The same grip as in the configurator.
    if (slim.startGrip) return withHandle({ ...base, gripSize: slim.startGrip.gripSize }, slim.startGrip.handle as HandleId);
  }
  return base;
}

/** Other design or uitvoering: keep the opening in the wall and what still applies. */
export function change(prev: TechInput, design: string, exec: UitvoeringSlug): TechInput {
  const n = defaults(design, exec), keep = (...k: Array<keyof TechInput>) => Object.assign(n, Object.fromEntries(k.map((q) => [q, prev[q]])));
  if ((n.exec === "roomdivider") !== (prev.exec === "roomdivider")) return n;
  if (n.exec === "roomdivider") return keep("height", "gap", ...(techDesign(n.design).slim!.screen === techDesign(prev.design).slim!.screen ? (["width", "panels"] as const) : []));
  // An untouched door moves to the drawn size of the new design; a size someone entered stays.
  const start = defaults(prev.design, prev.exec);
  if (prev.width !== start.width || prev.height !== start.height || prev.topLight || (prev.lights === "geen") !== (start.lights === "geen") || prev.leafW !== start.leafW) keep("width", "height", "lights", "topLight", "leafW", "leafH");
  else if (n.lights !== "geen") n.lights = prev.side === "links" ? "rechts" : "links";
  keep("wall", "side");
  if (n.design === prev.design) keep("species", "glass", ...(n.exec === prev.exec ? (["gripCentre"] as const) : []));
  // The grip a design starts with changes along with the design; a grip someone chose stays.
  const own = prev.handle === start.handle && prev.gripSize === start.gripSize;
  if (n.design === prev.design && n.exec === prev.exec && prev.handle === "eigen") keep("handle", "gripCentre");
  else if (!own && prev.handle !== "eigen" && handlesFor(n).some((h) => h.id === prev.handle)) {
    if (sizesFor(n).some((s) => s.id === prev.gripSize)) keep("gripSize");
    keep("gripPos");
    if (n.design === prev.design && n.exec === prev.exec) keep("handle");
    else Object.assign(n, withHandle(n, prev.handle));
  }
  // The leaf may no longer fit next to the light: let it follow the opening again.
  const e = check(n);
  if (e.leafW) n.leafW = 0;
  if (e.leafH) n.leafH = 0;
  return n;
}

/** The chosen values in the page address (?t=…), so a drawing can be reopened or shared. */
const KEYS = ["design", "exec", "width", "height", "wall", "side", "lights", "topLight", "leafW", "leafH", "panels", "gap", "species", "glass", "gripCentre", "handle", "gripSize", "gripPos"] as const;
/** Links from the first days (23-12-2026), with one fixed panel next to the door. */
const OLD_KEYS = ["design", "exec", "width", "height", "wall", "side", "sidePanel", "sidePanelWidth", "panels", "gap", "species", "glass", "gripCentre"] as const;
export const encodeTech = (i: TechInput) => KEYS.map((k) => String(i[k])).join("~");
export function decodeTech(v: unknown): TechInput {
  const parts = typeof v === "string" ? v.split("~") : [], first = defaults(TECH_DESIGNS[0].id, "taatsdeur");
  const old = parts.length === OLD_KEYS.length;
  // Links from before the standard grips and from before their lengths (30-12-2026).
  if (parts.length === KEYS.length - 3) parts.push("eigen");
  if (parts.length === KEYS.length - 2) parts.push(parts.at(-1) === "vouw" ? "volledig" : "groot", "midden");
  if (parts.length !== KEYS.length && !old) return first;
  const q: Partial<Record<(typeof KEYS)[number] | (typeof OLD_KEYS)[number], string>> = Object.fromEntries((old ? OLD_KEYS : KEYS).map((k, n) => [k, parts[n]]));
  const d = TECH_DESIGNS.find((x) => x.id === (OLD_DESIGNS[q.design ?? ""] ?? q.design)), exec = EXECS.find((e) => e.id === q.exec)?.id;
  if (!d || !exec) return first;
  const n = defaults(d.id, exec), slim = d.slim!;
  if (n.exec !== exec) return n;
  const i: TechInput = {
    ...n, width: Number(q.width), height: Number(q.height), wall: Number(q.wall), side: q.side === "links" ? "links" : "rechts",
    lights: (["links", "rechts", "beide"] as const).find((x) => x === q.lights) ?? "geen", topLight: q.topLight === "true",
    leafW: Number(q.leafW ?? 0), leafH: Number(q.leafH ?? 0), panels: Number(q.panels), gap: Number(q.gap),
    species: slim.species.find((x) => x === q.species) ?? n.species, glass: slim.glass.find((x) => x === q.glass) ?? n.glass, gripCentre: Number(q.gripCentre),
    handle: HANDLES.find((h) => h.id === q.handle)?.id ?? "eigen",
    gripSize: GRIP_SIZES.find((s) => s.id === q.gripSize)?.id ?? n.gripSize, gripPos: GRIP_POSITIONS.find((s) => s.id === q.gripPos)?.id ?? n.gripPos,
  };
  if (q.sidePanel === "true") {
    i.lights = i.side === "links" ? "rechts" : "links";
    i.leafW = i.width - allowance(asConfig(i))[0] - Number(q.sidePanelWidth);
  }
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
  const [a, b] = allowance(asConfig(i)), [maxW, maxH] = RULES.opening, [minL] = RULES.licht, bad = (v: number) => !Number.isFinite(v);
  if (bad(i.width) || i.width < 400 + a || i.width > maxW) e.width = `Vul een breedte in tussen ${nl(400 + a)} en ${nl(maxW)} mm.`;
  if (bad(i.height) || i.height < 1800 + b || i.height > maxH) e.height = `Vul een hoogte in tussen ${nl(1800 + b)} en ${nl(maxH)} mm.`;
  if (e.width || e.height) return e;
  const q = divide(i), sides = q.lights === "beide" ? 2 : 1;
  if (q.lights !== "geen" && !(sides === 2 ? q.canBoth : q.canSide))
    e.width = `Voor ${sides === 2 ? "twee zijlichten" : "een zijlicht"} moet de opening minstens ${nl(RULES[i.exec].w[0] + sides * minL + a)} mm breed zijn.`;
  if (q.topLight && !q.canTop) e.height = `Voor een bovenlicht moet de opening minstens ${nl(RULES[i.exec].h[0] + minL + b)} mm hoog zijn.`;
  const range = (k: "leafW" | "leafH", [lo, hi]: [number, number]) => {
    if (bad(i[k]) || (i[k] !== 0 && (i[k] < lo || i[k] > hi))) e[k] = `Vul voor het deurblad een maat in tussen ${nl(lo)} en ${nl(hi)} mm.`;
  };
  if (q.lights !== "geen" && !e.width) range("leafW", q.rangeW);
  if (q.topLight && !e.height) range("leafH", q.rangeH);
  if (Object.keys(e).length) return e;
  if (!handlesFor(i).some((h) => h.id === i.handle)) e.handle = "Deze greep past niet op dit deurblad. Kies een andere greep.";
  else if (isSized(i) && !sizesFor(i).some((s) => s.id === i.gripSize)) e.gripSize = "Op een rond deurblad kan de greep niet tot boven lopen. Kies een andere maat.";
  else if (hasCentre(i)) {
    const [lo, hi] = gripRange(i);
    if (lo > hi) e.handle = "Deze greep is te lang voor dit deurblad. Kies een andere greep.";
    else num("gripCentre", Math.ceil(lo), Math.floor(hi));
  }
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

/** Where a line at u crosses a closed shape (u, v), as pairs of v. */
function cross(shape: Pt[], u: number): Span[] {
  const v: number[] = [];
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length];
    if (a[0] > u !== b[0] > u) v.push(a[1] + ((u - a[0]) / (b[0] - a[0])) * (b[1] - a[1]));
  });
  v.sort((a, b) => a - b);
  return Array.from({ length: Math.floor(v.length / 2) }, (_, i): Span => [v[2 * i], v[2 * i + 1]]);
}
/** Pieces of a front-view shape on a horizontal line at z, or on a vertical line at x. */
type Shape = { r: Rect; poly?: Pt[] };
export const acrossAt = (s: Shape, z: number): Span[] => (s.poly ? cross(s.poly.map(([x, h]): Pt => [h, x]), z) : s.r[1] < z && z < s.r[3] ? [[s.r[0], s.r[2]]] : []);
export const uprightAt = (s: Shape, x: number): Span[] => (s.poly ? cross(s.poly, x) : s.r[0] < x && x < s.r[2] ? [[s.r[1], s.r[3]]] : []);

/** Horizontal section at height z, as loops in (x, y). */
export function sectionH(p: Part, z: number): Pt[][] {
  if (!(p.r[1] < z && z < p.r[3])) return [];
  if (p.prof && p.dir === "v") return [p.prof];
  if (p.prof) return cross(p.prof.map(([y, h]): Pt => [h, y]), z).map(([a, b]) => rectPts([p.r[0], a, p.r[2], b]));
  const holes = p.cuts.flatMap((c) => acrossAt(c, z).map(([a, b]): Rect => [a, c.y0, b, c.y1]));
  return acrossAt(p, z).flatMap(([a, b]) => {
    const base: Rect = [a, p.y0, b, p.y1], loops = subtract(base, holes);
    if (p.tube && (p.dir === "v" || p.poly)) loops.push(rectPts(grow(base, -2)));
    return loops;
  });
}
/** Vertical section at x, as loops in (y, z). */
export function sectionV(p: Part, x: number): Pt[][] {
  if (!(p.r[0] < x && x < p.r[2])) return [];
  if (p.prof) return p.dir === "h" ? [p.prof] : cross(p.prof, x).map(([a, b]) => rectPts([a, p.r[1], b, p.r[3]]));
  const holes = p.cuts.flatMap((c) => uprightAt(c, x).map(([a, b]): Rect => [c.y0, a, c.y1, b]));
  return uprightAt(p, x).flatMap(([a, b]) => {
    const base: Rect = [p.y0, a, p.y1, b], loops = subtract(base, holes);
    if (p.tube && (p.dir === "h" || p.poly)) loops.push(rectPts(grow(base, -2)));
    return loops;
  });
}
/**
 * Give the corners of a section their moulded edge. `at` is the position of
 * the section: a height for a horizontal one, an x for a vertical one (`flip`).
 */
export function mouldLoops(d: Door, p: Part, loops: Pt[][], at: number, flip = false): Pt[][] {
  const id = techDesign(d.input.design).slim!.profile;
  if (!id || p.mat !== "hout" || p.hidden || !p.leaf || p.group === "Beslag in hout") return loops;
  const { front, back } = PROFILES[id];
  type Edge = { u: number; dir: number; dy: number; tol: number };
  const edges = d.mouldings.filter((m) => m.leaf === p.leaf).flatMap((m): Edge[] => {
    const s = { r: m.r, poly: m.arch ? holeOutline(m, 0, 192) : undefined }, tol = m.arch ? 0.3 : 0.05;
    return (flip ? uprightAt(s, at) : acrossAt(s, at)).flatMap(([a, b]) => [{ u: a, dir: -1, dy: m.dy, tol }, { u: b, dir: 1, dy: m.dy, tol }])
      .filter((e) => flip || !m.flat || Math.abs(e.u - m.flat.x) > 1 || at < m.flat.z[0] || at > m.flat.z[1]);
  });
  if (!edges.length) return loops;
  return loops.map((loop) => {
    // In (u, y): u along the section, y in depth.
    let q = flip ? loop.map(([y, z]): Pt => [z, y]) : loop;
    for (const { u, dir, dy, tol } of edges) for (const [line, face, k] of [[front, dy, 1], [back, LT + dy, -1]] as const) {
      const near = (a: number, b: number) => Math.abs(a - b) < tol, n = q.findIndex((c) => near(c[0], u) && near(c[1], face));
      if (n < 0) continue;
      const prev = q[(n + q.length - 1) % q.length], next = q[(n + 1) % q.length];
      // The piece must lie outside the opening; walk from the side of the opening to the face.
      const fromEdge = near(prev[0], u), other = fromEdge ? next : prev, room = Math.abs(other[0] - u);
      if ((other[0] - u) * dir <= 0) continue;
      const depth = (t: number) => { const i = line.findIndex((c) => c[0] >= t); if (i <= 0) return line[0][1]; const [t0, y0] = line[i - 1], [t1, y1] = line[i]; return y0 + ((y1 - y0) * (t - t0)) / (t1 - t0); };
      const last = line[line.length - 1][0], list = room >= last ? line : [...line.filter((c) => c[0] < room), [room, depth(room)] as Pt];
      const pts = list.map(([t, y]): Pt => [u + dir * t, face + k * y]);
      q = [...q.slice(0, n), ...(fromEdge ? pts : pts.reverse()), ...q.slice(n + 1)];
      // The moulding runs on in the piece behind it, e.g. from the bead into the stile.
      if (room < last) { const c = q.findIndex((v) => near(v[0], other[0]) && near(v[1], face)); if (c >= 0) q = q.filter((_, i) => i !== c); }
    }
    return flip ? q.map(([z, y]): Pt => [y, z]) : q;
  });
}
/** Net size: length (tenons included), width, thickness. */
export function partSize(p: Part): [number, number, number] {
  if (p.size) return [...p.size, p.y1 - p.y0];
  const w = p.r[2] - p.r[0], h = p.r[3] - p.r[1];
  return p.dir === "v" ? [h + 2 * p.pen, w, p.y1 - p.y0] : [w + 2 * p.pen, h, p.y1 - p.y0];
}
export function partVolume(p: Part): number {
  if (p.prof) return polyArea(p.prof) * (p.dir === "v" ? p.r[3] - p.r[1] : p.r[2] - p.r[0]);
  if (p.poly || p.cuts.some((c) => c.poly && inter(c.r, p.r))) {
    // Curved: add up sections every 2 mm or so (a tube has its hollow in rho already).
    const n = Math.max(20, Math.ceil((p.r[2] - p.r[0]) / 2)), step = (p.r[2] - p.r[0]) / n;
    return Array.from({ length: n }, (_, k) => sectionV({ ...p, tube: false }, p.r[0] + (k + 0.5) * step).reduce((t, l) => t + polyArea(l), 0)).reduce((t, a) => t + a, 0) * step;
  }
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
  const glass = d.glass.filter((g) => g.leaf === id).reduce((t, g) => t + (g.poly ? polyArea(g.poly) : area(g.r)) * 8, 0) * 2500;
  const rho = d.parts.find((p) => p.leaf === id && p.mat === "hout")?.rho ?? 0;
  return (wood + glass - mouldVolume(d, id) * rho) * 1e-9;
}
/** Wood the moulded edges take away, front and back. */
function mouldVolume(d: Door, leaf?: string): number {
  const id = techDesign(d.input.design).slim!.profile;
  if (!id) return 0;
  const { front, back } = PROFILES[id], cut = (p: Pt[]) => p.slice(1).reduce((t, q, k) => t + ((q[0] - p[k][0]) * (q[1] + p[k][1])) / 2, 0);
  return d.mouldings.filter((m) => !leaf || m.leaf === leaf).reduce((t, m) => {
    const line = holeOutline(m), length = line.reduce((l, p, k) => { const q = line[(k + 1) % line.length]; return l + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
    return t + length * (cut(front) + cut(back));
  }, 0);
}

// ---------- construction ----------

const MOULDING_NOTES: Record<string, string[]> = {
  dagkant: ["Schuine dagkant rondom elk glasvlak: 10 mm breed en 12 mm diep, voor in het hout en achter in de glaslat. Hoeken in verstek."],
  kussen: ["Kussenprofiel rondom het glas: bolling van 26 mm breed, voor 9 mm diep in het hout. Achter 12 mm breed en 4 mm diep, in de glaslat. Hoeken in verstek. Exacte vorm in de DXF.", "Uiteinden van de staven op de bolling aftekenen, zodat ze boven en onder strak aansluiten."],
};
const NOTE_GLASS = "Glas opsluiten met stelblokjes in de hoeken en rondom lijmen: het glas helpt het blad recht te houden.";
const NOTE_CALC = "Laat raamwerk, hoeklassen en beslag narekenen door een constructeur.";
const NOTE_RODS = "Staven met ronde pen Ø16 x 15 mm in boven- en onderregel.";
const GLASS_WORD: Record<string, string> = {
  "02": "drie glasvelden", "03": "glas in één vlak", "05": "ronde staven voor het glas", "11": "raster van twaalf vakken", "12": "negen vakken", "14": "smalle strook met ingelaten greepvlak en geribbeld paneel",
  "15": "glas in één vlak met een dunne regel en een greep tot onderaan", "16": "vier vakken met een smalle strook en een verdiept greepvlak", "19": "ronde boog met zes vakken",
};

/** Room dividers have no grip. */
const DIVIDER_WORD: Record<string, string> = { "14": "smalle strook met geribbeld paneel", "15": "glas in één vlak met een dunne regel", "16": "vier vakken met een smalle strook" };

/** Mees: panes as fractions of the glazed area (left, right, bottom, top), and the bars between them. */
const PANES: Array<[number, number, number, number, GlassId, boolean?]> = [
  [0, 0.62, 0.8, 1, "ribbel"], [0.62, 1, 0.88, 1, "helder"], [0.62, 1, 0.56, 0.88, "ribbel"], [0, 0.34, 0.4, 0.8, "ribbel"],
  [0.34, 0.62, 0.56, 0.8, "blokjes"], [0.34, 1, 0.4, 0.56, "ribbel", true], [0, 0.66, 0.14, 0.4, "ribbel", true],
  [0.66, 1, 0, 0.4, "ribbel"], [0, 0.66, 0, 0.14, "helder"],
];
/** The same in one column (side light) and one row (top light). */
const SIDE_PANES: typeof PANES = [[0, 1, 0, 0.14, "helder"], [0, 1, 0.14, 0.4, "ribbel", true], [0, 1, 0.4, 0.56, "ribbel"], [0, 1, 0.56, 0.8, "blokjes"], [0, 1, 0.8, 1, "ribbel"]];
const SIDE_BARS: Bar[] = [["h", 0.14, 0, 1], ["h", 0.4, 0, 1], ["h", 0.56, 0, 1], ["h", 0.8, 0, 1]];
const TOP_PANES: typeof PANES = [[0, 0.62, 0, 1, "ribbel"], [0.62, 1, 0, 1, "helder"]];
const TOP_BARS: Bar[] = [["v", 0.62, 0, 1]];
type Bar = ["v" | "h", number, number, number];
const BARS: Bar[] = [
  ["v", 0.62, 0.56, 1], ["h", 0.8, 0, 0.62], ["h", 0.88, 0.62, 1], ["h", 0.56, 0.34, 1],
  ["v", 0.34, 0.4, 0.8], ["h", 0.4, 0, 1], ["v", 0.66, 0, 0.4], ["h", 0.14, 0, 0.66],
];

/** Bars on both sides of the glass, level with the lower edge of the moulding. */
const BAR_Y: Span[] = [[12, 23], [33, 42]];

type LightKind = "zij" | "boven";
type LeafOptions = {
  group?: string; steel?: "koker" | "taats" | "schuif"; fixed?: boolean; flip?: boolean;
  /** Side light or top light, in the style of the design. */
  kind?: LightKind;
  /** Bottom and top rail, when they differ from the usual ones. */
  rb?: number; rt?: number;
  /** Bottom and top of the leaf next to a side light. */
  beside?: Span;
  /** Ceiling plate of the pivot sits in the bottom rail: 65 mm high, with the steel above it. */
  plate?: boolean;
  /** Shift in depth. */
  dy?: number;
};
const pivotRail = (i: TechInput) => i.exec === "taatsdeur";

/** Points on an arc, angles in degrees (0 = right, 90 = up). */
const arc = (cx: number, cz: number, r: number, from: number, to: number, n = 24): Pt[] =>
  Array.from({ length: n + 1 }, (_, k): Pt => { const a = ((from + ((to - from) * k) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });
const boundsOf = (p: Pt[]): Rect => { const x = p.map((q) => q[0]), z = p.map((q) => q[1]); return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]; };
/** A rectangle a..c, from u up to a half circle of radius r around (cx, cz). */
const archShape = (cx: number, cz: number, r: number, u: number): Pt[] => [[cx - r, u], [cx + r, u], ...arc(cx, cz, r, 0, 180, 96)];
const ringShape = (cx: number, cz: number, r0: number, r1: number, from = 0, to = 180): Pt[] => [...arc(cx, cz, r1, from, to, 48), ...arc(cx, cz, r0, to, from, 48)];

class Builder {
  parts: Part[] = [];
  glass: Pane[] = [];
  leaves: Leaf[] = [];
  mouldings: Moulding[] = [];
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
  /** Curved parts between two radii in n equal segments, each cut from a straight piece. */
  ring(group: string, name: string, cx: number, cz: number, r0: number, r1: number, n: number, y0: number, y1: number, o: Partial<Part> = {}) {
    const half = Math.PI / n / 2, size: [number, number] = n === 1 ? [Math.PI * ((r0 + r1) / 2), r1 - r0] : [2 * r1 * Math.sin(half), r1 - r0 * Math.cos(half)];
    for (let k = 0; k < n; k++) {
      const poly = ringShape(cx, cz, r0, r1, (180 * k) / n, (180 * (k + 1)) / n);
      this.add(group, name, boundsOf(poly), y0, y1, "h", { poly, size, ...o });
    }
  }
  /** Bars of Merle: one upright in the middle, two across, on both sides of the glass. */
  crossBars(leaf: string, [a, u, c, v]: Rect, [z0, z1]: Span, uprights: number[], across = true) {
    const b = 11, both = (name: string, r: Rect, dir: "v" | "h") => { for (const [y0, y1] of BAR_Y) this.add("Roeden", name, r, y0, y1, dir, { leaf }); };
    for (const x of uprights) both("Roede staand", [x - b, u, x + b, v], "v");
    const cut = [a, ...uprights.flatMap((x) => [x - b, x + b]), c];
    if (across) for (const q of MERLE_BARS) for (let k = 0; k < cut.length; k += 2) { const z = Math.round(z0 + (z1 - z0) * q); both("Roede liggend", [cut[k], z - b, cut[k + 1], z + b], "h"); }
  }
  /** Glass and beads with a half round top; the opening of the glass runs from u up to the arch around (cx, cz). */
  roundGlass(leaf: string, cx: number, cz: number, r: number, u: number) {
    const poly = archShape(cx, cz, r + 9, u - 9), q = r + SP, o = { leaf, mitre: true };
    this.glass.push({ r: boundsOf(poly), poly, glass: this.i.glass, across: false, leaf, y: 24 });
    this.add("Glaslatten", "Glaslat achterzijde", [cx - q, u - SP, cx + q, u], 33, LT, "h", o);
    this.add("Glaslatten", "Glaslat achterzijde", [cx - q, u - SP, cx - r, cz], 33, LT, "v", o);
    this.add("Glaslatten", "Glaslat achterzijde", [cx + r, u - SP, cx + q, cz], 33, LT, "v", o);
    this.ring("Glaslatten", "Glaslat achterzijde, gebogen", cx, cz, r, q, 4, 33, LT, { leaf });
  }
  /** Straight leaf with the arch in two solid corner pieces, with a tongue in the rebate of the leaf. */
  corners(leaf: string, group: string, [a, u, c, v]: Rect, leafZ: Span) {
    const r = (c - a) / 2, cx = (a + c) / 2, cz = v - r, cutG: Cut = { r: [a - SP, u - SP, c + SP, v + SP], poly: archShape(cx, cz, r + SP, u - SP), y0: 22, y1: LT + 1 };
    // Largest rectangle the piece is cut from, with the grain along the diagonal.
    const size: [number, number] = [Math.hypot(r + SP, r + SP), (r + SP) * Math.SQRT2 - r];
    for (const k of [-1, 1]) {
      const X = (d: number) => cx + k * d, bend = arc(cx, cz, r, k < 0 ? 180 : 0, 90, 48);
      const poly: Pt[] = [[X(r + SP), cz], ...bend, [cx, v + SP], [X(r + SP), v + SP]];
      const tongue = (q: Rect): Cut => ({ r: [Math.min(q[0], q[2]), q[1], Math.max(q[0], q[2]), q[3]], y0: -1, y1: 22 });
      this.add(group, "Hoekstuk met boog", boundsOf(poly), 0, LT, "h", { leaf, poly, size, cuts: [cutG, tongue([X(r), cz - 1, X(r + SP + 1), v + SP + 1]), tongue([X(-1), v, X(r + SP + 1), v + SP + 1])] });
    }
    this.roundGlass(leaf, cx, cz, r, u);
    this.crossBars(leaf, [a, u, c, v], leafZ, [cx]);
  }
  /** Leaf with a round top around a rolled steel tube, in the same build-up as leaf(). */
  archLeaf(id: string, x0: number, x1: number, z0: number, z1: number) {
    const R0 = (x1 - x0) / 2, cx = (x0 + x1) / 2, cz = z1 - R0, a = x0 + S, c = x1 - S, u = z0 + S, r = R0 - S, group = "Deurblad", o = { leaf: id };
    this.leaves.push({ id, r: [x0, z0, x1, z1], fixed: false });
    const rebate: Cut = { r: [a - SP, u - SP, c + SP, z1 - S + SP], poly: archShape(cx, cz, r + SP, u - SP), y0: 22, y1: LT + 1 };
    const groove = (q: Rect, poly?: Pt[]): Cut => ({ r: q, poly, y0: SY[0], y1: SY[1] });
    const wood = (name: string, q: Rect, dir: "v" | "h", ...g: Cut[]) => this.add(group, name, q, 0, LT, dir, { ...o, cuts: [rebate, ...g] });
    const low = groove([x0 - 1, z0 - 1, x1 + 1, z0 + ST1]);
    wood("Stijl met sponning en groef", [x0, z0, a, cz], "v", groove([x0 - 1, z0 - 1, x0 + ST1, cz + 1]), low);
    wood("Stijl met sponning en groef", [c, z0, x1, cz], "v", groove([x1 - ST1, z0 - 1, x1 + 1, cz + 1]), low);
    wood("Regel met sponning en groef", [a, z0, c, u], "h", low);
    const bend = ringShape(cx, cz, R0 - ST1, R0 + 1);
    this.ring(group, "Boogsegment met sponning en groef", cx, cz, r, R0, 4, 0, LT, { ...o, cuts: [rebate, groove(boundsOf(bend), bend)] });
    const st = { ...o, mat: "staal" as const, tube: true, rho: TUBE, hidden: true };
    this.add("Staal", "Koker 30 x 15 x 2 staand", [x0 + ST0, z0 + ST0, x0 + ST1, cz], SY[0], SY[1], "v", st);
    this.add("Staal", "Koker 30 x 15 x 2 staand", [x1 - ST1, z0 + ST0, x1 - ST0, cz], SY[0], SY[1], "v", st);
    this.add("Staal", "Koker 30 x 15 x 2 liggend", [x0 + ST1, z0 + ST0, x1 - ST1, z0 + ST1], SY[0], SY[1], "h", st);
    this.ring("Staal", "Koker 30 x 15 x 2, gewalste boog", cx, cz, R0 - ST1, R0 - ST0, 1, SY[0], SY[1], st);
    const strip = (q: Rect, dir: "v" | "h") => this.add(group, "Afdekstrip op staal", q, SY[0], SY[1], dir, { ...o, hidden: true });
    strip([x0, z0, x0 + ST0, cz], "v"); strip([x1 - ST0, z0, x1, cz], "v"); strip([x0 + ST0, z0, x1 - ST0, z0 + ST0], "h");
    this.ring(group, "Afdekstrip op staal, gebogen", cx, cz, R0 - ST0, R0, 2, SY[0], SY[1], { ...o, hidden: true });
    this.roundGlass(id, cx, cz, r, u);
    this.crossBars(id, [a, u, c, z1 - S], [z0, z1], [cx]);
    this.mould(id, group, 0);
  }
  /** Moulded edges of a leaf: around every opening its frame leaves free. */
  mould(leaf: string, group: string, first: number, dy = 0) {
    if (!techDesign(this.i.design).slim!.profile) return;
    const frame = this.parts.slice(first).filter((p) => p.leaf === leaf && p.mat === "hout" && !p.hidden && p.y0 === 0 && (p.group === group || (p.group === "Roeden" && this.nr === "15") || p.name.startsWith("Greeplat")));
    const arch = this.glass.find((g) => g.leaf === leaf && g.poly), [x0, z0, x1, z1] = this.leaves.find((l) => l.id === leaf)!.r;
    const holes: Hole[] = arch ? [{ r: grow(arch.r, -9), arch: true }]
      // The core of the Geul closes the strip between the closing stile and the glass.
      : holesBetween([...frame.map((p) => p.r), ...this.parts.slice(first).filter((p) => p.name.startsWith("Kern van")).map((p) => p.r)]).filter(({ r }) => r[0] > x0 && r[1] > z0 && r[2] < x1 && r[3] < z1);
    this.mouldings.push(...holes.map((h) => ({ ...h, leaf, dy })));
  }
  /** Four mitred glazing beads between an outside and an inside rectangle; without the second they are 12 mm wide. */
  beads(r: Rect, y0: number, leaf: string, q: Rect = grow(r, -SP)) {
    const o = { leaf, mitre: true };
    this.add("Glaslatten", "Glaslat achterzijde", [r[0], r[1], r[2], q[1]], y0, LT, "h", o);
    this.add("Glaslatten", "Glaslat achterzijde", [r[0], q[3], r[2], r[3]], y0, LT, "h", o);
    this.add("Glaslatten", "Glaslat achterzijde", [r[0], r[1], q[0], r[3]], y0, LT, "v", o);
    this.add("Glaslatten", "Glaslat achterzijde", [q[2], r[1], r[2], r[3]], y0, LT, "v", o);
  }

  /** One leaf or fixed panel: solid wood around a hidden steel frame, with its glass. */
  leaf(id: string, x0: number, x1: number, z0: number, z1: number, o: LeafOptions = {}) {
    const { nr } = this, group = o.group ?? "Deurblad", steel = o.steel ?? "koker", pivot = steel === "taats", slide = steel === "schuif";
    const rb = o.rb ?? (pivot ? TR : S), rt = o.rt ?? (pivot ? TR : S), kind = o.kind, first = this.parts.length, firstGlass = this.glass.length;
    // Bars in a side light line up with those in the leaf beside it.
    const [w0, w1] = o.beside ?? [z0, z1];
    const [ly, gy, yb] = nr === "05" ? [35, 37.5, 46] : [22, 24, 33];
    const a = x0 + S, c = x1 - S;
    this.leaves.push({ id, r: [x0, z0, x1, z1], fixed: !!o.fixed });

    const main = this.i.glass, own = !kind && !o.fixed ? this.i.handle : "eigen";
    let fields: Array<[number, number, GlassId]> = [[z0 + rb, z1 - rt, main]];
    if (nr === "02" && kind !== "boven") {
      const [lo, hi] = this.i.exec === "roomdivider" ? [300, 360] : [290, 290];
      fields = [[z0 + rb, w0 + lo, "helder"], [w0 + lo + 36, w1 - hi - 36, main], [w1 - hi, z1 - rt, "helder"]];
    }
    if (own === "schaduwregel") {
      const r0 = this.i.gripCentre - RAIL.height / 2, r1 = r0 + RAIL.height, k = fields.findIndex(([u, v]) => u < r0 && v > r1), [u, v, g] = fields[k];
      fields.splice(k, 1, [u, r0, g], [r1, v, g]);
    }
    const isRail = (z: number) => own === "schaduwregel" && z === this.i.gripCentre - RAIL.height / 2;
    const rebates: Cut[] = fields.map(([u, v]) => ({ r: [a - SP, u - SP, c + SP, v + SP], y0: ly, y1: LT + 1 }));
    const grooves: Cut[] = [
      { r: [x0 - 1, z0 - 1, x0 + ST1, z1 + 1], y0: SY[0], y1: SY[1] },
      { r: [x1 - ST1, z0 - 1, x1 + 1, z1 + 1], y0: SY[0], y1: SY[1] },
      ...(pivot
        ? [{ r: [x0 + ST0, z0 - 1, x1 - ST0, z0 + UH] as Rect, y0: UY[0], y1: UY[1] }, { r: [x0 + ST0, z1 - UH, x1 - ST0, z1 + 1] as Rect, y0: UY[0], y1: UY[1] }]
        : [{ r: [x0 - 1, z0 - 1, x1 + 1, z0 + (slide ? 26 : o.plate ? 41 : ST1)] as Rect, y0: SY[0], y1: SY[1] }, { r: [x0 - 1, z1 - ST1, x1 + 1, z1 + 1] as Rect, y0: SY[0], y1: SY[1] }]),
    ];
    const wood = (name: string, r: Rect, dir: "v" | "h") =>
      this.add(group, name, r, 0, LT, dir, { leaf: id, cuts: [...rebates, ...grooves].filter((q) => inter(q.r, r)) });
    wood("Stijl met sponning en groef", [x0, z0, a, z1], "v");
    wood("Stijl met sponning en groef", [c, z0, x1, z1], "v");
    wood("Regel met sponning en groef", [a, z0, c, z0 + rb], "h");
    wood("Regel met sponning en groef", [a, z1 - rt, c, z1], "h");
    for (let k = 0; k + 1 < fields.length; k++) if (isRail(fields[k][1])) this.shadowRail(id, group, a, c, fields[k][1]);
    else wood("Tussenregel met sponningen", [a, fields[k][1], c, fields[k + 1][0]], "h");

    // Hidden steel
    const st = (name: string, r: Rect, y: Span, dir: "v" | "h", x: Partial<Part>) => this.add("Staal", name, r, y[0], y[1], dir, { leaf: id, mat: "staal", ...x });
    const tube = { tube: true, rho: TUBE };
    const [lift, base] = o.plate ? [26, 41] : [ST0, ST1];
    const [so, sb] = pivot ? [UH, UH] : slide ? [26, ST0] : [ST0, ST0];
    st("Koker 30 x 15 x 2 staand", [x0 + ST0, z0 + so, x0 + ST1, z1 - sb], SY, "v", tube);
    st("Koker 30 x 15 x 2 staand", [x1 - ST1, z0 + so, x1 - ST0, z1 - sb], SY, "v", tube);
    if (pivot)
      for (const [za, zb, u, v] of [[z0, z0 + UH, z0 - 1, z0 + UH - 3], [z1 - UH, z1, z1 - UH + 3, z1 + 1]])
        st("U-profiel 40 x 48 x 3 (zetwerk)", [x0 + ST0, za, x1 - ST0, zb], UY, "h", { cuts: [{ r: [x0, u, x1, v], y0: UY[0] + 3, y1: UY[1] - 3 }] });
    if (slide) st("U-profiel 30 x 20 x 3 (zetwerk)", [x0 + ST0, z0 + 6, x1 - ST0, z0 + 26], SY, "h", { cuts: [{ r: [x0, z0, x1, z0 + 23], y0: 15, y1: 39 }] });
    if (!pivot) {
      st("Koker 30 x 15 x 2 liggend", [x0 + ST1, z1 - ST1, x1 - ST1, z1 - ST0], SY, "h", tube);
      if (!slide) st("Koker 30 x 15 x 2 liggend", [x0 + ST1, z0 + lift, x1 - ST1, z0 + base], SY, "h", tube);
    }
    const strip = (r: Rect, dir: "v" | "h", y: Span = SY) => this.add(group, "Afdekstrip op staal", r, y[0], y[1], dir, { leaf: id, hidden: true });
    strip([x0, z0, x0 + ST0, z1], "v");
    strip([x1 - ST0, z0, x1, z1], "v");
    if (!pivot) {
      strip([x0 + ST0, z1 - ST0, x1 - ST0, z1], "h");
      if (slide) { strip([x0 + ST0, z0, x1 - ST0, z0 + 6], "h", [12, 21]); strip([x0 + ST0, z0, x1 - ST0, z0 + 6], "h", [33, 42]); }
      else if (!o.plate) strip([x0 + ST0, z0, x1 - ST0, z0 + ST0], "h");
    }

    const f: Rect = [a, z0 + rb, c, z1 - rt];
    const inner = pivotRail(this.i) ? TR : S, beside: Span | undefined = kind === "zij" ? [w0 + inner, w1 - inner] : undefined;
    if (nr === "12") this.panes(id, group, f, !!o.flip, kind === "zij" ? [SIDE_PANES, SIDE_BARS] : kind === "boven" ? [TOP_PANES, TOP_BARS] : [PANES, BARS], beside);
    else if (own === "geul") this.channel(id, x0, f);
    else if (nr === "14" && !kind) this.strip(id, group, x0, x1, z0, z1, f, steel);
    else if (nr === "16" && !kind) this.quarters(id, group, x0, x1, z0, z1, f, steel);
    else if (nr === "19" && !kind) this.corners(id, group, f, [z0, z1]);
    else this.fill(id, f, fields, gy, yb, kind, beside);
    if (nr === "19" && kind === "zij") this.crossBars(id, f, [w0, w1], []);
    if (nr === "19" && kind === "boven") {
      const n = Math.max(2, 2 * Math.round((x1 - x0) / 930)), w = (c - a) / n;
      this.crossBars(id, f, [w0, w1], Array.from({ length: n - 1 }, (_, k) => a + w * (k + 1)), false);
    }
    if (nr === "15" && !kind && own !== "schaduwregel") this.thinRail(id, own === "geul" ? [x0 + GEUL.glass, f[1], f[2], f[3]] : f, z0, z1 - z0);
    this.mould(id, group, first, o.dy);
    if (o.dy) for (const p of this.parts.slice(first)) {
      p.y0 += o.dy; p.y1 += o.dy;
      p.cuts = p.cuts.map((q) => ({ ...q, y0: q.y0 + o.dy!, y1: q.y1 + o.dy! }));
      if (p.prof) p.prof = p.prof.map(([x, y]): Pt => [x, y + o.dy!]);
    }
    if (o.dy) for (const g of this.glass.slice(firstGlass)) g.y += o.dy;
  }
  /** Glass over the full width, with the rods or bars of the design. */
  fill(id: string, [a, z0, c, z1]: Rect, fields: Array<[number, number, GlassId]>, gy: number, yb: number, kind?: LightKind, beside?: Span) {
    const { nr } = this;
    for (const [u, v, glass] of fields) {
      // Next to the Schaduwregel the rebate is 10 mm instead of 12.
      const mid = this.i.gripCentre, rail = !kind && this.i.handle === "schaduwregel" ? RAIL : null, low = rail && u === mid + rail.height / 2, top = rail && v === mid - rail.height / 2;
      this.glass.push({ r: [a - 9, u - (low ? RAIL.glass : 9), c + 9, v + (top ? RAIL.glass : 9)], glass, across: false, leaf: id, y: gy });
      this.beads([a - SP, u - (low ? RAIL.rebate : SP), c + SP, v + (top ? RAIL.rebate : SP)], yb, id);
    }
    if (nr === "05") {
      const n = this.rods(c - a), r = 14;
      for (let k = 1; k < n; k++) {
        const x = a + ((c - a) / n) * k;
        this.profile("Staven", "Ronde staaf Ø28", Array.from({ length: 48 }, (_, q): Pt => [x + r * Math.cos((q * Math.PI) / 24), 17 + r * Math.sin((q * Math.PI) / 24)]), z0, z1, { leaf: id, pen: 15 });
      }
    }
    if (nr === "11") this.grid(id, [a, z0, c, z1], kind ? Math.max(1, Math.round((c - a) / 290)) : 3, kind === "boven" ? Math.max(1, Math.round((z1 - z0) / 600)) : 4, beside);
  }
  /** Jim: one thin rail on both sides of the glass. */
  thinRail(leaf: string, [a, , c]: Rect, bottom: number, height: number) {
    const z = bottom + Math.min(870, Math.round(height * 0.4));
    for (const [y0, y1] of [[0, 23], [33, LT]]) this.add("Roeden", "Roede liggend", [a, z, c, z + 22], y0, y1, "h", { leaf });
  }
  rods(w: number) { return Math.max(2, Math.round(w / 105)); }

  /** Lucas: three by four panes, bars of 22 mm on both sides of one sheet of glass. */
  grid(leaf: string, f: Rect, cols: number, rows: number, [u, v]: Span = [f[1], f[3]]) {
    const at = (a: number, b: number, n: number) => Array.from({ length: n - 1 }, (_, k) => a + ((b - a) * (k + 1)) / n), xs = at(f[0], f[2], cols), zs = at(u, v, rows), b = 11;
    const both = (name: string, r: Rect, dir: "v" | "h") => { for (const [u, v] of BAR_Y) this.add("Roeden", name, r, u, v, dir, { leaf }); };
    for (const x of xs) both("Roede staand", [x - b, f[1], x + b, f[3]], "v");
    const cut = [f[0], ...xs.flatMap((x) => [x - b, x + b]), f[2]];
    for (const z of zs) for (let k = 0; k < cut.length; k += 2) both("Roede liggend", [cut[k], z - b, cut[k + 1], z + b], "h");
  }
  /** Mees: nine panes, each with its own sheet of glass. */
  panes(leaf: string, group: string, f: Rect, flip: boolean, [list, bars]: [typeof PANES, Bar[]], beside: Span = [f[1], f[3]]) {
    const m = 16, X = (q: number) => Math.round(f[0] + (f[2] - f[0]) * q), Z = (q: number) => (q === 0 ? f[1] : q === 1 ? f[3] : Math.round(beside[0] + (beside[1] - beside[0]) * q));
    const lo = (g: (q: number) => number, q: number) => g(q) + (q === 0 ? 0 : m), hi = (g: (q: number) => number, q: number) => g(q) - (q === 1 ? 0 : m);
    const rebates: Cut[] = [];
    for (const [l0, r0, o, b, own, across] of list) {
      const [l, r] = flip ? [1 - r0, 1 - l0] : [l0, r0];
      const c: Rect = [lo(X, l), lo(Z, o), hi(X, r), hi(Z, b)];
      const out = (i: number, e: number): Rect => [c[0] - (l === 0 ? e : i), c[1] - (o === 0 ? e : i), c[2] + (r === 1 ? e : i), c[3] + (b === 1 ? e : i)];
      const mix = this.i.glass === "mix", glass = mix ? own : this.i.glass;
      this.glass.push({ r: out(7, 9), glass, across: glass === "ribbel" && !!across, leaf, y: 24 });
      this.beads(out(10, SP), 33, leaf, c);
      rebates.push({ r: out(10, SP), y0: 22, y1: LT + 1 });
    }
    for (const [dir, p0, a0, b0] of bars) {
      const p = flip && dir === "v" ? 1 - p0 : p0, [a, b] = flip && dir === "h" ? [1 - b0, 1 - a0] : [a0, b0];
      const r: Rect = dir === "v" ? [X(p) - m, lo(Z, a), X(p) + m, hi(Z, b)] : [lo(X, a), Z(p) - m, hi(X, b), Z(p) + m];
      this.add(group, dir === "v" ? "Tussenstijl met sponningen" : "Tussenregel met sponningen", r, 0, LT, dir, { leaf, pen: 15, cuts: rebates.filter((q) => inter(q.r, r)) });
    }
  }

  /** Mik: a strip of 110 mm on the closing side with a ribbed panel, a recessed grip and glass above it. */
  /** Middle stile in two halves around a steel tube; the rails of the leaf are notched for it. */
  middleStile(leaf: string, group: string, [C, u, m, v]: Rect, z0: number, z1: number, steel: "koker" | "taats" | "schuif", rebates: Cut[]): Rect {
    const k = C + S / 2 - 7.5, core: Cut = { r: [k, u - 20, k + 15, v + 20], y0: SY[0], y1: SY[1] };
    const tube: Rect = [k, z0 + (steel === "taats" ? UH : steel === "schuif" ? 26 : ST1), k + 15, z1 - (steel === "taats" ? UH : ST1)];
    this.add(group, "Tussenstijl 42 mm, voorzijde", [C, u, m, v], 0, 27, "v", { leaf, cuts: [core, ...rebates] });
    this.add(group, "Tussenstijl 42 mm, achterzijde", [C, u, m, v], 27, LT, "v", { leaf, cuts: [core, ...rebates] });
    for (const p of this.parts) if (p.leaf === leaf && p.group === group && p.dir === "h" && p.name.startsWith("Regel")) p.cuts.push({ r: tube, y0: SY[0], y1: SY[1] });
    this.add("Staal", "Koker 30 x 15 x 2 staand", tube, SY[0], SY[1], "v", { leaf, mat: "staal", tube: true, rho: TUBE });
    return tube;
  }
  /** Room divider panels have the closing side on the right, as in the configurator. */
  turn(leaf: string, mid: number, first: number, firstGlass: number, tube: Rect) {
    const X = (r: Rect): Rect => [mid - r[2], r[1], mid - r[0], r[3]];
    for (const p of this.parts.slice(first)) { p.r = X(p.r); p.cuts = p.cuts.map((q) => ({ ...q, r: X(q.r) })); }
    for (const p of this.parts.slice(0, first)) if (p.leaf === leaf) p.cuts = p.cuts.map((q) => (q.r === tube ? { ...q, r: X(q.r) } : q));
    for (const q of this.glass.slice(firstGlass)) q.r = X(q.r);
  }
  strip(leaf: string, group: string, x0: number, x1: number, z0: number, z1: number, [A, u, c, v]: Rect, steel: "koker" | "taats" | "schuif") {
    const C = A + 110, m = C + S, w = 10, first = this.parts.length, firstGlass = this.glass.length, divider = this.i.exec === "roomdivider";
    const g0 = divider ? 1125 : this.niche - 145, g1 = divider ? 1145 : this.niche + 145, glass = this.i.glass, o = { leaf };
    const rebates: Cut[] = [{ r: [C - 1, u - 1, C + w, v + 1], y0: 22, y1: LT + 1 }, { r: [m - w, u - 1, m + 1, v + 1], y0: 22, y1: LT + 1 }];
    const tube = this.middleStile(leaf, group, [C, u, m, v], z0, z1, steel, rebates);
    const bead = (r: Rect, dir: "v" | "h") => this.add("Glaslatten", "Glaslat achterzijde", r, 33, LT, dir, o);
    bead([A - SP, u - SP, A, v + SP], "v"); bead([C, u, C + w, v], "v"); bead([A, u - SP, C, u], "h"); bead([A, v, C, v + SP], "h");
    bead([m - w, u, m, v], "v"); bead([c, u - SP, c + SP, v + SP], "v"); bead([m, u - SP, c, u], "h"); bead([m, v, c, v + SP], "h");
    // Tongue of the panels in the rebate: 11 mm thick between y = 22 and 33.
    const tongue = (p: number, q: number, low: boolean, front: number): Cut[] =>
      ([[A - 9, p - 10, A, q + 1], [C, p - 10, C + 8, q + 1], ...(low ? [[A - 9, p - 10, C + 8, u]] : [])] as Rect[]).flatMap((r) => [{ r, y0: front, y1: 22 }, { r, y0: 33, y1: 60 }]);
    const ribs = Array.from({ length: 9 }, (_, i) => A + 11 * (i + 1)).flatMap((x): Cut[] => [[-1, 12], [42, 60]].map(([y0, y1]) => ({ r: [x - 2, u - 10, x + 2, g0 + 1], y0, y1 })));
    this.add("Strook", "Geribbeld paneel", [A - 9, u - 9, C + 8, g0], 6, 48, "v", { ...o, cuts: [...tongue(u, g0, true, -1), ...ribs] });
    const rail = (z: number) => this.add("Strook", divider ? "Regel boven geribbeld paneel" : "Regel bij greepvlak", [A, z, C, z + 20], 0, LT, "h", { ...o, pen: 5 });
    rail(g0);
    if (!divider) {
      rail(g1 - 20);
      this.add("Strook", "Greepvlak, 16 mm verdiept", [A - 9, g0 + 20, C + 8, g1 - 20], 16, 38, "v", { ...o, cuts: tongue(g0 + 20, g1 - 20, false, 15) });
    }
    this.glass.push({ r: [A - 9, g1, C + 7, v + 9], glass, across: false, leaf, y: 24 }, { r: [m - 7, u - 9, c + 9, v + 9], glass, across: false, leaf, y: 24 });
    if (divider) this.turn(leaf, x0 + x1, first, firstGlass, tube);
  }

  /** Jesse: a strip of glass on the hinge side, two rails and a recessed grip between them on the closing side. */
  quarters(leaf: string, group: string, x0: number, x1: number, z0: number, z1: number, [A, u, c, v]: Rect, steel: "koker" | "taats" | "schuif") {
    const first = this.parts.length, firstGlass = this.glass.length, divider = this.i.exec === "roomdivider", glass = this.i.glass, o = { leaf };
    const m1 = c - 160, m0 = m1 - S, mid = divider ? z0 + 858 : this.niche, a1 = mid - 137, b1 = mid - 105, a2 = mid + 105, b2 = mid + 137;
    const g1 = A + (divider ? 0 : 62), g2 = g1 + (divider ? 0 : 20), cells: Cut[] = [];
    // The last four say which sides are against the frame of the leaf: left, bottom, right, top.
    for (const [l, b, r, t, L, B, R, T] of [
      [m1, u, c, v, 0, 1, 1, 1], [A, b2, m0, v, 1, 0, 0, 1], [A, u, m0, a1, 1, 1, 0, 0], [g2, b1, m0, a2, divider ? 1 : 0, 0, 0, 0],
    ]) {
      const out = (i: number, e: number): Rect => [l - (L ? e : i), b - (B ? e : i), r + (R ? e : i), t + (T ? e : i)];
      this.glass.push({ r: out(7, 9), glass, across: false, leaf, y: 24 });
      this.beads(out(10, SP), 33, leaf, [l, b, r, t]);
      cells.push({ r: out(10, SP), y0: 22, y1: LT + 1 });
    }
    const rebates = (r: Rect) => cells.filter((q) => inter(q.r, r)), stile: Rect = [m0, u, m1, v];
    const tube = this.middleStile(leaf, group, stile, z0, z1, steel, rebates(stile));
    const niche: Rect = [A - 9, b1 - 8, g1 + 8, a2 + 8], groove: Cut[] = divider ? [] : [{ r: niche, y0: 16, y1: 38 }];
    for (const [a, b] of [[a1, b1], [a2, b2]] as const) {
      const r: Rect = [A, a, m0, b];
      this.add(group, "Tussenregel met sponningen", r, 0, LT, "h", { ...o, pen: 15, cuts: [...rebates(r), ...groove] });
    }
    if (divider) { this.turn(leaf, x0 + x1, first, firstGlass, tube); return; }
    const post: Rect = [g1, b1, g2, a2];
    this.add("Greepvlak", "Staander naast greepvlak", post, 0, LT, "v", { ...o, pen: 8, cuts: [...rebates(post), ...groove] });
    this.add("Glaslatten", "Lat achter greepvlak", [A - SP, b1, A, a2], 38, LT, "v", o);
    this.add("Greepvlak", "Greepvlak, 16 mm verdiept", niche, 16, 38, "v", { ...o, cuts: [{ r: [A - 10, b1 - 9, A, a2 + 9], y0: 15, y1: 22 }] });
  }

  /** Centre of the recessed grip of Mik and Jesse. It stays where it is drawn when the door also gets a standard grip. */
  get niche() { const { i } = this; return i.handle === "eigen" ? i.gripCentre : drawnGrip(this.nr, techDesign(i.design).slim!.grip[0], i.exec); }

  /** Schaduwregel: a rail with a recessed, undercut groove on both sides. */
  shadowRail(leaf: string, group: string, a: number, c: number, z: number) {
    this.add(group, "Schaduwregel met greepgroeven", [a, z, c, z + RAIL.height], 0, LT, "h", { leaf, prof: railShape(z), pen: RAIL.tenon });
    if (this.i.exec !== "schuifdeur") return;
    // Something to push against when the door slides open.
    for (const [y0, y1] of [[0, 23], [31, LT]]) this.add("Beslag in hout", "Duwblokje in de greepgroef", [a + RAIL.stop[0], z + RAIL.groove[0], a + RAIL.stop[1], z + RAIL.groove[1]], y0, y1, "v", { leaf });
  }
  /** Geul: a wooden strip with a recessed channel on both sides, between the closing stile and the glass. */
  channel(leaf: string, x0: number, [a, u, c, v]: Rect) {
    const X = (p: Pt[]) => p.map(([x, y]): Pt => [x0 + x, y]), g = x0 + GEUL.glass;
    this.profile("Strook", "Kern van de greepstrook", X(GEUL.core), u - 10, v + 10, { leaf });
    this.profile("Strook", "Greeplat met schuine kant, voorzijde", X(GEUL.front), u, v, { leaf });
    this.profile("Strook", "Greeplat met schuine kant, achterzijde", X(GEUL.back), u, v, { leaf });
    this.glass.push({ r: [x0 + GEUL.pane, u - 9, c + 9, v + 9], glass: this.i.glass, across: false, leaf, y: 24 });
    const bead = (r: Rect, y0: number, dir: "v" | "h") => this.add("Glaslatten", "Glaslat achterzijde", r, y0, LT, dir, { leaf });
    bead([a - SP, u - SP, a, v + SP], 34, "v");
    for (const q of [u - SP, v]) { bead([a, q, g, q + SP], 34, "h"); bead([g, q, c + SP, q + SP], 33, "h"); }
    bead([c, u, c + SP, v], 33, "v");
  }

  /** One of the standard grips on the leaf with its closing edge at x0. On a pivot door both sides are the same; hinged and sliding doors get a flat cup behind. */
  standard(leaf: string, x0: number) {
    const { handle: id, exec } = this.i, both = exec === "taatsdeur";
    if (id === "eigen" || id === "geul" || id === "schaduwregel") return;
    const [, z0, , z1] = this.leaves.find((l) => l.id === leaf)!.r, [from, to] = gripSpan(this.i);
    const X = (p: Pt[]) => p.map(([x, y]): Pt => [x0 + x, y]), sides = both ? [(p: Pt[]) => X(p), (p: Pt[]) => X(behind(p))] : [(p: Pt[]) => X(p)];
    for (const [n, side] of sides.entries()) {
      // Front and back pins sit 30 mm apart in height, so they do not meet in the steel tube.
      const at = barPins(to - from).map((q) => from + q + 30 * n);
      if (id === "vleugel") {
        this.profile("Beslag", "Hoekprofiel 20 x 15 x 3, aluminium", side(VLEUGEL_ANGLE), from + 10, to - 10, { leaf, mat: "beslag", rho: 2700, hidden: true });
        this.profile("Beslag in hout", "Greep Vleugel", side(VLEUGEL), from, to, { leaf });
      }
      if (id === "vouw") this.profile("Beslag in hout", "Greep Vouw", side(VOUW), from, to, { leaf });
      if (id === "rondstaaf") {
        const ys = (a: number, b: number): Span => { const q = side([[0, a], [0, b]]).map((p) => p[1]); return [Math.min(...q), Math.max(...q)]; };
        const disc = (name: string, group: string, r: number, [y0, y1]: Span, z: number, x: Partial<Part>) => {
          const poly = Array.from({ length: 24 }, (_, k): Pt => [x0 + BAR.x + r * Math.cos((k * Math.PI) / 12), z + r * Math.sin((k * Math.PI) / 12)]);
          this.add(group, name, boundsOf(poly), y0, y1, "v", { leaf, poly, ...x });
        };
        for (const q of at) disc("Busje Ø20", "Beslag in hout", BAR.spacer, ys(-41, 0), q, {});
        this.profile("Beslag in hout", "Greep Rondstaaf Ø28", side(Array.from({ length: 48 }, (_, k): Pt => [BAR.x + BAR.r * Math.cos((k * Math.PI) / 24), BAR.y + BAR.r * Math.sin((k * Math.PI) / 24)])), from, to, { leaf });
        for (const q of at) disc("Pen Ø12, rvs", "Beslag", BAR.pin, ys(-49, 12), q, { mat: "beslag", hidden: true });
      }
    }
    if (id === "vouw") {
      const [a, b] = VOUW_GROOVE.x, r: Rect = [x0 + a, Math.max(z0 + VOUW_GROOVE.end, from + VOUW_GROOVE.inset), x0 + b + 1, Math.min(z1 - VOUW_GROOVE.end, to - VOUW_GROOVE.inset)];
      for (const p of this.parts) if (p.leaf === leaf && p.name.startsWith("Stijl met") && inter(p.r, r)) p.cuts.push({ r, y0: -1, y1: VOUW_GROOVE.depth });
      for (const m of this.mouldings) if (m.leaf === leaf && Math.abs(m.r[0] - x0 - S) < 1) m.flat = { x: m.r[0], z: [r[1], r[3]] };
    }
    if (this.nr === "14" || this.nr === "16") return; // their recessed grip works from the back as well
    const beads = this.parts.filter((p) => p.leaf === leaf && p.group === "Glaslatten" && p.dir === "v" && Math.abs(p.r[0] - (x0 + 30)) < 0.1);
    // Room for the fingers behind the lip of the Vouw on the back.
    if (both) { if (id === "vouw" && this.nr !== "05") for (const p of beads) p.y1 = 43; return; }
    this.cup(leaf, x0, beads, Math.max(from, z0), to);
  }
  /** Flat cup on the back in place of the glazing bead. Rails and bars across the glass interrupt it. */
  cup(leaf: string, x0: number, beads: Part[], from: number, to: number) {
    const deep = this.nr === "05", zone: Rect = [x0 + 43, from, x0 + (deep ? CUP_DEEP.strip[1] : 76), to];
    const blocks = this.parts.filter((p) => p.leaf === leaf && !p.hidden && p.dir === "h" && p.y1 > 33 && inter(p.r, zone)).map((p): Span => [p.r[1], p.r[3]]).sort((a, b) => a[0] - b[0]);
    for (const bead of beads) {
      const free: Span[] = [];
      let z = Math.max(from, bead.r[1]);
      const end = Math.min(to, bead.r[3]);
      for (const [a, b] of blocks) { if (a > z && z < end) free.push([z, Math.min(a, end)]); z = Math.max(z, b); }
      if (z < end) free.push([z, end]);
      const cups = free.filter(([a, b]) => b - a >= 60);
      if (!cups.length) continue;
      const rest = spansBetween(bead.r[1], bead.r[3], cups);
      this.parts.splice(this.parts.indexOf(bead), 1);
      for (const [a, b] of rest) this.parts.push({ ...bead, r: [bead.r[0], a, bead.r[2], b], mitre: false });
      for (const [a, b] of cups) {
        if (!deep) { this.profile("Glaslatten", "Glaslat met vingerkom", CUP.map(([x, y]): Pt => [x0 + x, y]), a, b, { leaf }); continue; }
        const { bead: q, strip, y, stripY } = CUP_DEEP;
        this.add("Glaslatten", "Hoge glaslat voor de vingerkom", [x0 + q[0], a, x0 + q[1], b], y[0], y[1], "v", { leaf });
        this.add("Glaslatten", "Lijst op het glas voor de vingerkom", [x0 + strip[0], a, x0 + strip[1], b], stripY[0], stripY[1], "v", { leaf });
      }
    }
  }

  /** Solid grip on both faces; `edge` is the closing edge of the leaf, `dir` points into the leaf. */
  grip(leaf: string, edge: number, dir: 1 | -1) {
    if (this.i.handle !== "eigen") { this.standard(leaf, edge); return; }
    if (this.nr === "14" || this.nr === "16") return;
    const slim = techDesign(this.i.design).slim!, half = slim.grip[1] * 500, z0 = this.i.gripCentre - half, z1 = this.i.gripCentre + half;
    const X = (u: number) => edge + dir * u;
    // Finger groove on the side of the glass.
    const front: Pt[] = [[X(51), -40], [X(17), -40], [X(17), 0], [X(38), 0], [X(38), -20], [X(51), -20]];
    this.profile("Beslag in hout", "Greep met vingergroef", front, z0, z1, { leaf });
    this.profile("Beslag in hout", "Greep met vingergroef", front.map(([x, y]): Pt => [x, LT - y]), z0, z1, { leaf });
  }
}

/** What is left of a..b between the given pieces. */
const spansBetween = (a: number, b: number, taken: Span[]): Span[] => {
  const out: Span[] = [];
  let z = a;
  for (const [p, q] of taken) { if (p - z > 0.5) out.push([z, p]); z = q; }
  if (b - z > 0.5) out.push([z, b]);
  return out;
};
const cutsOf = (p: Part) => p.group === "Deurblad" || p.group === "Paneel" || p.group === "Zijlicht" || p.group === "Bovenlicht" || p.group === "Roeden";
const spans = (v: number[]): Span[] => { const u = uniq(v); return u.slice(1).map((b, k): Span => [u[k], b]); };

export function buildDoor(i: TechInput): Door {
  const design = techDesign(i.design), slim = design.slim!, nr = TECH[design.id], wood = WOOD[i.species] ?? WOOD.noten!;
  const b = new Builder(i, nr, wood.rho), [LW, HB] = leafSize(i), q = i.exec === "roomdivider" ? null : divide(i);
  // Drawn with the closing edge left and the hinge or pivot right; mirrored at the end when it is the other way round.
  const mirrored = i.exec !== "roomdivider" && i.side === "links", VL = (mirrored ? q?.right : q?.left) ?? 0, VR = (mirrored ? q?.left : q?.right) ?? 0, UP = q?.top ?? 0;
  const d: Door = {
    input: i, nr, title: "", sub: "", W: i.width, H: i.height, hasFrame: false, hasOpening: i.exec !== "roomdivider", wy: [0, i.wall], top: 0,
    parts: b.parts, glass: b.glass, leaves: b.leaves, mouldings: b.mouldings, hz: i.gripCentre, vx: 0, hd: [], vd: [], hTop: [], vRight: [], radii: [], hDetail: [],
    details: [], notes: [], joints: [], action: null, facts: [], warnings: [], wood,
  };
  const execName = { draaideur: "draaideur", taatsdeur: "taatsdeur", schuifdeur: "schuifdeur", roomdivider: "roomdivider" }[i.exec];
  d.title = `${design.name}, ${execName}${[VL || VR ? "zijlicht" : "", UP ? "bovenlicht" : ""].filter(Boolean).join(" en ").replace(/^(?=.)/, " met ")}`;
  // Mik loses its strip to the Geul, Jim its own long grip to a standard one.
  const grip = handle(i.handle), channel = i.handle === "geul", rail = i.handle === "schaduwregel", standard = i.handle !== "eigen", sized = isSized(i), span: Span = sized ? gripSpan(i) : [0, 0];
  const word = nr === "14" && channel ? "glas in één vlak naast een greepstrook" : nr === "15" && standard ? (rail ? "twee ruiten met een liggende greepregel" : "glas in één vlak met een dunne regel") : GLASS_WORD[nr];
  d.sub = nr === "13" ? `Latten van 30 mm met een smalle groef, massief ${wood.name}` : `${(i.exec === "roomdivider" && DIVIDER_WORD[nr]) || word}, ${S} mm zichtbaar ${wood.name}`;
  const weldNotes = [
    "Stalen kokers in de hoeken gelast tot een gesloten raamwerk. Hout eromheen met elastische lijm.",
    "Hout op de hoeken met deuvels verlijmd. De sterkte zit in het staal en het glas.",
    `Afdekstrip van ${wood.name} sluit de groef: het staal is ook bij een open deur niet zichtbaar.`,
  ];
  const own: string[] = [];
  if (nr === "11") own.push("Eén ruit over de volle hoogte. Roeden van 22 mm aan beide zijden op het glas, in lijn.");
  if (nr === "11" || i.species === "wenge") own.push("Wengé: herkomst en legaliteit laten aantonen door de leverancier (EUDR).");
  own.push(...grip.notes(sized ? span[1] - span[0] : 0));
  if (standard && i.exec !== "taatsdeur" && grip.out && nr !== "14" && nr !== "16")
    own.push(nr === "05" ? "Vingerkom achter: twee lijsten die 5 mm achter het blad uitsteken. Bij een schuifdeur blijft 5 mm vrij tot de wand." : "Vlakke vingerkom achter in plaats van de glaslat, binnen de dikte van het blad. Regels en roeden onderbreken de kom.");
  if (nr === "14" && !channel) {
    own.push("Tussenstijl uit twee helften, elastisch verlijmd om de koker.", "Geribbeld paneel en greepvlak met een veer in de sponning, zonder lijm: het hout kan werken.");
  }
  if (nr === "15" && !rail) own.push("Dunne regel van 22 mm aan beide zijden op één doorlopende ruit, in lijn.", ...(i.exec === "roomdivider" || standard ? [] : ["Greep van 988 mm, aan beide zijden, in het staal van de stijl geschroefd."]));
  if (nr === "16") {
    own.push("Tussenstijl uit twee helften, elastisch verlijmd om de koker. Tussenregels met pen-en-gat.");
    if (i.exec !== "roomdivider") own.push("Greepvlak met een veer rondom, zonder lijm: het hout kan werken.");
  }
  const arched = !!q && isArched({ design: i.design, exec: i.exec, side: q.lights, top: q.topLight ? "boven" : "geen" });
  if (nr === "19") {
    own.push("Eén ruit met ronde kop: mal aanleveren bij de glasleverancier. Roeden van 22 mm aan beide zijden op het glas, in lijn.");
    if (arched) own.push("Boog in blad en kozijn uit vier segmenten met de draad mee, met vingerlas verlijmd. Scharnieren alleen in het rechte deel van de stijl.");
    else own.push("Hoekstukken uit verlijmde massieve delen met de draad diagonaal, met een pen in de sponning.");
  }
  if (nr === "12") own.push("Tussenstijlen 32 mm, elk vak een eigen ruit. Glasmaten per vak in de stuklijst.");
  const fact = (k: string, v: string) => d.facts.push([k, v]);
  const profile = slim.profile ? PROFILES[slim.profile] : null;
  if (profile) {
    fact("Profiel rond het glas", `${profile.name}, ${profile.size}`);
    own.push(...MOULDING_NOTES[slim.profile!]);
    if (slim.profile === "kussen" && sized && i.handle !== "vouw") own.push(i.handle === "rondstaaf" ? "Onder elk busje van de greep een vlak rondje van 22 mm in de bolling frezen, 1,5 mm diep. Busje even veel langer maken." : "Onder de voet van de greep de bolling vlak frezen over de lengte van de greep.");
    if (i.handle === "vouw") own.push("Waar de greep Vouw zit, vervangt de vingergroef het profiel op de sluitstijl. Boven en onder de groef loopt het profiel door.");
  }
  const lightFacts = (sideH: number, topW: number, topH: number) => {
    if (q?.left) fact(`Zijlicht links`, mm(q.left, sideH, LT));
    if (q?.right) fact(`Zijlicht rechts`, mm(q.right, sideH, LT));
    if (topH) fact("Bovenlicht", mm(topW, topH, LT));
  };
  const mm = (...v: number[]) => `${v.map((n) => nl(n)).join(" x ")} mm`;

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
    const J = slim.frame * 1000, W = i.width - 20, H = i.height - 10, D = i.wall, x = J + (VL && VL + GAP) + (VL ? 0 : GAP), z1 = LZ0 + HB, y = LT + GAP, e = x + LW, zt = z1 + GAP;
    d.W = W; d.H = H; d.hasFrame = true;
    if (arched) {
      const cx = W / 2, cz = H - cx;
      b.add("Kozijn", "Stijl", [0, 0, J, cz], 0, D);
      b.add("Kozijn", "Stijl", [W - J, 0, W, cz], 0, D);
      b.ring("Kozijn", "Boogsegment", cx, cz, cx - J, cx, 4, 0, D);
      b.add("Kozijn", "Aanslaglat", [J, 0, J + 12, cz], y, D);
      b.add("Kozijn", "Aanslaglat", [W - J - 12, 0, W - J, cz], y, D);
      b.ring("Kozijn", "Aanslaglat, gebogen", cx, cz, cx - J - 12, cx - J, 4, y, D);
      b.archLeaf("1", x, e, LZ0, z1);
      d.radii = [{ c: [cx, cz], r: LW / 2, deg: 128 }, { c: [cx, cz], r: LW / 2 - S, deg: 52 }];
      fact("Straal wandopening", mm(cx + 10));
      fact("Straal deurblad, buitenzijde", mm(LW / 2));
      fact("Begin van de boog boven de vloer", mm(cz));
    } else {
      b.add("Kozijn", "Stijl", [0, 0, J, H - J], 0, D);
      b.add("Kozijn", "Stijl", [W - J, 0, W, H - J], 0, D);
      b.add("Kozijn", "Bovendorpel", [0, H - J, W, H], 0, D, "h");
      if (!VL) b.add("Kozijn", "Aanslaglat", [J, 0, J + 12, H - J], y, D);
      b.add("Kozijn", "Aanslaglat", [VL ? J : J + 12, H - J - 12, W - J, H - J], y, D, "h");
      if (!VR) b.add("Kozijn", "Aanslaglat", [W - J - 12, 0, W - J, H - J - 12], y, D);
      b.leaf("1", x, e, LZ0, z1, { flip: mirrored });
    }
    [b.leaves[0].axis, b.leaves[0].free] = [e, x];
    b.grip("1", x, 1);
    // The door closes against a profile on the side lights and the top light.
    const stop = (u: number, k: 1 | -1): Pt[] => [[u - 12 * k, 57], [u, 57], [u, LT], [u + 30 * k, LT], [u + 30 * k, 72], [u - 12 * k, 72]], end = UP ? zt - 12 : H - J - 12;
    for (const [id, a, c] of [["ZL", J, J + VL], ["ZR", W - J - VR, W - J]] as const) {
      if (c - a < 1) continue;
      b.leaf(id, a, c, 0, zt, { group: "Zijlicht", kind: "zij", fixed: true, beside: [LZ0, z1] });
      b.profile("Kozijn", "Aanslagprofiel op zijlicht", id === "ZL" ? stop(c, -1) : stop(a, 1), 0, end, { leaf: id });
    }
    if (UP) {
      b.leaf("B", J, W - J, zt, H - J, { group: "Bovenlicht", kind: "boven", fixed: true, flip: mirrored });
      const from = VL ? x - GAP : J + 12, to = VR ? e + GAP : W - J - 12;
      b.add("Kozijn", "Aanslagprofiel op bovenlicht", [from, zt - 12, to, zt + 30], LT, 72, "h", { leaf: "B", prof: stop(zt, 1).map(([u, v]): Pt => [v, u]) });
    }
    d.vx = sectionX(b, nr, x, LW);
    d.hd = [[], [[0, J], ...(VL ? [[J, J + VL] as Span] : []), [x, e], ...(VR ? [[W - J - VR, W - J] as Span] : []), [W - J, W]], [[0, W]]];
    d.hDetail = [[0, J], [x, x + S], [e - S, e], [W - J, W], ...(VL ? [[J, J + S], [x - GAP - S, x - GAP]] as Span[] : []), ...(VR ? [[e + GAP, e + GAP + S], [W - J - S, W - J]] as Span[] : [])];
    const deep = Math.min(D + 14, 124);
    d.details = [
      VL ? { t: "H", box: [x - 87, -55, x + 83, 90], name: "Zijlicht, sluitstijl en greep" }
        : { t: "H", box: [x - J - GAP - 15, -55, 150 + x - J - GAP, deep], name: "Kozijn, sluitstijl en greep" },
      VR ? { t: "H", box: [e - 60, -20, e + 65, 84], name: "Scharnierzijde en zijlicht" }
        : { t: "H", box: [W - 116, -20, W + 19, deep], name: "Scharnierzijde" },
      UP ? { t: "V", box: [-45, z1 - 65, 90, z1 + 70], name: "Bovenregel en bovenlicht" }
        : { t: "V", box: [-45, H - 116, 120, H + 14], name: "Bovenregel en kozijn" },
      { t: "V", box: [-45, -15, 120, 110], name: "Onderregel" },
      ...(VL || VR ? [{ t: "H", box: VL ? [-15, -20, 120, deep] : [W - 120, -20, W + 15, deep], name: "Zijlicht en kozijn" } as Detail] : []),
      ...(UP ? [{ t: "V", box: [-45, H - 116, 120, H + 14], name: "Bovenlicht en kozijn" } as Detail] : []),
    ];
    d.notes = [
      ...(VL || VR ? ["Geen tussenstijl: de deur sluit tegen het zijlicht."] : []), ...(VR ? ["Scharnieren aan de stijl van het zijlicht: die stijl draagt de deur, laat hem meerekenen."] : []),
      ...(nr === "05" ? [NOTE_RODS] : []), NOTE_GLASS,
      "Scharnieren en greep in het staal schroeven, met ingelaste moeren of draadbussen.", NOTE_CALC,
    ];
    d.joints = weldNotes;
    d.action = { title: "Draaien", lines: ["Stippellijn: punt aan de scharnierzijde.", "Draait naar de kijker toe."] };
    fact("Wandopening", mm(i.width, i.height));
    fact("Kozijn buitenwerks", mm(W, H, D));
    fact("Deurblad", mm(LW, HB, LT));
    lightFacts(zt, W - 2 * J, UP);
    if (!VL && !VR && !UP) fact("Dagmaat tussen de aanslaglatten", mm(W - 2 * (J + 12), H - J - 12));
    fact("Speling", `${GAP} mm rondom, ${LZ0} mm onder`);
  } else if (i.exec === "taatsdeur") {
    const W = i.width, H = i.height, x = VL + 4, e = x + LW, z0 = TZ, z1 = TZ + HB, zt = z1 + TTOP, px = e - PIVOT, k = -1;
    d.wy = [27 - i.wall / 2, 27 + i.wall / 2];
    b.leaf("1", x, e, z0, z1, { steel: "taats", flip: mirrored });
    [b.leaves[0].axis, b.leaves[0].free] = [px, x];
    b.grip("1", x, 1);
    // Rails in line with the 65 mm rails of the leaf, which hangs 11 mm above the floor and 8 mm below the top.
    for (const [id, a, c] of [["ZL", 0, VL], ["ZR", W - VR, W]] as const)
      if (c - a >= 1) b.leaf(id, a, c, 0, zt, { group: "Zijlicht", kind: "zij", fixed: true, beside: [z0, z1], rb: TZ + TR, rt: TTOP + TR });
    if (UP) {
      b.leaf("B", 0, W, zt, H, { group: "Bovenlicht", kind: "boven", fixed: true, flip: mirrored, rb: TR, plate: true });
      const rail = b.parts.find((p) => p.leaf === "B" && p.dir === "h" && p.group === "Bovenlicht")!;
      rail.cuts.push({ r: [px - 35, zt - 1, px + 35, zt + 23], y0: 7, y1: 47 });
    }
    const at = (u: number, v: number, a: number, c: number): Rect => [Math.min(px + k * u, px + k * v), a, Math.max(px + k * u, px + k * v), c];
    const fit = (name: string, r: Rect, y0: number, y1: number) => b.add("Beslag", name, r, y0, y1, "h", { mat: "beslag", hidden: true });
    fit("Onderspeun System Fx 70 mm", at(-35, 175, z0, z0 + 38), 11, 43);
    fit("Bovenspeun 70 mm", at(-35, 136.5, z1 - 44, z1), 11, 43);
    fit("Vloerplaat 80 x 40 x 9", at(-40, 40, 0, 9), 7, 47);
    fit("Plafondplaat 70 x 40 x 23", at(-35, 35, zt, zt + 23), 7, 47);
    d.vx = sectionX(b, nr, x, LW);
    d.hd = [[], [...(VL ? [[0, VL] as Span] : []), [x, e], ...(VR ? [[W - VR, W] as Span] : [])], [[0, W]]];
    d.hDetail = [[x, x + S], [e - S, e], ...(VL ? [[0, S], [VL - S, VL]] as Span[] : []), ...(VR ? [[W - VR, W - VR + S], [W - S, W]] as Span[] : [])];
    const deep = Math.min(d.wy[1] + 27, 114);
    d.details = [
      { t: "H", box: VL ? [x - 65, -50, x + 85, 104] : [x - 20, -50, x + 110, 104], name: VL ? "Zijlicht en sluitstijl" : "Sluitstijl en greep" },
      { t: "H", box: VR ? [e - 60, -30, e + 70, 84] : [e - 110, -30, e + 20, deep], name: VR ? "Taatszijde en zijlicht" : "Taatszijde" },
      { t: "V", box: [-30, z1 - 95, 85, zt + (UP ? 90 : 27)], name: UP ? "Bovenspeun en bovenlicht" : "Bovenspeun in de regel", at: px + k * 30 },
      { t: "V", box: [-30, -15, 85, z0 + 100], name: "Onderspeun in de regel", at: px + k * 30 },
      ...(VL || VR ? [{ t: "H", box: VL ? [-20, -30, 110, deep] : [W - 110, -30, W + 20, deep], name: "Zijlicht en wand" } as Detail] : []),
      ...(UP ? [{ t: "V", box: [-30, H - 95, 85, H + 25], name: "Bovenlicht en plafond" } as Detail] : []),
    ];
    d.notes = [
      "Getekend op FritsJurgens System Fx, 70 mm. Exacte freesmaten bij de leverancier opvragen.",
      "U-profiel om de taats: daardoor zijn boven- en onderregel 65 mm.",
      `Speling: ${TZ} mm onder, ${TTOP} mm boven, 8 mm aan de taatszijde.`, "Vloerverwarming bij de vloerplaat uitsluiten.",
      ...(UP ? ["Taatsplaat in de onderregel van het bovenlicht: die regel is 65 mm en draagt de deur. Verankering in de wand laten narekenen."] : []),
      ...(nr === "05" ? [NOTE_RODS] : []), NOTE_GLASS, NOTE_CALC,
    ];
    d.joints = [
      "Kokers en U-profielen gelast tot een gesloten raamwerk. Hout eromheen met elastische lijm.",
      "Taatsbeslag in het U-profiel schroeven, niet alleen in het hout.", weldNotes[1],
    ];
    d.action = { title: "Draaien", lines: [`Taats ${PIVOT} mm uit de zijkant van het blad.`, "Draait twee kanten op. Vaste standen op 0 en 90 graden."] };
    fact("Wandopening, afgewerkt", mm(W, H));
    fact("Deurblad", mm(LW, HB, LT));
    lightFacts(zt, W, UP);
    fact("Hart taats uit de zijkant", mm(PIVOT));
    fact("Vrije doorgang bij 90 graden, zonder greep", `ca. ${mm(LW - PIVOT - LT / 2 + 4)}`);
    fact("Speling", `${TZ} mm onder, ${TTOP} mm boven, 4 en 8 mm opzij`);
  } else {
    // The lights stand in the opening; the leaf overlaps them the way it overlaps the wall.
    const W = i.width, H = i.height, x = VL - 10, e = x + LW, z1 = LZ0 + HB, xr = W - VR, zt = H - UP, travel = LW - 95 - (standard ? 25 : 0);
    d.wy = [64, 64 + i.wall]; d.top = z1 + 83;
    b.leaf("1", x, e, LZ0, z1, { steel: "schuif", flip: mirrored });
    b.grip("1", x, 1);
    for (const [id, a, c] of [["ZL", 0, VL], ["ZR", xr, W]] as const)
      if (c - a >= 1) b.leaf(id, a, c, 0, zt, { group: "Zijlicht", kind: "zij", fixed: true, beside: [LZ0, z1], dy: 68 });
    if (UP) b.leaf("B", 0, W, zt, H, { group: "Bovenlicht", kind: "boven", fixed: true, flip: mirrored, dy: 68 });
    b.leaves[0].slide = travel;
    const a = x - 24, c = e + travel + 24, ka = a + 20, kc = c - 20;
    b.add("Koof", "Voorstuk", [a, z1 - 10, c, z1 + 83], -24, -4, "h");
    b.add("Koof", "Bovenstuk", [a, z1 + 63, c, z1 + 83], -4, 64, "h");
    for (const u of [a, c - 20]) b.add("Koof", "Kopstuk", [u, z1 - 10, u + 20, z1 + 63], -4, 64);
    const fit = (name: string, r: Rect, y0: number, y1: number, seen = false, dir: "v" | "h" = "h") => b.add("Beslag", name, r, y0, y1, dir, { mat: "beslag", hidden: !seen });
    fit("Looprail 34 x 40", [ka, z1 + 15, kc, z1 + 55], 10, 44, true);
    fit("Hoeklijn 60 x 60 x 6, liggend been", [ka, z1 + 55, kc, z1 + 61], 4, 64, true);
    fit("Hoeklijn 60 x 60 x 6, staand been", [ka, z1 + 1, kc, z1 + 55], 58, 64, true);
    for (const u of [x + 90, e - 90]) fit("Ophangbout M10", [u - 5, z1 - 22, u + 5, z1 + 15], 22, 32, false, "v");
    fit("Vloergeleider", [xr - 50, 0, xr, 4], 14, 40);
    fit("Vloergeleider, vin", [xr - 50, 4, xr, 24], 22, 32);
    d.vx = sectionX(b, nr, x, LW);
    d.hd = [[], [[x, e]], [...(VL ? [[0, VL] as Span] : []), [VL, xr], ...(VR ? [[xr, W] as Span] : [])], ...(VL || VR ? [[[0, W]] as Span[]] : [])];
    d.hDetail = [[x, x + S], [e - S, e]];
    const deep = 64 + Math.min(i.wall, 100) + 10;
    d.details = [
      { t: "H", box: [VL - 50, -50, VL + 80, deep], name: VL ? "Greepzijde en zijlicht" : "Greepzijde en wandopening" },
      { t: "H", box: [xr - 50, -20, xr + 75, deep], name: VR ? "Overlap op het zijlicht" : "Overlap op de wand" },
      { t: "V", box: [-40, z1 - 73, Math.min(175, d.wy[1] + 11), z1 + 97], name: UP ? "Rail, koof en bovenlicht" : "Rail, hoeklijn en koof", at: x + 90 },
      { t: "V", box: [-40, -15, VL || VR ? 135 : 85, 110], name: "Onderregel met vloergeleider", at: xr - 25 },
    ];
    d.notes = [
      "Getekend op rail 34 x 40 mm (Hawa Junior 100 of gelijkwaardig, tot 100 kg), met demping.",
      "Hoogte tussen rail en blad (15 mm) en ophanging bij de leverancier controleren.",
      UP ? "De rail hangt voor het bovenlicht en kan daar niet aan vast: laat een draagbalk of ophanging aan het plafond ontwerpen."
        : "Hoeklijn in een dragende wand verankeren. Lichte wand eerst verstevigen.", "Railstop zo stellen dat de greep niet tegen de wand komt.",
      ...(nr === "05" ? [NOTE_RODS] : []), NOTE_GLASS, NOTE_CALC,
    ];
    d.joints = [
      "Kokers en U-profiel gelast tot een gesloten raamwerk. Hout eromheen met elastische lijm.", "Ophangbouten in moeren, gelast in de bovenste koker.",
      "U-profiel onderin is tegelijk de sleuf voor de vloergeleider.", weldNotes[1],
    ];
    d.action = { title: "Schuiven", lines: [`Stippellijn: open stand. Schuift naar ${i.side}.`, ...(standard ? ["Stopt 25 mm eerder, zodat de greep aan de wandzijde bereikbaar blijft."] : [])] };
    fact("Wandopening, afgewerkt", mm(W, H));
    fact("Deurblad", mm(LW, HB, LT));
    lightFacts(zt, W, UP);
    fact("Slag", mm(travel));
    fact("Vrije doorgang", `ca. ${mm(travel - 10)}`);
    fact("Koof, lengte x hoogte x diepte", mm(c - a, 93, 88));
    if (c > W) fact("Vrije wand nodig naast de opening", mm(c - W));
    if (d.top > H) fact("Vrije wand nodig boven de opening", mm(d.top - H));
    if (UP) d.warnings.push("De rail komt voor het bovenlicht te hangen, waar geen wand is. Laat de ophanging ontwerpen door een constructeur.");
  }

  if (nr === "05" && i.exec === "draaideur") d.details.splice(2, 0, { t: "H", box: [d.vx - 60, -20, d.vx + 60, 74], name: "Staaf voor het glas" });
  if (standard) handleDetail(d, b);
  if (profile) {
    // Sizes of the moulding, on the stile without the grip.
    const { r } = b.leaves[0], at = i.exec === "roomdivider" ? r[0] + S : r[2] - S, k = i.exec === "roomdivider" ? -1 : 1;
    const t = d.details.find((q) => q.t === "H" && !q.dims && q.box[0] < at - 10 && q.box[2] > at + 10);
    if (t) t.dims = [{ s: k > 0 ? [at, at + profile.width] : [at - profile.width, at], at: -8 }, { s: [0, profile.depth], at: at - k * 10, vert: true }];
  }
  if (rail) {
    const r = b.parts.find((p) => p.name.startsWith("Schaduwregel"))!.r;
    d.details.splice(1, 0, { t: "V", box: [-32, r[1] - 25, 80, r[3] + 25], name: "Schaduwregel", dims: [
      { s: [r[1] + RAIL.groove[0], r[1] + RAIL.groove[1]], at: -10, vert: true }, { s: [r[1] + RAIL.groove[1], r[1] + RAIL.undercut], at: -10, vert: true }, { s: [0, 23], at: r[1] - 10 },
    ] });
  }
  if (nr === "15" && !rail) {
    const rail = b.parts.find((p) => p.leaf === b.leaves[0].id && p.name === "Roede liggend")!.r;
    d.details.splice(2, 0, { t: "V", box: [-30, rail[1] - 35, 85, rail[3] + 38], name: "Dunne regel" });
  }
  if ((nr === "14" && !channel) || nr === "16") {
    const m = b.parts.find((p) => p.name.startsWith("Tussenstijl 42 mm"))!.r;
    d.details.splice(1, 0, { t: "H", box: [m[0] - 25, -20, m[2] + 30, 74], name: "Tussenstijl" });
    d.hDetail.push([m[0], m[2]]);
    d.vx = i.exec === "roomdivider" ? (b.leaves[0].r[0] + S + m[0]) / 2 : (m[2] + b.leaves[0].r[2] - S) / 2;
    if (nr === "16") {
      // Section through the two rails, next to the recessed grip.
      const rail = b.parts.filter((p) => p.name === "Tussenregel met sponningen")[1].r, post = b.parts.find((p) => p.name.startsWith("Staander"))?.r;
      d.vx = ((post?.[2] ?? rail[0]) + rail[2]) / 2;
      d.details.splice(2, 0, { t: "V", box: [-25, rail[1] - 40, 80, rail[3] + 40], name: "Tussenregel" });
      if (post) {
        d.details[0].box[2] = Math.max(d.details[0].box[2], post[2] + 25);
        d.hDetail.push([b.leaves[0].r[0] + S, post[2]]);
      }
    }
  }

  // Keep the horizontal section clear of horizontal bars.
  const bars = b.parts.filter((p) => p.dir === "h" && !p.poly && cutsOf(p)).map((p): Span => [p.r[1], p.r[3]]);
  const free = (z: number) => !bars.some(([u, v]) => z > u - 8 && z < v + 8);
  if (sized) {
    // Cut through the grip, as close to hand height as possible; the round bar at one of its pins, so the fixing shows.
    const hand = hasCentre(i) ? i.gripCentre : drawnGrip("", handle(i.handle).centre! / 1000, i.exec), [p, q] = [span[0] + 40, span[1] - 40];
    const spots = i.handle === "rondstaaf" ? barPins(span[1] - span[0]).map((z) => span[0] + z) : Array.from({ length: Math.floor((q - p) / 10) + 1 }, (_, k) => p + 10 * k).concat(Math.max(p, Math.min(q, hand)));
    spots.sort((u, v) => Math.abs(u - hand) - Math.abs(v - hand));
    d.hz = spots.find(free) ?? spots[0];
  } else d.hz = [0, 30, -30, 60, -60, 90, -90].map((o) => d.hz + o).find(free) ?? d.hz;

  // Dimension chains follow the visible wood along the section lines.
  const along = (z: number, ok: (p: Part) => boolean = () => true) =>
    b.parts.filter((p) => p.dir === "v" && !p.hidden && !p.prof && !p.poly && cutsOf(p) && ok(p) && p.r[1] < z && z < p.r[3]).flatMap((p) => [p.r[0], p.r[2]]);
  const upright = (x: number) => b.parts.filter((p) => p.dir === "h" && !p.hidden && !p.poly && cutsOf(p) && p.r[0] < x && x < p.r[2]).flatMap((p) => [p.r[1], p.r[3]]);
  const [lx0, lz0, lx1, lz1] = b.leaves[0].r;
  if (nr !== "13") {
    // A sliding leaf hangs in front of the side lights, so it gets its own row.
    d.hd[0] = spans(along(d.hz, (p) => i.exec !== "schuifdeur" || p.leaf === "1"));
    // The recessed grip and its post count as one size.
    const post = b.parts.find((p) => p.name.startsWith("Staander"))?.r;
    if (post) d.hd[0] = spans([...d.hd[0].flat(), post[2]]);
    // The channel of the Geul counts as sizes of its own.
    if (channel) d.hd[0] = spans([...d.hd[0].flat(), ...[...GEUL.open, GEUL.glass].map((x) => lx0 + x)]);
    const chain = nr === "14" && !channel ? stripChain(b, i.exec === "roomdivider") : [];
    d.vd = [chain.length ? spans([...chain, ...upright(d.vx).filter((z) => z > lz1)]) : spans(upright(d.vx)), [[lz0, lz1], ...b.leaves.filter((l) => l.id === "B").map((l): Span => [l.r[1], l.r[3]])], [[0, d.H]]];
    if (i.exec === "roomdivider") d.vd = d.vd.slice(0, 1).concat([[[0, d.H]]]);
    if (i.exec === "schuifdeur" && d.top > d.H) d.vd[2] = [[0, d.top]];
    if (!d.hDetail.length) d.hDetail = [[0, S]];
  }
  // The top of the arch as straight sizes; the radii are in the drawing.
  if (arched) { d.vd[0] = [...d.vd[0], ...spans([d.vd[0].at(-1)![1], lz1 - S, lz1])]; d.vd.splice(1, 0, [[0, d.H - d.W / 2], [d.H - d.W / 2, d.H]]); }
  if (nr === "19" && !arched) d.radii = b.leaves.filter((l) => l.id === "1" || l.id.startsWith("P")).map((l) => { const r = (l.r[2] - l.r[0]) / 2 - S, rail = i.exec === "taatsdeur" ? TR : S; return { c: [(l.r[0] + l.r[2]) / 2, l.r[3] - rail - r], r, deg: 125 }; });
  if (nr === "12") {
    const first = (p: Part) => p.leaf === b.leaves[0].id, iz = lz1 - lz0;
    d.hTop = spans(along(lz0 + iz * 0.94, first));
    d.hd.splice(1, 0, spans(along(lz0 + iz * 0.2, first)));
    if (b.leaves.length === 1) d.vRight = spans(upright(lx0 + (lx1 - lx0) * (mirrored ? 0.12 : 0.88)));
  }
  if (i.exec === "roomdivider") d.hd = d.hd.filter((c) => c.length);

  if (standard) {
    const [name] = grip.name.split(",");
    fact("Greep", `${name}, ${grip.size}`);
    if (sized) {
      const pos = GRIP_POSITIONS.find((p) => p.id === i.gripPos)!.name.split(",")[0].toLowerCase();
      fact("Lengte greep", `${mm(span[1] - span[0])} (${i.gripSize}${i.gripSize === "groot" ? `, ${pos}` : ""})`);
      fact("Greep boven de vloer", `${nl(span[0])} tot ${mm(span[1])}`);
    }
  }
  if (i.exec !== "roomdivider" && hasCentre(i)) fact(rail ? "Hart Schaduwregel boven de vloer" : "Hart greep boven de vloer", mm(i.gripCentre));
  if (nr === "05") {
    const w = LW - 2 * S, n = b.rods(w);
    fact("Staven", `${n - 1} per blad, hart op hart ${mm(w / n)}`);
  }
  d.notes = [...own, ...d.notes];
  if (mirrored) mirror(d);

  // Weights and warnings
  let heaviest = 0;
  const seen = new Set<string>();
  for (const l of b.leaves) {
    const kg = leafWeight(d, l.id), name = l.id === "B" ? "Gewicht bovenlicht" : l.id[0] === "Z" ? `Gewicht zijlicht${VL && VR ? ", per stuk" : ""}` : l.fixed ? (slim.screen ? "Gewicht" : "Gewicht per paneel") : "Gewicht deurblad";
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

/** The first detail shows the closing stile: make room for the grip and put its sizes in. */
function handleDetail(d: Door, b: Builder) {
  const { handle: id, exec } = d.input, { out } = handle(id), x0 = b.leaves[0].r[0], t = d.details.find((q) => q.t === "H")!, both = exec === "taatsdeur";
  if (id === "schaduwregel") return;
  t.name = `Sluitstijl en greep ${handle(id).name.split(",")[0]}`;
  t.box = [t.box[0], -(out + 22), Math.max(t.box[2], x0 + (id === "geul" ? 135 : 92)), Math.max(t.box[3], both ? LT + out + 6 : 0)];
  const wide: Record<string, Span[]> = { vleugel: [[3, 50]], vouw: [[2, 42]], rondstaaf: [[BAR.x - BAR.r, BAR.x + BAR.r]], geul: [[0, 42], GEUL.open, [74, GEUL.glass]] };
  const depth: Record<string, Array<[Span, number]>> = { vleugel: [[[-44, 0], 74], [[-28, 0], 60]], vouw: [[[-32, 0], 66], [[-12, 0], 52]], rondstaaf: [[[-65, 0], 60], [[-37, 0], 46]], geul: [[[0, 22], 122]] };
  t.dims = [...wide[id].map(([p, q]): DetailDim => ({ s: [x0 + p, x0 + q], at: -(out + 8) })), ...depth[id].map(([s, x]): DetailDim => ({ s, at: x0 + x, vert: true }))];
  if (id === "geul") d.hDetail = d.hDetail.filter(([p]) => p !== x0);
}

/** Section through the middle of the leaf, or through the rod closest to it. */
function sectionX(b: Builder, nr: string, x: number, w: number): number {
  const iw = w - 2 * S;
  // Merle: next to the upright bar, so the glass and the bars across are cut.
  if (nr === "19") return x + w / 2 + 12;
  if (nr !== "05") return x + w / 2;
  const n = b.rods(iw);
  return x + S + (iw / n) * Math.floor(n / 2);
}

/** Heights along the strip of Mik: ribbed panel, grip, glass. */
function stripChain(b: Builder, divider: boolean): number[] {
  const id = b.leaves[0].id, rails = b.parts.filter((p) => p.leaf === id && p.dir === "h" && !p.hidden && p.name.startsWith("Regel met")).flatMap((p) => [p.r[1], p.r[3]]);
  const grip = b.parts.filter((p) => p.leaf === id && p.group === "Strook" && p.dir === "h").flatMap((p) => [p.r[1], p.r[3]]);
  return [...rails, ...(divider ? grip : [Math.min(...grip), Math.max(...grip)])];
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
    p.cuts = p.cuts.map((c) => ({ ...c, r: R(c.r), poly: c.poly?.map(([x, z]): Pt => [X(x), z]) }));
    p.poly = p.poly?.map(([x, z]): Pt => [X(x), z]);
    if (p.prof && p.dir === "v") p.prof = p.prof.map(([x, y]): Pt => [X(x), y]);
  }
  for (const g of d.glass) { g.r = R(g.r); g.poly = g.poly?.map(([x, z]): Pt => [X(x), z]); }
  for (const m of d.mouldings) { m.r = R(m.r); if (m.flat) m.flat.x = X(m.flat.x); }
  for (const q of d.radii) { q.c = [X(q.c[0]), q.c[1]]; q.deg = 180 - q.deg; }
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
    if (t.t === "H") t.dims = t.dims?.map((q) => (q.vert ? { ...q, at: X(q.at) } : { ...q, s: M(q.s) }));
  }
}

// ---------- lists ----------

export type PartRow = { group: string; name: string; n: number; l: number; b: number; t: number };
const ORDER = ["Deurblad", "Paneel", "Strook", "Greepvlak", "Zijlicht", "Bovenlicht", "Staal", "Staven", "Roeden", "Beslag in hout", "Kozijn", "Glaslatten", "Koof", "Beslag"];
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
    const l = Math.round(g.r[3] - g.r[1]), b = Math.round(g.r[2] - g.r[0]), name = GLASS_NAME[g.glass] + (g.across ? ", liggend" : "") + (g.poly ? ", met ronde kop (mal)" : ""), k = [name, l, b].join("|");
    const row = rows.get(k);
    if (row) row.n++;
    else rows.set(k, { group: "Glas 8 mm", name, n: 1, l, b, t: 8 });
  }
  return [...rows.values()];
}
export const woodVolume = (d: Door) => d.parts.filter((p) => p.mat === "hout").reduce((t, p) => t + partVolume(p), 0) * 1e-9 - mouldVolume(d) * 1e-9;

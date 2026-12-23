import {
  ATELIER_T, atelierRegions, clearRect, encodeAtelier, hasDepth, hasDirection, isWoodFill, letter, mirrorPanes, parseAtelier, shifted, WOOD_FILLS,
  type Clear, type Pane, type PartId,
} from "@/data/atelier";
import { getSteelDoor } from "@/data/staaldeuren";
import type { UitvoeringSlug } from "@/data/uitvoeringen";

/**
 * Door configurator (/configurator) — every choice, rule and room in one place.
 *
 * The slim designs 02, 03, 05, 11 to 16 and 19 (December 2026) are Robbert's own:
 * their proportions come from the technical drawings (42 mm stiles, 54 mm
 * leaf, hidden steel). Structural calculation and real sizes are still open.
 *
 * The rest is SAMPLE DATA and not the confirmed range yet: designs "Lijn" and
 * "Venster" are placeholders, species,
 * finishes, glass types, handles and colours are a starter set, and every
 * limit in RULES is an example value (`bevestigd: false`). Open points are in
 * OPEN_QUESTIONS and docs/releasechecklist.md.
 *
 * Prices: every choice has `prijs: null` and PRICING.enabled is false, so the
 * configurator shows no prices, basket or checkout. Fill these in later.
 *
 * Adding a design = one object in DESIGNS; `regions(w, h)` describes one leaf
 * in metres (origin bottom-left, handle side on the right).
 */

export type Prijs = number | null;
export type RegionKind = "wood" | "glass" | "metal" | "inlay" | "rod" | "block";
export type Region = {
  k: RegionKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Wood: grain runs along a horizontal rail. */
  rail?: boolean;
  /** Glass: always this type, whatever glass is chosen for the design (with `slim.mixed`: only while "mix" is chosen). */
  glass?: GlassId;
  /** Glass: the ribs run horizontally. */
  across?: boolean;
  /** Thickness in metres when it differs from the leaf (glazing bars, a rail set back between slats). */
  t?: number;
  /** Outline when the part is not a rectangle, in the same coordinates; x, y, w and h are then its bounds. */
  path?: Array<[number, number]>;
  /** Direction of the grain of a shaped part, in degrees from vertical. */
  turn?: number;
  /** Wood: "slot" = the black bottom of a groove, "warm" = darker stained behind laths, "shade" = the bottom of open grooves, where less light comes. */
  tone?: "slot" | "warm" | "shade";
  /** Block with a slanting face: the side that lies low (0 right, 1 top, 2 left, 3 bottom). */
  tilt?: 0 | 1 | 2 | 3;
  /** Atelier: number of the pane this part belongs to; -1 for a bar. */
  pane?: number;
};

export type Design = {
  id: string;
  name: string;
  /** Shown under the name, e.g. "Voorbeeldontwerp". */
  status: string;
  text: string;
  hasWood: boolean;
  hasGlass: boolean;
  /** Leaf thickness in metres. */
  leafT: number;
  handles: HandleId[];
  /** One leaf; the slim designs differ slightly per uitvoering. */
  regions: (w: number, h: number, exec?: UitvoeringSlug, arched?: boolean) => Region[];
  /** Side light or top light in the style of the door; leave out when `regions` already works at that size. */
  light?: (kind: "zij" | "boven", w: number, h: number, exec?: UitvoeringSlug) => Region[];
  prijs: Prijs;
  /** The leaf itself has a round top as a hinged door that fills the opening, see isArched(). */
  arched?: boolean;
  /** Uitvoering this design starts in, when that is not the pivot door. */
  start?: UitvoeringSlug;
  /** Extra line at the choice of uitvoering. */
  execNote?: string;
  /** Only offered in these uitvoeringen; leave out for all four. */
  execs?: UitvoeringSlug[];
  /** Divided by the visitor on /atelier (data/atelier.ts); not in the list of designs. */
  atelier?: boolean;
  /** Slim solid-wood construction: fixed wood, own frame, wooden rail cover, free-standing panels. */
  slim?: {
    /** Glass types this design is offered in; the first is the drawn one. */
    glass: GlassId[];
    /** Drawn size per uitvoering, in mm: the leaf for a hinged or pivot door, the opening for a sliding door, the total for a divider. */
    size: Record<UitvoeringSlug, [number, number]>;
    /** Drawn with a fixed panel next to a hinged or pivot door (used by the drawing tool in /admin). */
    sidePanel?: boolean;
    /** Drawn with a side light of this width (mm): the door starts with one. */
    sideLight?: number;
    /** The grip runs over its full length, however low it starts. */
    longGrip?: boolean;
    /** Depth of the glass, behind the front face, in metres. */
    glassY: number;
    /** Centre height and length of the wooden grip, in metres. */
    grip: [number, number];
    /** Visible width of the door frame, in metres. */
    frame: number;
    /** Panes of different glass; the middle one of a row of divider panels is mirrored. */
    mixed?: boolean;
    /** The room divider is one continuous screen instead of separate panels. */
    screen?: boolean;
    /** Solid species this design is offered in; the first is the default. */
    species: SpeciesId[];
  };
};

/** Slim leaf: 42 mm walnut all round; 65 mm top and bottom on a pivot door, for the pivot itself. */
const STILE = 0.042;
const slimRail = (exec?: UitvoeringSlug) => (exec === "taatsdeur" ? 0.065 : STILE);
const slimFrame = (w: number, h: number, rail: number): Region[] => [
  { k: "wood", x: 0, y: 0, w: STILE, h },
  { k: "wood", x: w - STILE, y: 0, w: STILE, h },
  { k: "wood", x: STILE, y: 0, w: w - 2 * STILE, h: rail, rail: true },
  { k: "wood", x: STILE, y: h - rail, w: w - 2 * STILE, h: rail, rail: true },
];
const SLIM_SIZE: Record<UitvoeringSlug, [number, number]> = {
  draaideur: [930, 2315],
  taatsdeur: [930, 2315],
  schuifdeur: [885, 2290],
  roomdivider: [2240, 2600],
};

/** One pane in a slim frame: the plain side light and top light. */
const slimPane = (w: number, h: number, rail: number): Region[] => [
  ...slimFrame(w, h, rail), { k: "glass", x: STILE, y: rail, w: w - 2 * STILE, h: h - 2 * rail },
];

/** Lucas: three by four panes, bars of 22 mm on both sides of one sheet of glass. */
function gridBars(w: number, h: number, rail: number, cols = 3, rows = 4): Region[] {
  const b = 0.022, t = 0.048, iw = w - 2 * STILE, ih = h - 2 * rail, out: Region[] = [];
  const xs = Array.from({ length: cols - 1 }, (_, i) => STILE + (iw * (i + 1)) / cols);
  for (const x of xs) out.push({ k: "wood", x: x - b / 2, y: rail, w: b, h: ih, t });
  const cut = [STILE, ...xs.flatMap((x) => [x - b / 2, x + b / 2]), w - STILE];
  for (let i = 1; i < rows; i++)
    for (let j = 0; j < cut.length; j += 2) out.push({ k: "wood", x: cut[j], y: rail + (ih * i) / rows - b / 2, w: cut[j + 1] - cut[j], h: b, rail: true, t });
  return out;
}

/** Mees: panes as fractions of the glazed area (left, right, bottom, top), with 32 mm bars in between. */
const PANES: Array<[number, number, number, number, GlassId, boolean?]> = [
  [0, 0.62, 0.8, 1, "ribbel"], [0.62, 1, 0.88, 1, "helder"], [0.62, 1, 0.56, 0.88, "ribbel"],
  [0, 0.34, 0.4, 0.8, "ribbel"], [0.34, 0.62, 0.56, 0.8, "blokjes"], [0.34, 1, 0.4, 0.56, "ribbel", true],
  [0, 0.66, 0.14, 0.4, "ribbel", true], [0.66, 1, 0, 0.4, "ribbel"], [0, 0.66, 0, 0.14, "helder"],
];
/** Bars: direction, position, from, to. */
const BARS: Array<["v" | "h", number, number, number]> = [
  ["v", 0.62, 0.56, 1], ["h", 0.8, 0, 0.62], ["h", 0.88, 0.62, 1], ["h", 0.56, 0.34, 1],
  ["v", 0.34, 0.4, 0.8], ["h", 0.4, 0, 1], ["v", 0.66, 0, 0.4], ["h", 0.14, 0, 0.66],
];
function paneRegions(w: number, h: number, rail: number): Region[] {
  const m = 0.016, X = (q: number) => STILE + (w - 2 * STILE) * q, Y = (q: number) => rail + (h - 2 * rail) * q;
  // Edges against another bar stop half a bar short; edges against the frame do not.
  const lo = (f: (q: number) => number, q: number) => f(q) + (q === 0 ? 0 : m), hi = (f: (q: number) => number, q: number) => f(q) - (q === 1 ? 0 : m);
  return [
    ...PANES.map(([l, r, b, t, glass, across]): Region => ({
      k: "glass", x: lo(X, l), y: lo(Y, b), w: hi(X, r) - lo(X, l), h: hi(Y, t) - lo(Y, b), glass, across,
    })),
    ...BARS.map(([dir, p, a, b]): Region =>
      dir === "v"
        ? { k: "wood", x: X(p) - m, y: lo(Y, a), w: 2 * m, h: hi(Y, b) - lo(Y, a) }
        : { k: "wood", x: lo(X, a), y: Y(p) - m, w: hi(X, b) - lo(X, a), h: 2 * m, rail: true }),
  ];
}

/** Mees, next to or above the door: the same bars and glass, simplified to one row of panes. */
function paneLight(kind: "zij" | "boven", w: number, h: number, rail: number): Region[] {
  const b = 0.032, iw = w - 2 * STILE, ih = h - 2 * rail;
  const cuts: Array<[number, GlassId, boolean?]> = kind === "zij"
    ? [[0.14, "helder"], [0.4, "ribbel", true], [0.56, "ribbel"], [0.8, "blokjes"], [1, "ribbel"]]
    : [[0.62, "ribbel"], [1, "helder"]];
  const out = slimFrame(w, h, rail);
  let from = 0;
  for (const [to, glass, across] of cuts) {
    const L = kind === "zij" ? ih : iw, a = L * from + (from ? b / 2 : 0), e = L * to - (to < 1 ? b / 2 : 0);
    out.push(kind === "zij"
      ? { k: "glass", x: STILE, y: rail + a, w: iw, h: e - a, glass, across }
      : { k: "glass", x: STILE + a, y: rail, w: e - a, h: ih, glass, across });
    if (to < 1) out.push(kind === "zij" ? { k: "wood", x: STILE, y: rail + e, w: iw, h: b, rail: true } : { k: "wood", x: STILE + e, y: rail, w: b, h: ih });
    from = to;
  }
  return out;
}

/** Latten: slats of 30 mm with a narrow groove, about 31 mm apart, between a plinth and a top rail. */
function slatRegions(w: number, h: number): Region[] {
  const post = 0.036, slat = 0.03, plinth = 0.062, top = 0.042, groove = 0.004, deep = 0.044, railY = Math.min(1.06, h * 0.41);
  const iw = w - 2 * post, n = Math.max(3, Math.round((iw - 0.031) / 0.061)), gap = (iw - n * slat) / (n + 1);
  const grooved = (x: number, y: number, sw: number, sh: number): Region[] => [
    { k: "wood", x, y, w: (sw - groove) / 2, h: sh },
    { k: "wood", x: x + (sw - groove) / 2, y, w: groove, h: sh, t: deep },
    { k: "wood", x: x + (sw + groove) / 2, y, w: (sw - groove) / 2, h: sh },
  ];
  const out: Region[] = [
    ...grooved(0, 0, post, h), ...grooved(w - post, 0, post, h),
    { k: "wood", x: post, y: 0, w: iw, h: plinth, rail: true },
    { k: "wood", x: post, y: h - top, w: iw, h: top, rail: true },
  ];
  for (let i = 0; i <= n; i++) {
    const x = post + i * (slat + gap);
    out.push({ k: "wood", x, y: railY, w: gap, h: 0.028, rail: true, t: 0.028 });
    if (i < n) out.push(...grooved(x + gap, plinth, slat, h - plinth - top));
  }
  return out;
}

/** Mik: 42 mm stiles; a 110 mm strip on the handle side with a ribbed panel, a recessed grip of 290 mm and glass above it. */
function mikRegions(w: number, h: number, exec?: UitvoeringSlug): Region[] {
  const rail = slimRail(exec), bar = 0.02, strip = 0.11, x = w - STILE - strip, m = x - STILE, rib = strip / 10, groove = 0.004;
  // Without a grip (room divider) the ribbed panel runs on to the same height.
  const grip = exec === "roomdivider" ? 0 : 0.25, top = Math.min(1.145, h * 0.5), y1 = top - (grip ? 2 * bar + grip : bar), ribbed = y1 - rail;
  const ribs = Array.from({ length: 10 }, (_, i): Region => ({ k: "wood", x: x + i * rib + groove / 2, y: rail, w: rib - groove, h: ribbed, t: 0.042 }));
  return [
    ...slimFrame(w, h, rail),
    { k: "wood", x: m, y: rail, w: STILE, h: h - 2 * rail },
    { k: "wood", x, y: rail, w: strip, h: ribbed, t: 0.03 },
    ...ribs,
    { k: "wood", x, y: y1, w: strip, h: bar, rail: true },
    ...(grip ? [{ k: "wood", x, y: y1 + bar, w: strip, h: grip, t: 0.022 }, { k: "wood", x, y: top - bar, w: strip, h: bar, rail: true }] as Region[] : []),
    { k: "glass", x: STILE, y: rail, w: m - STILE, h: h - 2 * rail },
    { k: "glass", x, y: top, w: strip, h: h - rail - top },
  ];
}

/** Jim: one pane of ribbed glass with a thin rail of 22 mm on both sides of it. */
const thinRailRegions = (w: number, h: number, exec?: UitvoeringSlug): Region[] => [
  ...slimPane(w, h, slimRail(exec)),
  { k: "wood", x: STILE, y: Math.min(0.87, h * 0.4), w: w - 2 * STILE, h: 0.022, rail: true, t: 0.048 },
];

/** Jesse: a strip of 160 mm on the hinge side, two rails and a recessed grip in between on the other side. */
function stripRegions(w: number, h: number, exec?: UitvoeringSlug): Region[] {
  const rail = slimRail(exec), strip = 0.16, bar = 0.032, post = 0.02, a1 = 0.721, a2 = 0.963;
  const m = STILE + strip, x = m + STILE, r = w - STILE, grip = exec === "roomdivider" ? 0 : 0.082, y1 = a1 + bar, mid = a2 - y1, y2 = a2 + bar;
  return [
    ...slimFrame(w, h, rail),
    { k: "wood", x: m, y: rail, w: STILE, h: h - 2 * rail },
    { k: "wood", x, y: a1, w: r - x, h: bar, rail: true },
    { k: "wood", x, y: a2, w: r - x, h: bar, rail: true },
    ...(grip ? [{ k: "wood", x: r - grip, y: y1, w: post, h: mid }, { k: "wood", x: r - grip + post, y: y1, w: grip - post, h: mid, t: 0.022 }] as Region[] : []),
    { k: "glass", x: STILE, y: rail, w: strip, h: h - 2 * rail },
    { k: "glass", x, y: rail, w: r - x, h: a1 - rail },
    { k: "glass", x, y: y1, w: r - grip - x, h: mid },
    { k: "glass", x, y: y2, w: r - x, h: h - rail - y2 },
  ];
}

/** Points on an arc, angles in degrees (0 = right, 90 = up). */
const arcPts = (cx: number, cy: number, r: number, from: number, to: number, n = 16): Array<[number, number]> =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
const shaped = (k: RegionKind, path: Array<[number, number]>, more: Partial<Region> = {}): Region => {
  const xs = path.map((p) => p[0]), ys = path.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { k, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, path, ...more };
};
/** Heights of the horizontal bars of Merle, as fractions of the leaf. */
export const MERLE_BARS = [0.32, 0.652];
/** A half ring of solid wood in four segments, each with the grain along the curve. */
export const archRing = (cx: number, cy: number, inner: number, outer: number): Region[] =>
  [0, 45, 90, 135].map((a) => shaped("wood", [...arcPts(cx, cy, outer, a, a + 45), ...arcPts(cx, cy, inner, a + 45, a)], { turn: a + 22.5 }));

/** Merle: a round top and six panes. The leaf is round itself, or straight with the arch in two solid corner pieces. */
function merleRegions(w: number, h: number, exec?: UitvoeringSlug, arched = false): Region[] {
  const rail = slimRail(exec), b = 0.022, t = 0.048, m = w / 2, top = arched ? h - STILE : h - rail, r = m - STILE, spring = top - r;
  const bar = (x: number, y: number, bw: number, bh: number, flat: boolean): Region => ({ k: "wood", x, y, w: bw, h: bh, rail: flat, t });
  const frame: Region[] = arched
    ? [
        { k: "wood", x: 0, y: 0, w: STILE, h: spring }, { k: "wood", x: w - STILE, y: 0, w: STILE, h: spring },
        { k: "wood", x: STILE, y: 0, w: w - 2 * STILE, h: rail, rail: true }, ...archRing(m, spring, r, m),
      ]
    : [
        ...slimFrame(w, h, rail),
        shaped("wood", [[w - STILE, top], ...arcPts(m, spring, r, 90, 0, 32)], { turn: 45 }),
        shaped("wood", [[STILE, top], ...arcPts(m, spring, r, 180, 90, 32)], { turn: -45 }),
      ];
  return [
    ...frame,
    shaped("glass", [[STILE, rail], [w - STILE, rail], ...arcPts(m, spring, r, 0, 180, 64)]),
    bar(m - b / 2, rail, b, top - rail, false),
    ...MERLE_BARS.flatMap((q) => [bar(STILE, h * q - b / 2, r - b / 2, b, true), bar(m + b / 2, h * q - b / 2, r - b / 2, b, true)]),
  ];
}
/** Next to Merle: panes at the same heights; above it: the upright bar runs on. */
function merleLight(kind: "zij" | "boven", w: number, h: number, exec?: UitvoeringSlug): Region[] {
  const rail = kind === "zij" ? slimRail(exec) : STILE, b = 0.022, t = 0.048;
  return [
    ...slimPane(w, h, rail),
    ...(kind === "zij"
      ? MERLE_BARS.map((q): Region => ({ k: "wood", x: STILE, y: h * q - b / 2, w: w - 2 * STILE, h: b, rail: true, t }))
      : gridBars(w, h, rail, Math.max(2, 2 * Math.round(w / 0.93)), 1)),
  ];
}

/** Three panels of 600 mm with 220 mm in between. */
export const SLIM_DIVIDER = { gap: 0.22, minPanel: 0.35 };

export const DESIGNS: Design[] = [
  {
    // Designs 03 and 10 are one door with a choice of glass, with the grip of 03 (Robbert, 23-12-2026).
    id: "walnoot-03",
    name: "Bo",
    status: "Ontwerp 03, massief hout",
    text: "Eén doorlopend glasvlak in een slanke rand van 42 mm massief hout. Kies helder glas of ribbelglas.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: (w, h, exec) => {
      const rail = slimRail(exec);
      return [...slimFrame(w, h, rail), { k: "glass", x: STILE, y: rail, w: w - 2 * STILE, h: h - 2 * rail }];
    },
    prijs: null,
    slim: { glass: ["ribbel", "helder", "satijn", "grijs", "brons"], size: SLIM_SIZE, glassY: 0.024, grip: [1.06, 0.36], frame: 0.03, species: ["noten", "eik"] },
  },
  {
    id: "walnoot-02",
    name: "Blokjesglas",
    status: "Ontwerp 02, massief walnoot",
    text: "Blokjesglas in het midden, een strook helder glas onder en boven. Rondom 42 mm massief walnoot.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: (w, h, exec) => {
      const rail = slimRail(exec), mid = 0.036, iw = w - 2 * STILE;
      const [low, high] = exec === "roomdivider" ? [0.3, 0.36] : [0.29, 0.29];
      return [
        ...slimFrame(w, h, rail),
        { k: "wood", x: STILE, y: low, w: iw, h: mid, rail: true },
        { k: "wood", x: STILE, y: h - high - mid, w: iw, h: mid, rail: true },
        { k: "glass", x: STILE, y: rail, w: iw, h: low - rail, glass: "helder" },
        { k: "glass", x: STILE, y: low + mid, w: iw, h: h - low - high - 2 * mid },
        { k: "glass", x: STILE, y: h - high, w: iw, h: high - rail, glass: "helder" },
      ];
    },
    light(kind, w, h, exec) {
      return kind === "zij" ? this.regions(w, h, exec) : slimPane(w, h, STILE);
    },
    prijs: null,
    slim: { glass: ["blokjes", "ribbel", "satijn", "helder"], size: SLIM_SIZE, glassY: 0.024, grip: [1.06, 0.36], frame: 0.03, species: ["noten"] },
  },
  {
    id: "walnoot-05",
    name: "Guus",
    status: "Ontwerp 05, massief walnoot",
    text: "Ronde walnoten staven voor ribbelglas, mooi met een zijlicht in dezelfde staven.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: (w, h, exec) => {
      const rail = slimRail(exec), iw = w - 2 * STILE, n = Math.max(2, Math.round(iw / 0.105)), d = 0.028;
      const rods = Array.from({ length: n - 1 }, (_, i): Region => ({
        k: "rod", x: STILE + (iw / n) * (i + 1) - d / 2, y: rail, w: d, h: h - 2 * rail,
      }));
      return [...slimFrame(w, h, rail), { k: "glass", x: STILE, y: rail, w: iw, h: h - 2 * rail }, ...rods];
    },
    prijs: null,
    slim: { glass: ["ribbel", "satijn", "helder", "grijs", "brons"], size: SLIM_SIZE, sidePanel: true, glassY: 0.0375, grip: [1.05, 0.7], frame: 0.03, species: ["noten"] },
  },
  {
    id: "massief-11",
    name: "Lucas",
    status: "Ontwerp 11, massief wengé",
    text: "Een raster van twaalf vakken in massief wengé met rookglas.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: (w, h, exec) => {
      const rail = slimRail(exec);
      return [...slimFrame(w, h, rail), { k: "glass", x: STILE, y: rail, w: w - 2 * STILE, h: h - 2 * rail }, ...gridBars(w, h, rail)];
    },
    // Panes about as wide as in the door, on the same heights.
    light: (kind, w, h, exec) => {
      const rail = kind === "zij" ? slimRail(exec) : STILE;
      return [...slimPane(w, h, rail), ...gridBars(w, h, rail, Math.max(1, Math.round((w - 2 * STILE) / 0.29)), kind === "zij" ? 4 : Math.max(1, Math.round(h / 0.6)))];
    },
    prijs: null,
    slim: { glass: ["rook", "grijs", "brons", "helder"], size: SLIM_SIZE, glassY: 0.027, grip: [1.06, 0.36], frame: 0.03, species: ["wenge"] },
  },
  {
    id: "massief-12",
    name: "Mees",
    status: "Ontwerp 12, massief eiken",
    text: "Negen ongelijke vakken met ribbelglas, blokjesglas en helder glas, in massief eiken.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: (w, h, exec) => {
      const rail = slimRail(exec);
      return [...slimFrame(w, h, rail), ...paneRegions(w, h, rail)];
    },
    light: (kind, w, h, exec) => paneLight(kind, w, h, kind === "zij" ? slimRail(exec) : STILE),
    prijs: null,
    slim: { glass: ["mix", "ribbel", "satijn", "helder"], size: SLIM_SIZE, glassY: 0.024, grip: [1.06, 0.36], frame: 0.03, mixed: true, species: ["eik"] },
  },
  {
    id: "massief-13",
    name: "Latten",
    status: "Ontwerp 13, massief eiken",
    text: "Een verfijnde roomdivider van slanke eiken latten met een smalle groef, zonder glas.",
    hasWood: true,
    hasGlass: false,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: (w, h) => slatRegions(w, h),
    prijs: null,
    execs: ["roomdivider"],
    slim: { glass: [], size: { ...SLIM_SIZE, roomdivider: [1800, 2600] }, glassY: 0.024, grip: [1.06, 0.36], frame: 0.03, screen: true, species: ["eik"] },
  },
  {
    // From the drawing the owner supplied (23-12-2026), as a single door with the 42 mm stiles of the other designs.
    id: "massief-14",
    name: "Mik",
    status: "Ontwerp 14, massief walnoot",
    text: "Ribbelglas met een smalle strook aan de greepzijde: een geribbeld paneel en een ingelaten greepvlak.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["greepvlak"],
    regions: (w, h, exec) => mikRegions(w, h, exec),
    light: (kind, w, h, exec) => slimPane(w, h, kind === "zij" ? slimRail(exec) : STILE),
    prijs: null,
    slim: { glass: ["ribbel", "satijn", "rook", "helder"], size: { draaideur: [1000, 2500], taatsdeur: [1000, 2500], schuifdeur: [955, 2475], roomdivider: [2240, 2600] }, glassY: 0.027, grip: [1, 0.25], frame: 0.03, species: ["noten"] },
  },
  {
    // Designs 15 and 16 (23-12-2026): after two photos the owner sent of other makers' doors, worked out in our own construction.
    id: "massief-15",
    name: "Jim",
    status: "Ontwerp 15, massief walnoot",
    text: "Ribbelglas met één dunne regel en een houten greep die doorloopt tot onderaan, getekend met een zijlicht.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: thinRailRegions,
    light: (kind, w, h, exec) => slimPane(w, h, kind === "zij" ? slimRail(exec) : STILE),
    prijs: null,
    slim: { glass: ["ribbel", "satijn", "helder", "grijs", "brons"], size: SLIM_SIZE, sideLight: 400, glassY: 0.027, grip: [0.506, 0.988], longGrip: true, frame: 0.03, species: ["noten"] },
  },
  {
    id: "massief-16",
    name: "Jesse",
    status: "Ontwerp 16, massief walnoot",
    text: "Ribbelglas in vier vakken: een smalle strook over de volle hoogte en twee regels met een verdiept greepvlak.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["greepvlak"],
    regions: stripRegions,
    light: (kind, w, h, exec) => slimPane(w, h, kind === "zij" ? slimRail(exec) : STILE),
    prijs: null,
    slim: { glass: ["ribbel", "satijn", "helder", "grijs", "brons"], size: SLIM_SIZE, glassY: 0.024, grip: [0.86, 0.21], frame: 0.03, species: ["noten"] },
  },
  {
    // Design 19 (23-12-2026): the arched door of the Staalcollectie, in solid wengé (Robbert).
    id: "massief-19",
    name: "Merle",
    status: "Ontwerp 19, massief wengé",
    text: "Een ronde boog met zes vakken helder glas, in massief wengé.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: merleRegions,
    light: merleLight,
    arched: true,
    start: "draaideur",
    execNote: "Als draaideur is Merle zelf rond, met een rond kozijn. Als taatsdeur, schuifdeur of roomdivider, en met een zijlicht of bovenlicht, zit de boog in een recht deurblad.",
    prijs: null,
    slim: { glass: ["helder", "rook", "grijs", "brons", "satijn"], size: SLIM_SIZE, glassY: 0.027, grip: [1.06, 0.36], frame: 0.03, species: ["wenge"] },
  },
  {
    id: "lijn",
    name: "Lijn",
    status: "Voorbeeldontwerp",
    text: "Massief ogend houten blad met één slanke metalen inleg aan de greepzijde.",
    hasWood: true,
    hasGlass: false,
    leafT: 0.042,
    handles: ["greeplijst", "knop", "ingefreesd", "komgreep"],
    regions: (w, h) => [
      { k: "wood", x: 0, y: 0, w, h },
      { k: "inlay", x: w * 0.72, y: 0, w: 0.008, h },
    ],
    light: (kind, w, h) => [
      { k: "wood", x: 0, y: 0, w, h, rail: kind === "boven" },
      ...(kind === "zij" ? [{ k: "inlay", x: w * 0.72, y: 0, w: 0.008, h } as Region] : []),
    ],
    prijs: null,
  },
  {
    id: "venster",
    name: "Venster",
    status: "Voorbeeldontwerp",
    text: "Hout onder, glas boven: een gesloten onderdeel met een lichtvlak op ooghoogte.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.042,
    handles: ["greeplijst", "knop", "komgreep"],
    light: (kind, w, h) => {
      const r = Math.min(0.13, w * 0.22), t = kind === "zij" ? 0.13 : Math.min(0.09, h * 0.2), b = kind === "zij" ? h * 0.46 : t;
      return [
        { k: "wood", x: 0, y: 0, w, h: b, rail: kind === "boven" },
        { k: "wood", x: 0, y: h - t, w, h: t, rail: kind === "boven" },
        { k: "wood", x: 0, y: b, w: r, h: h - t - b },
        { k: "wood", x: w - r, y: b, w: r, h: h - t - b },
        { k: "glass", x: r, y: b, w: w - 2 * r, h: h - t - b },
      ];
    },
    regions: (w, h) => {
      const r = 0.13, b = h * 0.46, t = 0.13;
      return [
        { k: "wood", x: 0, y: 0, w, h: b },
        { k: "wood", x: 0, y: h - t, w, h: t },
        { k: "wood", x: 0, y: b, w: r, h: h - t - b },
        { k: "wood", x: w - r, y: b, w: r, h: h - t - b },
        { k: "glass", x: r, y: b, w: w - 2 * r, h: h - t - b },
      ];
    },
    prijs: null,
  },
  {
    id: "jesse",
    name: "Jesse, staal",
    status: "Staalcollectie (nog te bevestigen)",
    text: getSteelDoor("jesse")?.tagline ?? "Eén vlak helder glas, verder niets.",
    hasWood: false,
    hasGlass: true,
    leafT: 0.032,
    handles: ["greeplijst", "komgreep"],
    regions: (w, h) => {
      const p = 0.035;
      return [
        { k: "metal", x: 0, y: 0, w: p, h },
        { k: "metal", x: w - p, y: 0, w: p, h },
        { k: "metal", x: p, y: 0, w: w - 2 * p, h: p },
        { k: "metal", x: p, y: h - p, w: w - 2 * p, h: p },
        { k: "glass", x: p, y: p, w: w - 2 * p, h: h - 2 * p },
      ];
    },
    prijs: null,
  },
  {
    // The visitor's own division (Robbert, 23-12-2026). designOf() fills in the panes and the thickness.
    id: "atelier",
    name: "Atelier",
    status: "Eigen indeling, massief hout",
    text: "Je deelt de deur zelf in, met per vak je eigen glas, hout of 3D-structuur.",
    hasWood: true,
    hasGlass: false,
    leafT: ATELIER_T.vlak,
    handles: ["houtgreep"],
    regions: (w, h, exec) => slimFrame(w, h, slimRail(exec)),
    prijs: null,
    atelier: true,
    slim: { glass: [], size: SLIM_SIZE, glassY: 0.027, grip: [1.06, 0.36], frame: 0.03, species: ["eik", "noten", "wenge"] },
  },
];
/** The ready-made designs of /configurator. */
export const READY_DESIGNS = DESIGNS.filter((d) => !d.atelier);

export type Option<T extends string = string> = { id: T; name: string; sub?: string; prijs?: Prijs };

export const EXECS: Option<UitvoeringSlug>[] = [
  { id: "taatsdeur", name: "Taatsdeur", sub: "Draait om een verborgen as", prijs: null },
  { id: "draaideur", name: "Draaideur", sub: "Op scharnieren, ook wandvlak", prijs: null },
  { id: "schuifdeur", name: "Schuifdeur", sub: "Glijdt langs een rail", prijs: null },
  { id: "roomdivider", name: "Roomdivider", sub: "Vaste panelen, eventueel met deur", prijs: null },
];

type Limit = { w: [number, number]; h: [number, number]; def: [number, number]; bevestigd: boolean; note?: string };

/**
 * Central, adjustable rules. Sizes in mm. For a door `w`, `h` and `def` are the
 * leaf; the visitor enters the opening and layout() works out the rest. The
 * maximum leaf width of 1000 mm is Robbert's (23-12-2026); the other values are
 * examples, to be confirmed.
 */
export const RULES: Record<UitvoeringSlug, Limit> & {
  roomdividerPanelen: [number, number];
  taatsAs: { fractie: number; min: number; max: number; bevestigd: boolean };
  reliefMetParket: boolean;
  /** Width of a side light and height of a top light. */
  licht: [number, number];
  /** Largest opening, width and height. */
  opening: [number, number];
} = {
  draaideur: { w: [600, 1000], h: [2000, 3000], def: [930, 2315], bevestigd: false },
  taatsdeur: { w: [600, 1000], h: [2000, 3000], def: [930, 2315], bevestigd: false },
  schuifdeur: { w: [600, 1000], h: [2000, 3000], def: [885, 2290], bevestigd: false },
  roomdivider: { w: [1200, 6000], h: [2000, 3200], def: [2700, 2600], bevestigd: false, note: "de breedte is het totaal, van vloer tot plafond" },
  roomdividerPanelen: [2, 6],
  /** Pivot point as a fraction of the leaf width, clamped in metres. */
  taatsAs: { fractie: 0.2, min: 0.1, max: 0.35, bevestigd: false },
  reliefMetParket: false,
  licht: [200, 1000],
  opening: [3000, 3600],
};

export type SpeciesId = "eik" | "noten" | "zebrano" | "essen" | "wenge";
export const SPECIES: Array<Option<SpeciesId> & { rgb: [number, number, number]; stripe: boolean }> = [
  { id: "eik", name: "Eiken", rgb: [166, 136, 101], stripe: false, prijs: null },
  { id: "noten", name: "Amerikaans noten", rgb: [82, 64, 45], stripe: false, prijs: null },
  { id: "zebrano", name: "Zebrano", rgb: [205, 170, 112], stripe: true, prijs: null },
  { id: "essen", name: "Essen", rgb: [214, 194, 158], stripe: false, prijs: null },
  // Only for the solid designs that name it, see speciesFor().
  { id: "wenge", name: "Wengé", rgb: [52, 43, 32], stripe: false, prijs: null },
];

export type FinishId = "naturel" | "wit" | "gerookt" | "zwart";
export const FINISHES: Array<Option<FinishId> & { tint: [number, number, number, number] | null }> = [
  { id: "naturel", name: "Naturel", tint: null, prijs: null },
  { id: "wit", name: "Licht gepigmenteerd", tint: [238, 232, 222, 0.42], prijs: null },
  { id: "gerookt", name: "Gerookt", tint: [78, 54, 36, 0.42], prijs: null },
  { id: "zwart", name: "Zwart gebeitst", tint: [28, 25, 23, 0.82], prijs: null },
];

export type SheenId = "mat" | "zijde";
export const SHEENS: Array<Option<SheenId> & { rough: number }> = [
  { id: "mat", name: "Mat", rough: 0.78 },
  { id: "zijde", name: "Zijdeglans", rough: 0.42 },
];

export type PatternId = "recht" | "spiegel" | "parket";
export const PATTERNS: Option<PatternId>[] = [
  { id: "recht", name: "Doorlopend fineer", sub: "Rechte nerf over het hele blad" },
  { id: "spiegel", name: "Gespiegeld fineer", sub: "Twee bladen gespiegeld in het midden" },
  { id: "parket", name: "Hongaarse punt", sub: "Parketpatroon van smalle delen" },
];

export type GrainId = "v" | "h";
export const GRAINS: Option<GrainId>[] = [
  { id: "v", name: "Verticaal" },
  { id: "h", name: "Horizontaal" },
];

export type ReliefId = "geen" | "lamellen" | "ribbel" | "diagonaal";
export const RELIEFS: Option<ReliefId>[] = [
  { id: "geen", name: "Glad", sub: "Geen bewerking" },
  { id: "lamellen", name: "Lamellen", sub: "Groeven om de 40 mm" },
  { id: "ribbel", name: "Fijne ribbel", sub: "Groeven om de 15 mm" },
  { id: "diagonaal", name: "Diagonaal", sub: "Schuine groeven, 45°" },
];

export type GlassId = "helder" | "blokjes" | "satijn" | "ribbel" | "grijs" | "brons" | "rook" | "mix";
export const GLASS: Array<Option<GlassId> & { c: string; o: number; r: number; bump?: "glas" | "blokjes" }> = [
  { id: "helder", name: "Helder", c: "#dfe8e4", o: 0.14, r: 0.04, prijs: null },
  { id: "satijn", name: "Satijnglas", c: "#eeeeea", o: 0.74, r: 0.85, prijs: null },
  { id: "ribbel", name: "Ribbelglas", c: "#e4ebe7", o: 0.5, r: 0.25, bump: "glas", prijs: null },
  { id: "blokjes", name: "Blokjesglas", c: "#e4ebe7", o: 0.46, r: 0.2, bump: "blokjes", prijs: null },
  { id: "grijs", name: "Grijs getint", c: "#50555a", o: 0.5, r: 0.06, prijs: null },
  { id: "brons", name: "Brons getint", c: "#7d5d40", o: 0.5, r: 0.06, prijs: null },
  { id: "rook", name: "Rookglas", c: "#38332f", o: 0.56, r: 0.05, prijs: null },
  { id: "mix", name: "Gemengd glas", sub: "Ribbel, blokjes en helder", c: "#e4ebe7", o: 0.5, r: 0.25, bump: "glas", prijs: null },
];

export type HandleId = "houtgreep" | "greepvlak" | "greeplijst" | "knop" | "ingefreesd" | "komgreep";
export const HANDLES: Array<Option<HandleId> & { exec: UitvoeringSlug[] }> = [
  { id: "houtgreep", name: "Houten greep", sub: "Massief, in het hout van de deur", exec: ["draaideur", "taatsdeur", "schuifdeur", "roomdivider"] },
  { id: "greepvlak", name: "Ingelaten greepvlak", sub: "Verdiept in het hout, aan beide kanten", exec: ["draaideur", "taatsdeur", "schuifdeur", "roomdivider"] },
  { id: "greeplijst", name: "Greeplijst", sub: "Lange verticale greep", exec: ["draaideur", "taatsdeur", "schuifdeur", "roomdivider"] },
  { id: "knop", name: "Ronde knop", sub: "Klein en rustig", exec: ["draaideur", "taatsdeur", "roomdivider"] },
  { id: "ingefreesd", name: "Ingefreesde greep", sub: "Geen zichtbaar beslag", exec: ["draaideur", "taatsdeur", "schuifdeur", "roomdivider"] },
  { id: "komgreep", name: "Komgreep", sub: "Vlak in het blad", exec: ["schuifdeur"] },
];

export type MetalId = "zwart" | "brons" | "antraciet" | "champagne" | "rvs";
export const METALS: Array<Option<MetalId> & { c: string; m: number; r: number }> = [
  { id: "zwart", name: "Mat zwart", c: "#262626", m: 0.35, r: 0.55 },
  { id: "brons", name: "Warm brons", c: "#7a5636", m: 0.75, r: 0.38 },
  { id: "antraciet", name: "Antraciet", c: "#43474b", m: 0.55, r: 0.45 },
  { id: "champagne", name: "Champagne", c: "#c9b48c", m: 0.8, r: 0.32 },
  { id: "rvs", name: "RVS geborsteld", c: "#b9bcbd", m: 0.9, r: 0.3 },
];

export type FrameId = "smal" | "staal" | "wandvlak" | "geen";
export const FRAMES: Option<FrameId>[] = [
  { id: "smal", name: "Smal kozijn", sub: "In de kleur van de deur" },
  { id: "staal", name: "Stalen omlijsting", sub: "In de beslagkleur" },
  { id: "wandvlak", name: "Wandvlak", sub: "Geen zichtbaar kozijn, verdekte scharnieren" },
  { id: "geen", name: "Zonder kozijn", sub: "De deur draait vrij in de opening" },
];

/**
 * Rooms the door is shown in — presentation only, not part of the product.
 * Built in code (procedural materials and simple furniture); they are meant
 * to be replaced one-to-one by rooms modelled by a 3D artist later
 * (licensed assets only, see CLAUDE.md "Beeld").
 */
export type RoomId = "japandi" | "loft" | "landelijk" | "hal";
export type Room = Option<RoomId> & {
  wall: string;
  wallTex: "stuc" | "beton";
  floor: "planken" | "beton" | "visgraat" | "tegels";
  floorRgb: [number, number, number];
  wainscot?: boolean;
  /** "dag" = daylight through the window, "avond" = warm lamplight. */
  light: "dag" | "avond";
  props: Array<"bank" | "plant" | "kleed" | "hanglamp" | "fauteuil" | "dressoir" | "bankje" | "spiegel" | "vloerlamp">;
};
export const ROOMS: Room[] = [
  { id: "japandi", name: "Japandi", sub: "Warm stucwerk, licht eiken", wall: "#d9cfbf", wallTex: "stuc", floor: "planken", floorRgb: [196, 168, 128], light: "dag", props: ["bank", "plant", "kleed", "hanglamp"] },
  { id: "loft", name: "Loft", sub: "Betonlook en staal", wall: "#a29e97", wallTex: "beton", floor: "beton", floorRgb: [128, 124, 118], light: "dag", props: ["fauteuil", "plant", "kleed", "vloerlamp"] },
  { id: "landelijk", name: "Landelijk", sub: "Lambrisering en visgraat", wall: "#e4ddcf", wallTex: "stuc", floor: "visgraat", floorRgb: [150, 112, 74], wainscot: true, light: "avond", props: ["dressoir", "spiegel", "hanglamp", "kleed"] },
  { id: "hal", name: "Hal", sub: "Natuursteen en rust", wall: "#ebe7df", wallTex: "stuc", floor: "tegels", floorRgb: [214, 202, 182], light: "dag", props: ["bankje", "plant", "spiegel"] },
];

/**
 * Photo rooms: the door is rendered into the empty opening of a photo, from
 * the photo's fixed viewpoint (no orbiting). Calibration in image pixels
 * (864 × 1152): the front edge of the opening (x0, y0)–(x1, y1), the
 * vanishing point (vx, vy) and an assumed real opening height `openH` in
 * metres; `fov` is the assumed vertical field of view of the photo. Measured
 * by eye on 13-12-2026 — adjust here if a door sits a few pixels off.
 *
 * SOURCE: made by the owner themselves (confirmed 14-12-2026), so they may be
 * used. Atmosphere images only, never presented as real projects — docs/beelden.md.
 */
export type PhotoRoomId = "beton" | "landhuis" | "herenhuis" | "keuken" | "breed" | "vrij";
export type PhotoRoom = {
  id: PhotoRoomId;
  name: string;
  sub: string;
  src: string;
  w: number;
  h: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  vx: number;
  vy: number;
  openH: number;
  fov: number;
  /** Light comes from the back (windows behind the opening) or the side. */
  light: "tegenlicht" | "zijlicht";
  /** What the photo is for: a door in an ordinary or a wide opening, or a divider standing free against a wall. */
  use?: "breed" | "vrij";
  /** Free-standing: the camera of the render, in metres; the divider starts at the wall (x = 0) and runs along x. */
  cam?: { pos: [number, number, number]; look: [number, number, number]; fov: number };
};
export const PHOTO_ROOMS: PhotoRoom[] = [
  { id: "beton", name: "Gietvloer", sub: "Stuc en gietvloer, tuin achter", src: "/images/configurator/beton.jpg", w: 864, h: 1152, x0: 240, y0: 198, x1: 630, y1: 1001, vx: 432, vy: 640, openH: 2.6, fov: 58, light: "tegenlicht" },
  { id: "landhuis", name: "Landhuis", sub: "Eiken balken en brede planken", src: "/images/configurator/landhuis.jpg", w: 864, h: 1152, x0: 247, y0: 218, x1: 612, y1: 1046, vx: 430, vy: 600, openH: 2.45, fov: 58, light: "tegenlicht" },
  { id: "herenhuis", name: "Herenhuis", sub: "Visgraat en hoge ramen", src: "/images/configurator/herenhuis.jpg", w: 864, h: 1152, x0: 252, y0: 252, x1: 609, y1: 983, vx: 440, vy: 590, openH: 2.5, fov: 58, light: "zijlicht" },
  // Rendered for the configurator (Blender, 23-12-2026): a wide opening, and a free space for a room divider.
  { id: "breed", name: "Brede opening", sub: "Leemstuc en eiken vloer, tuin achter", src: "/images/configurator/breed.jpg", w: 1500, h: 1280, x0: 336, y0: 226, x1: 1164, y1: 1126, vx: 750, vy: 640, openH: 2.5, fov: 58, light: "tegenlicht", use: "breed" },
  { id: "vrij", name: "Vrije ruimte", sub: "Vrij in de ruimte, tegen de wand", src: "/images/configurator/vrij.jpg", w: 1500, h: 1280, x0: 100, y0: 60, x1: 1200, y1: 1200, vx: 750, vy: 640, openH: 2.6, fov: 46, light: "zijlicht", use: "vrij", cam: { pos: [3.3, 1.4, 5.2], look: [1.9, 1.22, 0], fov: 46 } },
  { id: "keuken", name: "Keuken", sub: "Smalle doorgang, gietvloer", src: "/images/configurator/keuken.jpg", w: 864, h: 1152, x0: 428, y0: 248, x1: 662, y1: 944, vx: 480, vy: 560, openH: 2.6, fov: 58, light: "zijlicht" },
];
export const getPhotoRoom = (id: string) => PHOTO_ROOMS.find((r) => r.id === id) ?? null;

/** Openings from this width (mm) are shown in the photo with the wide opening. */
const WIDE_FROM = 1600;
/** Longest room divider (mm) that fits in the picture of the free space. */
const FREE_MAX = 4300;
/** Photo rooms that suit the uitvoering and the size of the opening. */
export const photoRoomsFor = (s: Pick<ConfigState, "exec" | "width">) =>
  PHOTO_ROOMS.filter((r) => (s.exec === "roomdivider" ? r.use === "vrij" && s.width <= FREE_MAX : r.use === (s.width >= WIDE_FROM ? "breed" : undefined)));
function roomFor(s: ConfigState): ConfigState["room"] {
  return (ROOMS.find((r) => r.id === s.room) ?? photoRoomsFor(s).find((r) => r.id === s.room) ?? photoRoomsFor(s)[0] ?? ROOMS[0]).id;
}

/**
 * The photo with its opening at the visitor's size: the height sets the scale,
 * the part of the photo inside the opening becomes wider or narrower and the
 * walls beside it move along.
 */
export function fitPhoto(p: PhotoRoom, widthMm: number, heightMm: number): PhotoRoom {
  const mid = Math.round(((p.y1 - p.y0) * widthMm) / heightMm), k = mid / (p.x1 - p.x0);
  return { ...p, openH: heightMm / 1000, x1: p.x0 + mid, w: p.w + mid - (p.x1 - p.x0), vx: p.x0 + (p.vx - p.x0) * k };
}

export const PRICING: { enabled: boolean; currency: "EUR"; calc: (s: ConfigState) => Prijs } = {
  enabled: false,
  currency: "EUR",
  calc: () => null,
};

/** Open points shown at the overview of /atelier. */
export const ATELIER_QUESTIONS = [
  "Bij elke eigen indeling rekenen we de constructie na, ook het gewicht en de draaipunten.",
  "Kleinste maat van een vak, breedte van de roeden en het grootste aantal vakken (nu voorbeeldwaarden).",
  "Het assortiment glassoorten. Er komen nog soorten bij.",
  "De deurdikte van 68 mm bij een 3D-structuur.",
  "Zijlicht en bovenlicht: maten en bevestiging bepalen we per opening.",
];

export const OPEN_QUESTIONS = [
  "Bo, Blokjesglas en Guus: de constructie wordt nog nagerekend en de maten meten we in.",
  "Lucas, Mees, Latten, Mik, Jim, Jesse en Merle: ook hier worden constructie en maten nog bevestigd.",
  "Lijn en Venster zijn voorbeeldontwerpen.",
  "Zijlicht en bovenlicht: maten en bevestiging bepalen we per opening.",
  "Kleinste maten en grootste hoogte (nu voorbeeldwaarden). Een deurblad is maximaal 1000 mm breed.",
  "Assortiment houtsoorten, afwerkingen, glassoorten, grepen en kleuren.",
  "Mag reliëf samen met het parketpatroon? Nu uitgezet.",
  "Plek van het taatspunt (nu 20% van de breedte, tussen 100 en 350 mm).",
  "Roomdivider: maximaal aantal panelen en welk deurdeel mogelijk is.",
  "Wandvlak alleen bij draaideuren of ook bij taatsdeuren?",
];

export type StepId = "ontwerp" | "indeling" | "uitvoering" | "maten" | "materiaal" | "glas" | "beslag" | "overzicht";

export type ConfigState = {
  step: StepId;
  /** A photo room (default) or one of the 3D rooms. */
  room: RoomId | PhotoRoomId;
  design: string;
  exec: UitvoeringSlug;
  hinge: "links" | "rechts";
  pivot: "links" | "rechts";
  slide: "links" | "rechts";
  mount: "op" | "in";
  panels: number;
  dDoor: "geen" | "taats";
  dPos: "links" | "midden" | "rechts";
  /** The opening in the wall, in mm; for a room divider its total size. */
  width: number;
  height: number;
  species: SpeciesId;
  finish: FinishId;
  sheen: SheenId;
  pattern: PatternId;
  grain: GrainId;
  relief: ReliefId;
  glass: GlassId;
  handle: HandleId;
  metal: MetalId;
  frame: FrameId;
  /** Side light(s) next to the door and a top light above it, in the style of the door. */
  side: "geen" | "links" | "rechts" | "beide";
  top: "geen" | "boven";
  /** Chosen leaf size next to a side light or under a top light; 0 = worked out by layout(). */
  leafW: number;
  leafH: number;
  /** Atelier: the panes of the door, the side light and the top light (encodeAtelier()); empty for the other designs. */
  panes: string;
};

export const DEFAULT_STATE: ConfigState = {
  step: "ontwerp", room: "beton", design: "walnoot-03", exec: "taatsdeur", hinge: "links", pivot: "links",
  slide: "links", mount: "op", panels: 3, dDoor: "geen", dPos: "midden", width: 942, height: 2334, species: "noten",
  finish: "naturel", sheen: "mat", pattern: "recht", grain: "v", relief: "geen", glass: "ribbel", handle: "houtgreep",
  metal: "zwart", frame: "geen", side: "geen", top: "geen", leafW: 0, leafH: 0, panes: "",
};

export const STEPS: Array<{ id: StepId; t: string; when?: (s: ConfigState) => boolean }> = [
  { id: "ontwerp", t: "Ontwerp", when: (s) => !getDesign(s.design).atelier },
  { id: "indeling", t: "Indeling en vakken", when: (s) => !!getDesign(s.design).atelier },
  { id: "uitvoering", t: "Uitvoering en opstelling" },
  { id: "maten", t: "Opening en indeling" },
  { id: "materiaal", t: "Materialen en afwerking" },
  { id: "glas", t: "Glas", when: (s) => getDesign(s.design).hasGlass },
  { id: "beslag", t: "Beslag en details" },
  { id: "overzicht", t: "Overzicht en aanvraag" },
];

export function byId<T extends { id: string }>(list: readonly T[], id: string): T {
  return list.find((o) => o.id === id) ?? list[0];
}
export const getDesign = (id: string) => byId(DESIGNS, id);
export const visibleSteps = (s: ConfigState) => STEPS.filter((st) => !st.when || st.when(s));

/** Side a leaf hangs or slides on; on the right the leaf is drawn mirrored. */
export const movesTo = (s: ConfigState) => (s.exec === "draaideur" ? s.hinge : s.exec === "taatsdeur" ? s.pivot : s.slide);

/** The design as this visitor has it: for Atelier with his own panes, and a thicker leaf when one of them has a 3D structure. */
export function designOf(s: ConfigState): Design {
  const d = getDesign(s.design);
  if (!d.atelier) return d;
  const a = parseAtelier(s.panes), T = hasDepth(a) ? ATELIER_T.diep : ATELIER_T.vlak;
  // The panes are stored as the visitor sees them, so undo the mirroring of the leaf or of a side light on the left.
  const part = (list: Pane[], w: number, h: number, rail: number, mirrored: boolean) => [
    ...slimFrame(w, h, rail), ...atelierRegions(mirrored ? mirrorPanes(list) : list, STILE, rail, { w: w - 2 * STILE, h: h - 2 * rail }, a.bar, T),
  ];
  return {
    ...d,
    leafT: T,
    slim: { ...d.slim!, glassY: T / 2 },
    regions: (w, h, exec) => part(a.deur, w, h, slimRail(exec), exec !== "roomdivider" && movesTo(s) === "rechts"),
    light: (kind, w, h, exec) => (kind === "zij" ? part(a.zij, w, h, slimRail(exec), s.side === "links") : part(a.boven, w, h, STILE, false)),
  };
}

/** Atelier: size of a part and of the area inside its frame, in metres. Null when this door does not have that part. */
export function partSize(s: ConfigState, part: PartId): { w: number; h: number; x: number; y: number; clear: Clear } | null {
  const rail = slimRail(s.exec), box = (w: number, h: number, low: number, high: number) => ({ w, h, x: STILE, y: low, clear: { w: w - 2 * STILE, h: h - low - high } });
  if (s.exec === "roomdivider") {
    const gap = SLIM_DIVIDER.gap;
    return part === "deur" ? box((s.width / 1000 - (s.panels - 1) * gap) / s.panels, s.height / 1000, STILE, STILE) : null;
  }
  const q = layout(s), seam = 0.004;
  if (part === "deur") return box(q.leafW / 1000, q.leafH / 1000, rail, rail);
  if (part === "zij") return s.side === "geen" ? null : box((q.left || q.right) / 1000 - seam, q.leafH / 1000, rail, rail);
  // See lightRegions(): over a pivot door the lower rail of the top light is higher.
  return s.top === "geen" ? null : box((q.left + q.leafW + q.right) / 1000, q.top / 1000 - seam, rail, STILE);
}

/** What the opening is larger than the leaf (plus side light, plus top light), in mm — the same values as the drawing tool in /admin. */
export function allowance(s: Pick<ConfigState, "design" | "exec" | "frame" | "mount">): [number, number] {
  if (s.exec === "roomdivider") return [0, 0];
  // A sliding leaf in front of the wall overlaps the opening; in the wall it stays partly in its pocket.
  if (s.exec === "schuifdeur") return s.mount === "in" ? [-20, 12] : [-45, -25];
  if (s.frame === "geen") return [12, 19];
  const j = s.frame === "wandvlak" ? 4 : (getDesign(s.design).slim?.frame ?? 0.04) * 1000;
  return [20 + 2 * j + 6, 10 + j + 11];
}

/** Starting size in mm of a design in an uitvoering: the opening its drawn leaf needs, with its side light if it has one. */
export function defaultSize(design: string, exec: UitvoeringSlug): [number, number] {
  const { slim } = getDesign(design), [w, h] = slim?.size[exec] ?? RULES[exec].def;
  if (exec === "roomdivider") return [w, h];
  const side = slim?.sideLight ?? 0;
  if (exec === "schuifdeur") return [w + side, h];
  const [a, b] = allowance({ design, exec, frame: slim && exec === "taatsdeur" ? "geen" : "smal", mount: "op" });
  return [w + a + side, h + b];
}

/** The side light a design is drawn with; goes with its defaultSize(). */
export function drawnLight(s: ConfigState): Partial<ConfigState> {
  const { slim } = getDesign(s.design);
  if (!slim?.sideLight || s.exec === "roomdivider") return { side: "geen", leafW: 0 };
  return { side: freeSide(s), leafW: s.exec === "schuifdeur" ? slim.size.schuifdeur[0] - allowance(s)[0] : slim.size[s.exec][0] };
}

/** What a design brings along when it is chosen: its own wood and glass. */
export function designDefaults(id: string): Partial<ConfigState> {
  const { slim } = getDesign(id);
  if (!slim) return { species: "eik", glass: "helder" };
  return { species: slim.species[0], glass: slim.glass[0] ?? "helder" };
}

export const glassFor = (d: Design) =>
  d.slim ? d.slim.glass.map((id) => byId(GLASS, id)) : GLASS.filter((g) => !["blokjes", "rook", "mix"].includes(g.id));

/** Species a visitor can choose for a design. */
export const speciesFor = (d: Design) =>
  d.slim ? d.slim.species.map((id) => byId(SPECIES, id)) : SPECIES.filter((x) => x.id !== "wenge");

export const execsFor = (d: Design) => (d.execs ? EXECS.filter((e) => d.execs!.includes(e.id)) : EXECS);

export function framesFor(s: ConfigState) {
  if (!getDesign(s.design).slim) return FRAMES.filter((f) => f.id !== "geen");
  return FRAMES.filter((f) => f.id === (s.exec === "taatsdeur" ? "geen" : "smal"));
}

export type Layout = {
  /** The door leaf, in mm. */
  leafW: number;
  leafH: number;
  /** Width of the side light on each side and height of the top light; 0 = none. */
  left: number;
  right: number;
  top: number;
  /** The opening is wider or higher than one leaf can be, so it cannot do without. */
  needSide: boolean;
  needBoth: boolean;
  needTop: boolean;
  /** Room for one side light, for two, for a top light. */
  canSide: boolean;
  canBoth: boolean;
  canTop: boolean;
  /** Range of the leaf next to the chosen side light(s) and under the top light. */
  rangeW: [number, number];
  rangeH: [number, number];
};

/** Divide the opening: one leaf of at most 1000 mm, the rest in side lights and a top light. */
export function layout(s: ConfigState): Layout {
  const R = RULES[s.exec], [min, max] = RULES.licht, [a, b] = allowance(s), W = s.width - a, H = s.height - b;
  const n = s.side === "geen" ? 0 : s.side === "beide" ? 2 : 1, up = s.top === "boven";
  const rangeW: [number, number] = n ? [Math.max(R.w[0], W - n * max), Math.min(R.w[1], W - n * min)] : [W, W];
  const rangeH: [number, number] = up ? [Math.max(R.h[0], H - max), Math.min(R.h[1], H - min)] : [H, H];
  const fit = (v: number, auto: number, [lo, hi]: [number, number]) => Math.max(lo, Math.min(hi, v || auto));
  const leafW = fit(s.leafW, rangeW[1], rangeW), leafH = fit(s.leafH, defaultSize(s.design, s.exec)[1] - allowance(s)[1], rangeH);
  const each = n ? (W - leafW) / n : 0;
  return {
    leafW, leafH, left: s.side === "links" || s.side === "beide" ? each : 0, right: s.side === "rechts" || s.side === "beide" ? each : 0,
    top: H - leafH, needSide: W > R.w[1], needBoth: W > R.w[1] + max, needTop: H > R.h[1],
    canSide: W - min >= R.w[0], canBoth: W - 2 * min >= R.w[0] && s.mount !== "in", canTop: H - min >= R.h[0], rangeW, rangeH,
  };
}

/** Side on which a side light goes first: away from the hinge or pivot, or where a sliding door does not go. */
export function freeSide(s: ConfigState): "links" | "rechts" {
  return movesTo(s) === "links" ? "rechts" : "links";
}

/** The parts of a side light or top light, in the style of the design. */
export function lightRegions(d: Design, kind: "zij" | "boven", w: number, h: number, exec: UitvoeringSlug): Region[] {
  const make = (height: number) => (d.light ? d.light(kind, w, height, exec) : d.regions(w, height, kind === "boven" ? undefined : exec));
  // Over a pivot door the lower rail is 65 mm as well: the upper pivot sits in it.
  const extra = kind === "boven" && d.slim ? slimRail(exec) - STILE : 0;
  return extra ? make(h - extra).map((r) => (r.y === 0 ? { ...r, h: r.h + extra } : shifted(r, 0, extra))) : make(h);
}

/** The leaf and its frame have a round top: only as a hinged door without a side light or top light. A round leaf on a pivot, 70 mm from its edge, would turn into the wall. */
export const isArched = (s: Pick<ConfigState, "design" | "exec" | "side" | "top">) =>
  !!getDesign(s.design).arched && s.exec === "draaideur" && s.side === "geen" && s.top === "geen";

/** Range for the number of divider panels; free-standing panels keep a workable width. */
export function panelRange(s: ConfigState): [number, number] {
  const [min, max] = RULES.roomdividerPanelen;
  if (s.exec !== "roomdivider" || !getDesign(s.design).slim) return [min, max];
  if (getDesign(s.design).slim!.screen) return [1, 1];
  const { gap, minPanel } = SLIM_DIVIDER;
  return [min, Math.max(min, Math.min(max, Math.floor((s.width / 1000 + gap) / (minPanel + gap))))];
}

/** Range of the opening (or of a whole room divider), in mm. */
export function limits(s: ConfigState): { w: [number, number]; h: [number, number] } {
  const r = RULES[s.exec];
  if (s.exec === "roomdivider") return { w: r.w, h: r.h };
  const [a, b] = allowance(s), up = (v: number) => Math.ceil(v / 10) * 10, lights = s.mount === "in" ? 1 : 2;
  return {
    w: [up(r.w[0] + a), Math.min(RULES.opening[0], Math.floor((r.w[1] + lights * RULES.licht[1] + a) / 10) * 10)],
    h: [up(r.h[0] + b), RULES.opening[1]],
  };
}

export function handlesFor(s: ConfigState) {
  const d = getDesign(s.design);
  return HANDLES.filter((h) => h.exec.includes(s.exec) && d.handles.includes(h.id));
}

const clamp = (v: number, [a, b]: [number, number]) => Math.min(b, Math.max(a, Math.round(v)));

/** Bring a (possibly partial or outdated) state back within the rules. */
export function normalize(input: Partial<ConfigState>): ConfigState {
  const s: ConfigState = { ...DEFAULT_STATE, ...input };
  const pick = <T extends { id: string }>(list: readonly T[], v: string, fb: string) => (list.some((o) => o.id === v) ? v : fb);
  s.design = pick(DESIGNS, s.design, DESIGNS[0].id);
  s.exec = pick(EXECS, s.exec, "taatsdeur") as UitvoeringSlug;
  const allowed = execsFor(getDesign(s.design));
  if (!allowed.some((e) => e.id === s.exec)) {
    // The size belonged to another uitvoering: start at the drawn one.
    s.exec = allowed[0].id;
    [s.width, s.height] = defaultSize(s.design, s.exec);
  }
  s.panes = getDesign(s.design).atelier ? encodeAtelier(parseAtelier(s.panes)) : "";
  s.species = pick(SPECIES, s.species, "eik") as SpeciesId;
  s.finish = pick(FINISHES, s.finish, "naturel") as FinishId;
  s.metal = pick(METALS, s.metal, "zwart") as MetalId;
  const { slim } = getDesign(s.design);
  if (slim) {
    // Solid wood: no veneer patterns or relief, sliding in front of the wall, divider panels fixed.
    if (!slim.species.includes(s.species)) s.species = slim.species[0];
    Object.assign(s, { pattern: "recht", grain: "v", relief: "geen", mount: "op", dDoor: "geen" });
  }
  const gl = glassFor(getDesign(s.design));
  if (!gl.some((g) => g.id === s.glass)) s.glass = gl[0]?.id ?? "helder";
  const fr = framesFor(s);
  if (!fr.some((f) => f.id === s.frame)) s.frame = fr[0].id;
  // The opening, after wood, mounting and frame: those decide what fits in it.
  const L = limits(s);
  s.width = clamp(Number(s.width) || L.w[0], L.w);
  s.height = clamp(Number(s.height) || L.h[0], L.h);
  s.panels = clamp(Number(s.panels) || RULES.roomdividerPanelen[0], panelRange(s));
  s.leafW = Math.max(0, Math.round(Number(s.leafW)) || 0);
  s.leafH = Math.max(0, Math.round(Number(s.leafH)) || 0);
  if (!["links", "rechts", "beide"].includes(s.side)) s.side = "geen";
  if (s.exec === "roomdivider") Object.assign(s, { side: "geen", top: "geen", leafW: 0, leafH: 0 });
  else {
    const q = layout(s), free = freeSide(s);
    if (q.needBoth) s.side = "beide";
    else if (q.needSide && s.side === "geen") s.side = free;
    if (s.side === "beide" && !q.canBoth) s.side = free;
    if (s.side !== "geen" && !q.canSide) s.side = "geen";
    // A door that slides into the wall needs that side for itself.
    if (s.mount === "in" && s.exec === "schuifdeur" && s.side !== "geen") s.side = free;
    s.top = q.needTop || (s.top === "boven" && q.canTop) ? "boven" : "geen";
    if (s.side === "geen") s.leafW = 0;
    if (s.top === "geen") s.leafH = 0;
  }
  s.room = roomFor(s);
  const hs = handlesFor(s);
  if (!hs.some((h) => h.id === s.handle)) s.handle = hs[0].id;
  if (s.pattern === "parket" && !RULES.reliefMetParket) s.relief = "geen";
  if (!visibleSteps(s).some((st) => st.id === s.step)) s.step = "beslag";
  return s;
}

export const nameOf = <T extends { id: string; name: string }>(list: readonly T[], id: string) => byId(list, id).name;

/** "Massief walnoot" for the solid designs, the species name for the others. */
export const woodName = (s: ConfigState) =>
  getDesign(s.design).slim ? (s.species === "noten" ? "Massief walnoot" : `Massief ${nameOf(SPECIES, s.species).toLowerCase()}`) : nameOf(SPECIES, s.species);

/** The slim designs hide their steel: only the hinges of a hinged door are visible metal. */
export const showsMetal = (s: ConfigState) => !getDesign(s.design).slim || s.exec === "draaideur";

/** "Ribbelglas, liggend" — what is in a pane. */
export function fillName(p: Pick<Pane, "fill" | "dir">): string {
  const name = isWoodFill(p.fill) ? byId(WOOD_FILLS, p.fill).name : nameOf(GLASS, p.fill), glass = isWoodFill(p.fill) || /glas$/i.test(name) ? name : `${name} glas`;
  return hasDirection(p.fill) ? `${glass}, ${p.dir === "v" ? "staand" : "liggend"}` : glass;
}
/** Atelier: every pane with its fill and clear size, per part. */
function paneRows(s: ConfigState): Array<[string, string]> {
  const a = parseAtelier(s.panes), parts: Array<[PartId, string]> = [["deur", ""], ["zij", "Zijlicht, "], ["boven", "Bovenlicht, "]];
  return [
    ["Deurdikte", `${Math.round(designOf(s).leafT * 1000)} mm${hasDepth(a) ? ", door de 3D-structuur" : ""}`],
    ["Roeden", `${a.bar} mm breed`],
    ...parts.flatMap(([part, label]) => {
      const q = partSize(s, part);
      return !q ? [] : a[part].map((p, i): [string, string] => {
        const c = clearRect(p, q.clear, a.bar);
        return [label ? `${label}vak ${letter(i)}` : `Vak ${letter(i)}`, `${fillName(p)}, ${Math.round(c.w * 1000)} × ${Math.round(c.h * 1000)} mm`];
      });
    }),
  ];
}

/** The configuration as label/value rows — overview, summary and the e-mail. */
export function summaryRows(s: ConfigState): Array<[string, string]> {
  const d = getDesign(s.design);
  const r: Array<[string, string]> = [["Ontwerp", d.name], ["Uitvoering", nameOf(EXECS, s.exec)]];
  if (s.exec === "roomdivider") {
    if (d.slim?.screen) r.push(["Opstelling", "Eén doorlopend scherm"]);
    else r.push(["Opstelling", `${s.panels} panelen${s.dDoor !== "geen" ? `, taatsdeur ${s.dPos}` : ", alleen vast"}`]);
  } else {
    let o = "Enkele deur";
    if (s.exec === "draaideur") o += `, scharnieren ${s.hinge}`;
    if (s.exec === "taatsdeur") o += `, taatspunt ${s.pivot}`;
    if (s.exec === "schuifdeur") o += `, opent naar ${s.slide}${s.mount === "in" ? ", in de wand" : ", voor de wand"}`;
    r.push(["Opstelling", o]);
  }
  if (s.exec === "roomdivider") r.push(["Maat", `${s.width} × ${s.height} mm`]);
  else {
    const q = layout(s), mm = (v: number) => String(Math.round(v));
    r.push(["Opening", `${s.width} × ${s.height} mm`], ["Deurblad", `${mm(q.leafW)} × ${mm(q.leafH)} mm`]);
    if (s.side !== "geen") r.push(["Zijlicht", s.side === "beide" ? `Links en rechts, elk ${mm(q.left)} mm breed` : `${s.side === "links" ? "Links" : "Rechts"}, ${mm(q.left || q.right)} mm breed`]);
    if (s.top !== "geen") r.push(["Bovenlicht", `${mm(q.top)} mm hoog`]);
  }
  if (d.atelier) r.push(...paneRows(s));
  if (d.hasWood) {
    r.push(["Houtsoort", woodName(s)]);
    r.push(["Afwerking", `${nameOf(FINISHES, s.finish)}, ${nameOf(SHEENS, s.sheen).toLowerCase()}`]);
    if (!d.slim) r.push(["Patroon", `${nameOf(PATTERNS, s.pattern)}, ${nameOf(GRAINS, s.grain).toLowerCase()}`]);
    if (s.relief !== "geen") r.push(["Reliëf", nameOf(RELIEFS, s.relief)]);
  }
  if (d.hasGlass) r.push(["Glas", nameOf(GLASS, s.glass)]);
  if (!d.slim || s.exec !== "roomdivider") r.push(["Greep", nameOf(HANDLES, s.handle)]);
  if (showsMetal(s)) r.push([d.hasWood ? "Beslagkleur" : "Profiel en beslag", nameOf(METALS, s.metal)]);
  if (s.exec === "draaideur" || s.exec === "taatsdeur") r.push(["Kozijn", nameOf(FRAMES, s.frame)]);
  return r;
}

/** Short, stable code for a configuration, so we can refer to it on the phone. */
export function configCode(s: ConfigState): string {
  const str = JSON.stringify(summaryRows(s));
  let h = 5381;
  for (const c of str) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  return "ZB-" + h.toString(36).toUpperCase().slice(0, 6).padStart(6, "0");
}

/** Keys stored in the shareable URL (?c=…), in a fixed order. */
const URL_KEYS: Array<keyof ConfigState> = [
  "design", "exec", "hinge", "pivot", "slide", "mount", "panels", "dDoor", "dPos", "width", "height",
  "species", "finish", "sheen", "pattern", "grain", "relief", "glass", "handle", "metal", "frame", "room", "side", "top", "leafW", "leafH",
];
/** Links shared before 23-12-2026: with a double door, the size of the leaf, and up to 22-12-2026 without the last key. */
const OLD_KEYS = [
  "design", "exec", "leaves", "hinge", "pivot", "slide", "mount", "panels", "dDoor", "dPos", "width", "height",
  "species", "finish", "sheen", "pattern", "grain", "relief", "glass", "handle", "metal", "frame", "room", "side",
];
/** Helder went into Bo (23-12-2026). */
export const OLD_DESIGNS: Record<string, string> = { "slank-10": "walnoot-03" };
const NUMBERS = ["leaves", "panels", "width", "height", "leafW", "leafH"];
export function encodeState(s: ConfigState): string {
  // Only an Atelier link has the panes behind it, so the other links stay as they were.
  return URL_KEYS.map((k) => String(s[k])).join("~") + (s.panes ? `~${s.panes}` : "");
}
export function decodeState(v: string | null | undefined): Partial<ConfigState> | null {
  if (!v) return null;
  const parts = v.split("~"), old = parts.length === OLD_KEYS.length || parts.length === OLD_KEYS.length - 1;
  const own = parts.length === URL_KEYS.length + 1 ? parts.pop() : "";
  if (!old && parts.length !== URL_KEYS.length) return null;
  const out = Object.fromEntries((old ? OLD_KEYS : URL_KEYS).slice(0, parts.length).map((k, i) => [k, NUMBERS.includes(k) ? Number(parts[i]) : parts[i]]));
  out.design = OLD_DESIGNS[out.design] ?? out.design;
  if (!old) return { ...out, panes: own } as Partial<ConfigState>;
  const { leaves, side, ...rest } = out, s = { ...DEFAULT_STATE, ...rest } as ConfigState;
  if (s.exec === "draaideur" || s.exec === "taatsdeur") {
    // The size was the leaf: turn it into the opening, with a side light where a fixed panel stood.
    const [a, b] = allowance(s), leaf = Math.min(RULES[s.exec].w[1], s.width / (leaves === 2 ? 2 : 1));
    s.width = leaf * (side === "vast" ? 2 : 1) + a;
    s.height += b;
    if (side === "vast") s.side = freeSide(s);
  } else if (s.exec === "schuifdeur" && leaves === 2) s.width /= 2;
  return s;
}

/** Atelier has its own page. */
export const configPath = (design: string) => (getDesign(design).atelier ? "/atelier" : "/configurator");

/** Link that opens the configurator with these choices filled in (e.g. from a door or design page). */
export function configuratorHref(p: Partial<ConfigState> = {}): string {
  const design = p.design ?? DEFAULT_STATE.design, exec = p.exec ?? getDesign(design).start ?? DEFAULT_STATE.exec;
  // Without a size, start at the default size of this design in this uitvoering.
  const [width, height] = defaultSize(design, exec);
  return `${configPath(design)}?c=${encodeState(normalize({ ...designDefaults(design), width, height, ...(p.width ? {} : drawnLight({ ...DEFAULT_STATE, ...p, design, exec })), ...p, exec }))}`;
}
export const inConfigurator = (designId: string) => DESIGNS.some((d) => d.id === designId);

/** What /atelier opens with: the shared division, or the drawn starting point. */
export function atelierStart(c?: string): Partial<ConfigState> {
  const shared = decodeState(c);
  if (shared?.design === "atelier") return { ...shared, step: "indeling" };
  const [width, height] = defaultSize("atelier", DEFAULT_STATE.exec);
  return { ...designDefaults("atelier"), design: "atelier", step: "indeling", width, height };
}

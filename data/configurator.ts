import { getGlassDoor } from "@/data/glasdeuren";
import type { UitvoeringSlug } from "@/data/uitvoeringen";

/**
 * Door configurator (/configurator) — every choice, rule and room in one place.
 *
 * The slim designs 02, 03, 05 and 10 to 14 (December 2026) are Robbert's own:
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
export type RegionKind = "wood" | "glass" | "metal" | "inlay" | "rod";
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
  regions: (w: number, h: number, exec?: UitvoeringSlug) => Region[];
  prijs: Prijs;
  /** Only offered in these uitvoeringen; leave out for all four. */
  execs?: UitvoeringSlug[];
  /** Slim solid-wood construction: fixed wood, own frame, wooden rail cover, free-standing panels. */
  slim?: {
    /** Glass types this design is offered in; the first is the drawn one. */
    glass: GlassId[];
    /** Drawn size per uitvoering, in mm. */
    size: Record<UitvoeringSlug, [number, number]>;
    /** Drawn with a fixed panel next to a hinged or pivot door. */
    sidePanel?: boolean;
    /** Depth of the glass, behind the front face, in metres. */
    glassY: number;
    /** Centre height and length of the wooden grip, in metres. */
    grip: [number, number];
    /** Flat grip with round corners, reaching over the glass, instead of the narrow one with a groove. */
    flatGrip?: boolean;
    /** Visible width of the door frame, in metres; a wider one is stepped. */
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

/** Lucas: three by four panes, bars of 22 mm on both sides of one sheet of glass. */
function gridBars(w: number, h: number, rail: number): Region[] {
  const b = 0.022, t = 0.048, iw = w - 2 * STILE, ih = h - 2 * rail;
  const xs = [1, 2].map((i) => STILE + (iw * i) / 3), out: Region[] = [];
  for (const x of xs) out.push({ k: "wood", x: x - b / 2, y: rail, w: b, h: ih, t });
  const cut = [STILE, xs[0] - b / 2, xs[0] + b / 2, xs[1] - b / 2, xs[1] + b / 2, w - STILE];
  for (const i of [1, 2, 3])
    for (const j of [0, 2, 4]) out.push({ k: "wood", x: cut[j], y: rail + (ih * i) / 4 - b / 2, w: cut[j + 1] - cut[j], h: b, rail: true, t });
  return out;
}

/** Vlakken: panes as fractions of the glazed area (left, right, bottom, top), with 32 mm bars in between. */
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

/** Mik: 20 mm stiles; a 110 mm strip on the handle side with a ribbed panel, a recessed grip of 290 mm and glass above it. */
function mikRegions(w: number, h: number): Region[] {
  const st = 0.02, strip = 0.11, low = 0.03, top = 0.05, ribbed = 0.825, grip = 0.25;
  const m = w - 2 * st - strip, x = m + st, y1 = low + ribbed, y2 = y1 + st + grip, rib = strip / 10, groove = 0.004;
  const ribs = Array.from({ length: 10 }, (_, i): Region => ({ k: "wood", x: x + i * rib + groove / 2, y: low, w: rib - groove, h: ribbed, t: 0.042 }));
  return [
    { k: "wood", x: 0, y: 0, w: st, h },
    { k: "wood", x: w - st, y: 0, w: st, h },
    { k: "wood", x: st, y: 0, w: w - 2 * st, h: low, rail: true },
    { k: "wood", x: st, y: h - top, w: w - 2 * st, h: top, rail: true },
    { k: "wood", x: m, y: low, w: st, h: h - low - top },
    { k: "wood", x, y: low, w: strip, h: ribbed, t: 0.03 },
    ...ribs,
    { k: "wood", x, y: y1, w: strip, h: st, rail: true },
    { k: "wood", x, y: y1 + st, w: strip, h: grip, t: 0.022 },
    { k: "wood", x, y: y2, w: strip, h: st, rail: true },
    { k: "glass", x: st, y: low, w: m - st, h: h - low - top },
    { k: "glass", x, y: y2 + st, w: strip, h: h - top - y2 - st },
  ];
}

/** Three panels of 600 mm with 220 mm in between. */
export const SLIM_DIVIDER = { gap: 0.22, minPanel: 0.35 };

export const DESIGNS: Design[] = [
  {
    // Measured from the owner's reference photo (22-12-2026): leaf ratio 0.40, 42 mm all round, 38 mm stepped frame.
    id: "slank-10",
    name: "Helder",
    status: "Ontwerp 10, massief hout",
    text: "Eén vlak helder glas in een strakke rand van 42 mm massief hout, met een korte platte greep.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: (w, h, exec) => {
      const rail = slimRail(exec);
      return [...slimFrame(w, h, rail), { k: "glass", x: STILE, y: rail, w: w - 2 * STILE, h: h - 2 * rail }];
    },
    prijs: null,
    slim: {
      glass: ["helder", "grijs", "brons", "satijn", "ribbel"], size: SLIM_SIZE, glassY: 0.024, grip: [1.05, 0.2], flatGrip: true,
      frame: 0.038, species: ["noten", "eik"],
    },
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
    prijs: null,
    slim: { glass: ["blokjes", "ribbel", "satijn", "helder"], size: SLIM_SIZE, glassY: 0.024, grip: [1.06, 0.36], frame: 0.03, species: ["noten"] },
  },
  {
    id: "walnoot-03",
    name: "Ribbelglas",
    status: "Ontwerp 03, massief walnoot",
    text: "Eén doorlopend vlak ribbelglas in een slanke omlijsting van 42 mm massief walnoot.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: (w, h, exec) => {
      const rail = slimRail(exec);
      return [...slimFrame(w, h, rail), { k: "glass", x: STILE, y: rail, w: w - 2 * STILE, h: h - 2 * rail }];
    },
    prijs: null,
    slim: { glass: ["ribbel", "satijn", "helder", "grijs", "brons"], size: SLIM_SIZE, glassY: 0.024, grip: [1.06, 0.36], frame: 0.03, species: ["noten"] },
  },
  {
    id: "walnoot-05",
    name: "Ronde staven",
    status: "Ontwerp 05, massief walnoot",
    text: "Ronde walnoten staven voor ribbelglas, als draaideur of taatsdeur met een vast paneel ernaast.",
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
    text: "Het raster van twaalf vakken van Lucas, nu in massief wengé met rookglas.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["houtgreep"],
    regions: (w, h, exec) => {
      const rail = slimRail(exec);
      return [...slimFrame(w, h, rail), { k: "glass", x: STILE, y: rail, w: w - 2 * STILE, h: h - 2 * rail }, ...gridBars(w, h, rail)];
    },
    prijs: null,
    slim: { glass: ["rook", "grijs", "brons", "helder"], size: SLIM_SIZE, glassY: 0.027, grip: [1.06, 0.36], frame: 0.03, species: ["wenge"] },
  },
  {
    id: "massief-12",
    name: "Vlakken",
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
    // From the drawing the owner supplied (23-12-2026), as a single door: 20 mm stiles only work with steel and bonded glass.
    id: "massief-14",
    name: "Mik",
    status: "Ontwerp 14, massief walnoot",
    text: "Schuifdeur met ribbelglas, heel slanke stijlen en een smalle strook met een ingelaten greepvlak.",
    hasWood: true,
    hasGlass: true,
    leafT: 0.054,
    handles: ["greepvlak"],
    regions: (w, h) => mikRegions(w, h),
    prijs: null,
    execs: ["schuifdeur"],
    slim: { glass: ["ribbel", "satijn", "rook", "helder"], size: { ...SLIM_SIZE, schuifdeur: [950, 2500] }, glassY: 0.027, grip: [1, 0.25], frame: 0.03, species: ["noten"] },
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
    name: "Jesse",
    status: "Glascollectie (nog te bevestigen)",
    text: getGlassDoor("jesse")?.tagline ?? "Eén vlak helder glas, verder niets.",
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
];

export type Option<T extends string = string> = { id: T; name: string; sub?: string; prijs?: Prijs };

export const EXECS: Option<UitvoeringSlug>[] = [
  { id: "draaideur", name: "Draaideur", sub: "Op scharnieren, ook wandvlak", prijs: null },
  { id: "taatsdeur", name: "Taatsdeur", sub: "Draait om een verborgen as", prijs: null },
  { id: "schuifdeur", name: "Schuifdeur", sub: "Glijdt langs een rail", prijs: null },
  { id: "roomdivider", name: "Roomdivider", sub: "Vaste panelen, eventueel met deur", prijs: null },
];

type Limit = { w: [number, number]; h: [number, number]; def: [number, number]; bevestigd: boolean; note?: string };

/** Central, adjustable example rules. Sizes in mm, per leaf unless noted. All to be confirmed. */
export const RULES: Record<UitvoeringSlug, Limit> & {
  roomdividerPanelen: [number, number];
  taatsAs: { fractie: number; min: number; max: number; bevestigd: boolean };
  reliefMetParket: boolean;
  schuifOverlap: number;
} = {
  draaideur: { w: [600, 1200], h: [2000, 3000], def: [930, 2400], bevestigd: false },
  taatsdeur: { w: [700, 1500], h: [2000, 3200], def: [1100, 2600], bevestigd: false },
  schuifdeur: { w: [600, 1400], h: [2000, 3000], def: [900, 2400], bevestigd: false, note: "de breedte is de vrije doorgang" },
  roomdivider: { w: [1200, 6000], h: [2000, 3200], def: [2700, 2600], bevestigd: false, note: "de breedte is het totaal, van vloer tot plafond" },
  roomdividerPanelen: [2, 6],
  /** Pivot point as a fraction of the leaf width, clamped in metres. */
  taatsAs: { fractie: 0.2, min: 0.1, max: 0.35, bevestigd: false },
  reliefMetParket: false,
  schuifOverlap: 0.05,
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
  { id: "greepvlak", name: "Ingelaten greepvlak", sub: "Verdiept in het hout, aan beide kanten", exec: ["schuifdeur"] },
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
export type PhotoRoomId = "beton" | "landhuis" | "herenhuis" | "keuken";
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
};
export const PHOTO_ROOMS: PhotoRoom[] = [
  { id: "beton", name: "Gietvloer", sub: "Stuc en gietvloer, tuin achter", src: "/images/configurator/beton.jpg", w: 864, h: 1152, x0: 240, y0: 198, x1: 630, y1: 1001, vx: 432, vy: 640, openH: 2.6, fov: 58, light: "tegenlicht" },
  { id: "landhuis", name: "Landhuis", sub: "Eiken balken en brede planken", src: "/images/configurator/landhuis.jpg", w: 864, h: 1152, x0: 247, y0: 218, x1: 612, y1: 1046, vx: 430, vy: 600, openH: 2.45, fov: 58, light: "tegenlicht" },
  { id: "herenhuis", name: "Herenhuis", sub: "Visgraat en hoge ramen", src: "/images/configurator/herenhuis.jpg", w: 864, h: 1152, x0: 252, y0: 252, x1: 609, y1: 983, vx: 440, vy: 590, openH: 2.5, fov: 58, light: "zijlicht" },
  { id: "keuken", name: "Keuken", sub: "Smalle doorgang, gietvloer", src: "/images/configurator/keuken.jpg", w: 864, h: 1152, x0: 428, y0: 248, x1: 662, y1: 944, vx: 480, vy: 560, openH: 2.6, fov: 58, light: "zijlicht" },
];
export const getPhotoRoom = (id: string) => PHOTO_ROOMS.find((r) => r.id === id) ?? null;

export const PRICING: { enabled: boolean; currency: "EUR"; calc: (s: ConfigState) => Prijs } = {
  enabled: false,
  currency: "EUR",
  calc: () => null,
};

export const OPEN_QUESTIONS = [
  "Helder, Blokjesglas, Ribbelglas en Ronde staven: de constructie wordt nog nagerekend en de maten meten we in.",
  "Lucas, Vlakken, Latten en Mik: ook hier worden constructie en maten nog bevestigd.",
  "Lijn en Venster zijn voorbeeldontwerpen.",
  "Minimale en maximale maten per uitvoering (nu voorbeeldwaarden).",
  "Assortiment houtsoorten, afwerkingen, glassoorten, grepen en kleuren.",
  "Mag reliëf samen met het parketpatroon? Nu uitgezet.",
  "Plek van het taatspunt (nu 20% van de breedte, tussen 100 en 350 mm).",
  "Roomdivider: maximaal aantal panelen en welk deurdeel mogelijk is.",
  "Wandvlak alleen bij draaideuren of ook bij taatsdeuren?",
];

export type StepId = "ontwerp" | "uitvoering" | "maten" | "materiaal" | "glas" | "beslag" | "overzicht";

export type ConfigState = {
  step: StepId;
  /** A photo room (default) or one of the 3D rooms. */
  room: RoomId | PhotoRoomId;
  design: string;
  exec: UitvoeringSlug;
  leaves: 1 | 2;
  hinge: "links" | "rechts";
  pivot: "links" | "rechts";
  slide: "links" | "rechts";
  mount: "op" | "in";
  panels: number;
  dDoor: "geen" | "taats";
  dPos: "links" | "midden" | "rechts";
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
  /** Fixed panel next to a hinged or pivot door (designs with `slim.sidePanel`). */
  side: "geen" | "vast";
};

export const DEFAULT_STATE: ConfigState = {
  step: "ontwerp", room: "beton", design: "slank-10", exec: "draaideur", leaves: 1, hinge: "links", pivot: "links",
  slide: "links", mount: "op", panels: 3, dDoor: "geen", dPos: "midden", width: 930, height: 2315, species: "noten",
  finish: "naturel", sheen: "mat", pattern: "recht", grain: "v", relief: "geen", glass: "helder", handle: "houtgreep",
  metal: "zwart", frame: "smal", side: "geen",
};

export const STEPS: Array<{ id: StepId; t: string; when?: (s: ConfigState) => boolean }> = [
  { id: "ontwerp", t: "Ontwerp" },
  { id: "uitvoering", t: "Uitvoering en opstelling" },
  { id: "maten", t: "Afmetingen" },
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

/** Starting size in mm of a design in an uitvoering (one leaf). */
export const defaultSize = (design: string, exec: UitvoeringSlug): [number, number] =>
  getDesign(design).slim?.size[exec] ?? RULES[exec].def;

/** What a design brings along when it is chosen: its own wood, glass and (for the slim designs) side panel. */
export function designDefaults(id: string): Partial<ConfigState> {
  const { slim } = getDesign(id);
  if (!slim) return { species: "eik", glass: "helder", side: "geen" };
  return { species: slim.species[0], glass: slim.glass[0] ?? "helder", side: slim.sidePanel ? "vast" : "geen" };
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

/** A fixed panel can stand next to a single hinged or pivot door. */
export const canHaveSidePanel = (s: ConfigState) =>
  !!getDesign(s.design).slim?.sidePanel && s.leaves === 1 && (s.exec === "draaideur" || s.exec === "taatsdeur");

/** Range for the number of divider panels; free-standing panels keep a workable width. */
export function panelRange(s: ConfigState): [number, number] {
  const [min, max] = RULES.roomdividerPanelen;
  if (s.exec !== "roomdivider" || !getDesign(s.design).slim) return [min, max];
  if (getDesign(s.design).slim!.screen) return [1, 1];
  const { gap, minPanel } = SLIM_DIVIDER;
  return [min, Math.max(min, Math.min(max, Math.floor((s.width / 1000 + gap) / (minPanel + gap))))];
}

export function limits(s: ConfigState): { w: [number, number]; h: [number, number] } {
  const r = RULES[s.exec];
  const w: [number, number] = s.exec !== "roomdivider" && s.leaves === 2 ? [r.w[0] * 2, r.w[1] * 2] : r.w;
  return { w, h: r.h };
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
  s.exec = pick(EXECS, s.exec, "draaideur") as UitvoeringSlug;
  const allowed = execsFor(getDesign(s.design));
  if (!allowed.some((e) => e.id === s.exec)) {
    // The size belonged to another uitvoering: start at the drawn one.
    s.exec = allowed[0].id;
    [s.width, s.height] = defaultSize(s.design, s.exec);
  }
  s.room = pick([...PHOTO_ROOMS, ...ROOMS], s.room, PHOTO_ROOMS[0].id) as ConfigState["room"];
  s.species = pick(SPECIES, s.species, "eik") as SpeciesId;
  s.finish = pick(FINISHES, s.finish, "naturel") as FinishId;
  s.metal = pick(METALS, s.metal, "zwart") as MetalId;
  s.leaves = s.exec === "roomdivider" ? 1 : s.leaves === 2 ? 2 : 1;
  const L = limits(s);
  s.width = clamp(Number(s.width) || L.w[0], L.w);
  s.height = clamp(Number(s.height) || L.h[0], L.h);
  s.panels = clamp(Number(s.panels) || RULES.roomdividerPanelen[0], panelRange(s));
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
  s.side = canHaveSidePanel(s) && s.side === "vast" ? "vast" : "geen";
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

/** The configuration as label/value rows — overview, summary and the e-mail. */
export function summaryRows(s: ConfigState): Array<[string, string]> {
  const d = getDesign(s.design);
  const r: Array<[string, string]> = [["Ontwerp", d.name], ["Uitvoering", nameOf(EXECS, s.exec)]];
  if (s.exec === "roomdivider") {
    if (d.slim?.screen) r.push(["Opstelling", "Eén doorlopend scherm"]);
    else r.push(["Opstelling", `${s.panels} panelen${s.dDoor !== "geen" ? `, taatsdeur ${s.dPos}` : ", alleen vast"}`]);
  } else {
    let o = s.leaves === 2 ? "Dubbel" : "Enkel";
    if (s.exec === "draaideur" && s.leaves === 1) o += `, scharnieren ${s.hinge}`;
    if (s.exec === "taatsdeur" && s.leaves === 1) o += `, taatspunt ${s.pivot}`;
    if (s.exec === "schuifdeur") o += (s.leaves === 1 ? `, opent naar ${s.slide}` : "") + (s.mount === "in" ? ", in de wand" : ", voor de wand");
    if (s.side === "vast") o += ", met vast paneel ernaast";
    r.push(["Opstelling", o]);
  }
  r.push(["Maat", `${s.width} × ${s.height} mm`]);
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
  "design", "exec", "leaves", "hinge", "pivot", "slide", "mount", "panels", "dDoor", "dPos", "width", "height",
  "species", "finish", "sheen", "pattern", "grain", "relief", "glass", "handle", "metal", "frame", "room", "side",
];
/** Links shared before the side panel existed (13-12 to 22-12-2026) have one key less. */
const URL_KEYS_MIN = URL_KEYS.length - 1;
export function encodeState(s: ConfigState): string {
  return URL_KEYS.map((k) => String(s[k])).join("~");
}
export function decodeState(v: string | null | undefined): Partial<ConfigState> | null {
  if (!v) return null;
  const parts = v.split("~");
  if (parts.length < URL_KEYS_MIN || parts.length > URL_KEYS.length) return null;
  const out: Record<string, string | number> = {};
  URL_KEYS.slice(0, parts.length).forEach((k, i) => {
    const n = Number(parts[i]);
    out[k] = ["leaves", "panels", "width", "height"].includes(k) ? n : parts[i];
  });
  return out as Partial<ConfigState>;
}

/** Link that opens the configurator with these choices filled in (e.g. from a door or design page). */
export function configuratorHref(p: Partial<ConfigState> = {}): string {
  const design = p.design ?? DEFAULT_STATE.design, exec = p.exec ?? DEFAULT_STATE.exec;
  // Without a size, start at the default size of this design in this uitvoering.
  const [width, height] = defaultSize(design, exec);
  return `/configurator?c=${encodeState(normalize({ ...designDefaults(design), width, height, ...p }))}`;
}
export const inConfigurator = (designId: string) => DESIGNS.some((d) => d.id === designId);

/**
 * Standard wooden grips for the slim solid-wood doors (Robbert chose all five
 * on 30-12-2026). Cross-sections use the closing stile: x = distance from the
 * closing edge, y = depth (front face of the leaf = 0, back = 54). Edges in
 * view are rounded 1.5 to 2 mm; the drawing shows them square so that sizes
 * can be read. Not structurally calculated.
 */
export type HandleId = "eigen" | "vleugel" | "vouw" | "geul" | "rondstaaf" | "schaduwregel";
type P = [number, number];

export type Handle = {
  id: HandleId;
  name: string;
  /** Cross-section or full size, for the list of sizes. */
  size: string;
  /** Raised grip that comes in four lengths, see GRIP_SIZES. */
  sized?: true;
  /** Height of a grip with one fixed size around the centre. */
  length?: number;
  /** Centre above the bottom of the leaf. */
  centre?: number;
  /** How far it sticks out in front of the leaf. */
  out: number;
  /** `l` is the length of a grip that comes in four lengths. */
  notes: (l: number) => string[];
};

/**
 * Lengths of the raised grips (Robbert, 30-12-2026): small, medium, large and
 * full height. The large one is half the leaf and runs from the middle to the
 * bottom, or sits in the middle.
 */
export type GripSize = "klein" | "middel" | "groot" | "volledig";
export type GripPos = "onder" | "midden";
export const GRIP_SIZES: Array<{ id: GripSize; name: string; length?: number }> = [
  { id: "klein", name: "Klein, 300 mm", length: 300 }, { id: "middel", name: "Middel, 600 mm", length: 600 },
  { id: "groot", name: "Groot, halve deurhoogte" }, { id: "volledig", name: "Volledig, van onder tot boven" },
];
export const GRIP_POSITIONS: Array<{ id: GripPos; name: string }> = [
  { id: "onder", name: "Onder, van midden tot onderaan" }, { id: "midden", name: "Midden" },
];
/** Free space below and above a grip that runs to the end of the leaf. */
export const GRIP_CLEAR = { low: 5, high: 16 };
/** Hand height above the bottom of the leaf. */
export const GRIP_CENTRE = 1060;
/** Lower and upper end of a raised grip above the bottom of a leaf of height `h`, in mm. */
export function leafGrip(h: number, size: GripSize, pos: GripPos, centre = GRIP_CENTRE): P {
  const a = GRIP_CLEAR.low, b = h - GRIP_CLEAR.high, mid = Math.round((a + b) / 2), l = GRIP_SIZES.find((s) => s.id === size)?.length;
  if (l) return [centre - l / 2, centre + l / 2];
  if (size === "volledig") return [a, b];
  if (pos === "onder") return [a, mid];
  const half = Math.round((b - a) / 4);
  return [mid - half, mid + half];
}
/** Number of fixings over length l, at most `step` apart. */
const fixings = (l: number, step: number) => Math.max(2, Math.ceil((l - 100) / step) + 1);
const COUNT = ["nul", "een", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien", "elf", "twaalf"];
const count = (n: number) => COUNT[n] ?? String(n);
/** Pins of the round bar, measured from its lower end: at most 600 mm apart. */
export function barPins(l: number): number[] {
  const end = l < 450 ? 50 : l < 900 ? 100 : 150, n = Math.max(1, Math.ceil((l - 2 * end) / 600));
  return Array.from({ length: n + 1 }, (_, k) => end + (k * (l - 2 * end)) / n);
}

const TEST = "Sterkte van de greep niet nagerekend: maak eerst een proefstuk van 500 mm en belast het.";
export const HANDLES: Handle[] = [
  { id: "eigen", name: "Zoals getekend", size: "", out: 40, notes: () => [] },
  {
    id: "vleugel", name: "Vleugel, zwevende lat", size: "47 x 44 mm", sized: true, centre: GRIP_CENTRE, out: 44,
    notes: (l) => [`Greep Vleugel: hoekprofiel met ${count(fixings(l, 275))} bouten M5 in blindklinkmoeren in de stalen koker. Moeren plaatsen vóór de assemblage. Greep vanaf de glaskant vastschroeven. Bij een taatsdeur de moeren voor en achter 40 mm in hoogte verspringen.`, TEST],
  },
  {
    id: "vouw", name: "Vouw, gevouwen rand", size: "40 x 32 mm", sized: true, centre: GRIP_CENTRE, out: 32,
    notes: (l) => [`Greep Vouw: hangt met ${count(fixings(l, 440))} ingelaten sleutelgatplaatjes aan schroeven in de stalen koker, niet lijmen. Groef in de sluitstijl vóór de assemblage frezen.`, TEST],
  },
  {
    id: "geul", name: "Geul, verdiept", size: "32 mm breed, voor 22 en achter 20 mm diep", out: 0,
    notes: () => ["Greep Geul: kern in de sponning van de sluitstijl, voorste greeplat op de kern gelijmd. Achterste greeplat geschroefd: die houdt ook het glas.", TEST],
  },
  {
    id: "rondstaaf", name: "Rondstaaf, ronde greep", size: "rond 28 mm", sized: true, centre: GRIP_CENTRE, out: 65,
    notes: (l) => [`Greep Rondstaaf: ${count(barPins(l).length)} pennen van 12 mm met M6 in blindklinkmoeren in de stalen koker. Moeren plaatsen vóór de assemblage. Bij een taatsdeur zitten de pennen achter 30 mm hoger dan voor.`, TEST],
  },
  {
    id: "schaduwregel", name: "Schaduwregel, liggend", size: "regel van 88 x 54 mm, groef 40 x 23 mm aan beide zijden", length: 88, centre: 1044, out: 0,
    notes: () => ["Schaduwregel: greepgroef met 12 mm ondersnijding naar boven. Vast in de stijlen met pennen die het staal vrijlaten.", TEST],
  },
];
export const handle = (id: HandleId) => HANDLES.find((h) => h.id === id) ?? HANDLES[0];

export const BACK = 54;
/** The same shape on the back of the leaf. */
export const behind = (p: P[]): P[] => p.map(([x, y]): P => [x, BACK - y]);

export const VLEUGEL: P[] = [[3, -28], [3, -44], [50, -37], [50, -28], [24, -28], [24, -20], [21, -20], [21, -3], [9, -3], [9, 0], [8, 0], [8, -28]];
/** Aluminium angle 20 x 15 x 3 that carries it. */
export const VLEUGEL_ANGLE: P[] = [[9, 0], [24, 0], [24, -20], [21, -20], [21, -3], [9, -3]];
export const VOUW: P[] = [[2, 0], [2, -12], [42, -32], [42, -22], [20, -12], [20, 0]];
/** Groove in the front of the closing stile for the fingers: x from, x to, depth, what stays closed at both ends of the leaf, and how far it stops before the end of a shorter grip. */
export const VOUW_GROOVE = { x: [28, 42] as P, depth: 11, end: 70, inset: 15 };
/** Round bar, its spacers and pins. */
export const BAR = { x: 16.5, y: -51, r: 14, spacer: 10, pin: 6 };
/** Strip between the closing stile and the glass: glass in view starts at `glass`. */
export const GEUL = {
  glass: 112, pane: 103, open: [42, 74] as P,
  core: [[32, 22], [100, 22], [100, 34], [32, 34]] as P[],
  front: [[74, 0], [112, 0], [112, 22], [86, 22]] as P[],
  back: [[74, 54], [112, 54], [112, 34], [86, 34]] as P[],
};
/** Flat cup in place of the glazing bead, on the back of hinged and sliding doors. */
export const CUP: P[] = [[30, 33], [76, 33], [76, 52], [68, 52], [68, 37], [42, 37], [42, 54], [30, 54]];
/** Guus: the glass lies 13 mm deeper, so the cup is two strips that stand 5 mm behind the leaf. `x1` is where the cup ends. */
export const CUP_DEEP = { bead: [30, 42] as P, strip: [68, 80] as P, y: [46, 59] as P, stripY: [45, 59] as P };
export const RAIL = { height: 88, groove: [18, 58] as P, undercut: 70, rebate: 10, glass: 7, tenon: 13, stop: [150, 162] as P };
/** Section (y, z) of the Schaduwregel with its bottom at z. */
export const railShape = (z: number): P[] =>
  ([[0, 0], [22, 0], [22, 10], [54, 10], [54, 18], [31, 18], [31, 70], [45, 70], [45, 58], [54, 58], [54, 78], [22, 78], [22, 88], [0, 88], [0, 58], [9, 58], [9, 70], [23, 70], [23, 18], [0, 18]] as P[]).map(([y, h]): P => [y, z + h]);

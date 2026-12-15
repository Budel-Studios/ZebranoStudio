import { getGlassDoor } from "@/data/glasdeuren";
import type { UitvoeringSlug } from "@/data/uitvoeringen";

/**
 * Door configurator (/configurator) — every choice, rule and room in one place.
 *
 * SAMPLE DATA. Nothing here is the confirmed range yet: designs "Lijn" and
 * "Venster" are placeholders until Robbert's own drawing arrives, species,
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
export type RegionKind = "wood" | "glass" | "metal" | "inlay";
export type Region = { k: RegionKind; x: number; y: number; w: number; h: number };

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
  regions: (w: number, h: number) => Region[];
  prijs: Prijs;
};

export const DESIGNS: Design[] = [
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

export type SpeciesId = "eik" | "noten" | "zebrano" | "essen";
export const SPECIES: Array<Option<SpeciesId> & { rgb: [number, number, number]; stripe: boolean }> = [
  { id: "eik", name: "Eiken", rgb: [176, 134, 86], stripe: false, prijs: null },
  { id: "noten", name: "Amerikaans noten", rgb: [112, 78, 54], stripe: false, prijs: null },
  { id: "zebrano", name: "Zebrano", rgb: [205, 170, 112], stripe: true, prijs: null },
  { id: "essen", name: "Essen", rgb: [214, 194, 158], stripe: false, prijs: null },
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

export type GlassId = "helder" | "satijn" | "ribbel" | "grijs" | "brons";
export const GLASS: Array<Option<GlassId> & { c: string; o: number; r: number; bump?: boolean }> = [
  { id: "helder", name: "Helder", c: "#dfe8e4", o: 0.14, r: 0.04, prijs: null },
  { id: "satijn", name: "Satijnglas", c: "#eeeeea", o: 0.74, r: 0.85, prijs: null },
  { id: "ribbel", name: "Ribbelglas", c: "#e4ebe7", o: 0.5, r: 0.25, bump: true, prijs: null },
  { id: "grijs", name: "Grijs getint", c: "#50555a", o: 0.5, r: 0.06, prijs: null },
  { id: "brons", name: "Brons getint", c: "#7d5d40", o: 0.5, r: 0.06, prijs: null },
];

export type HandleId = "greeplijst" | "knop" | "ingefreesd" | "komgreep";
export const HANDLES: Array<Option<HandleId> & { exec: UitvoeringSlug[] }> = [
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

export type FrameId = "smal" | "staal" | "wandvlak";
export const FRAMES: Option<FrameId>[] = [
  { id: "smal", name: "Smal kozijn", sub: "In de kleur van de deur" },
  { id: "staal", name: "Stalen omlijsting", sub: "In de beslagkleur" },
  { id: "wandvlak", name: "Wandvlak", sub: "Geen zichtbaar kozijn, verdekte scharnieren" },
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
  "Jouw eigen ontwerp: de tekening is nog niet aangeleverd. Lijn en Venster zijn voorbeelden.",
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
};

export const DEFAULT_STATE: ConfigState = {
  step: "ontwerp", room: "beton", design: "lijn", exec: "draaideur", leaves: 1, hinge: "links", pivot: "links",
  slide: "links", mount: "op", panels: 3, dDoor: "geen", dPos: "midden", width: 930, height: 2400, species: "eik",
  finish: "naturel", sheen: "mat", pattern: "recht", grain: "v", relief: "geen", glass: "helder", handle: "greeplijst",
  metal: "zwart", frame: "smal",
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
  s.room = pick([...PHOTO_ROOMS, ...ROOMS], s.room, PHOTO_ROOMS[0].id) as ConfigState["room"];
  s.species = pick(SPECIES, s.species, "eik") as SpeciesId;
  s.finish = pick(FINISHES, s.finish, "naturel") as FinishId;
  s.glass = pick(GLASS, s.glass, "helder") as GlassId;
  s.metal = pick(METALS, s.metal, "zwart") as MetalId;
  s.leaves = s.exec === "roomdivider" ? 1 : s.leaves === 2 ? 2 : 1;
  const L = limits(s);
  s.width = clamp(Number(s.width) || L.w[0], L.w);
  s.height = clamp(Number(s.height) || L.h[0], L.h);
  s.panels = clamp(s.panels, RULES.roomdividerPanelen);
  const hs = handlesFor(s);
  if (!hs.some((h) => h.id === s.handle)) s.handle = hs[0].id;
  if (s.pattern === "parket" && !RULES.reliefMetParket) s.relief = "geen";
  if (!visibleSteps(s).some((st) => st.id === s.step)) s.step = "beslag";
  return s;
}

export const nameOf = <T extends { id: string; name: string }>(list: readonly T[], id: string) => byId(list, id).name;

/** The configuration as label/value rows — overview, summary and the e-mail. */
export function summaryRows(s: ConfigState): Array<[string, string]> {
  const d = getDesign(s.design);
  const r: Array<[string, string]> = [["Ontwerp", d.name], ["Uitvoering", nameOf(EXECS, s.exec)]];
  if (s.exec === "roomdivider") {
    r.push(["Opstelling", `${s.panels} panelen${s.dDoor !== "geen" ? `, taatsdeur ${s.dPos}` : ", alleen vast"}`]);
  } else {
    let o = s.leaves === 2 ? "Dubbel" : "Enkel";
    if (s.exec === "draaideur" && s.leaves === 1) o += `, scharnieren ${s.hinge}`;
    if (s.exec === "taatsdeur" && s.leaves === 1) o += `, taatspunt ${s.pivot}`;
    if (s.exec === "schuifdeur") o += (s.leaves === 1 ? `, opent naar ${s.slide}` : "") + (s.mount === "in" ? ", in de wand" : ", voor de wand");
    r.push(["Opstelling", o]);
  }
  r.push(["Maat", `${s.width} × ${s.height} mm`]);
  if (d.hasWood) {
    r.push(["Houtsoort", nameOf(SPECIES, s.species)]);
    r.push(["Afwerking", `${nameOf(FINISHES, s.finish)}, ${nameOf(SHEENS, s.sheen).toLowerCase()}`]);
    r.push(["Patroon", `${nameOf(PATTERNS, s.pattern)}, ${nameOf(GRAINS, s.grain).toLowerCase()}`]);
    if (s.relief !== "geen") r.push(["Reliëf", nameOf(RELIEFS, s.relief)]);
  }
  if (d.hasGlass) r.push(["Glas", nameOf(GLASS, s.glass)]);
  r.push(["Greep", nameOf(HANDLES, s.handle)]);
  r.push([d.hasWood ? "Beslagkleur" : "Profiel en beslag", nameOf(METALS, s.metal)]);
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
  "species", "finish", "sheen", "pattern", "grain", "relief", "glass", "handle", "metal", "frame", "room",
];
export function encodeState(s: ConfigState): string {
  return URL_KEYS.map((k) => String(s[k])).join("~");
}
export function decodeState(v: string | null | undefined): Partial<ConfigState> | null {
  if (!v) return null;
  const parts = v.split("~");
  if (parts.length !== URL_KEYS.length) return null;
  const out: Record<string, string | number> = {};
  URL_KEYS.forEach((k, i) => {
    const n = Number(parts[i]);
    out[k] = ["leaves", "panels", "width", "height"].includes(k) ? n : parts[i];
  });
  return out as Partial<ConfigState>;
}

/** Link that opens the configurator with these choices filled in (e.g. from a door or design page). */
export function configuratorHref(p: Partial<ConfigState> = {}): string {
  // An uitvoering without a size starts at that uitvoering's default size.
  const def = p.exec && p.width === undefined ? { width: RULES[p.exec].def[0], height: RULES[p.exec].def[1] } : {};
  return `/configurator?c=${encodeState(normalize({ ...def, ...p }))}`;
}
export const inConfigurator = (designId: string) => DESIGNS.some((d) => d.id === designId);

/**
 * Finish catalogue of the configurator: the one place to add, change or remove
 * a colour. The swatches, the 3D material, the summary and the quote request
 * all read from here.
 *
 * - Replace a colour: change `tones` (wood) or `color` (steel).
 * - Replace the drawn texture by a scan of a real sample: fill in `maps`
 *   (files in public/) with the size of the scanned piece in metres.
 * - Checked against the physical sample: set `verified: true`. Until then the
 *   3D view says that the colour is provisional.
 * - Add a finish: one object, with the materials it can be used on. Ids are
 *   stored in shared links and quote requests, so never reuse or rename one.
 *
 * Sources (read on 23-12-2026): the colour names and tones of the oak finishes
 * come from the oak samples on rubiomonocoat.nl; names, codes, colours, gloss
 * (20 ± 5) and "smooth, metallic" of the Anodic finishes from Axalta's Anodic
 * Collection. The RAL colours are the usual screen approximations of RAL.
 */

export type RGB = [number, number, number];
/** What a finish can be used on: a wood species, or steel. */
export type FinishMaterial = "eik" | "noten" | "zebrano" | "essen" | "wenge" | "staal";
export type FinishCategory = "oak-oil" | "fine-texture" | "anodic-metallic" | "wood-general";

export type FinishMaps = { color: string; normal?: string; roughness?: string; size: [number, number] };

type Base = {
  id: string;
  /** Shown under the swatch. */
  name: string;
  /** One line about the colour, in Dutch. */
  text: string;
  materials: FinishMaterial[];
  category: FinishCategory;
  /** null = not chosen yet, and the request says so. */
  manufacturer: string | null;
  /** Official product name as the manufacturer writes it. */
  product: string | null;
  /** Product code or RAL code; null when the manufacturer only uses the colour name. */
  code: string | null;
  /** Shown first, under "Aanbevolen". */
  recommended?: boolean;
  /** "Other finish on request": shown in the look of this finish. */
  onRequest?: boolean;
  /** The colour on screen was compared with the physical sample. */
  verified: boolean;
  maps?: FinishMaps;
};

/** Oil on oak: five tones from the pores to the lightest fibres; the grain is drawn between them. */
export type OakFinish = Base & { kind: "oak"; tones: [RGB, RGB, RGB, RGB, RGB]; roughness: number; relief: number };
/** Powder coating on steel. `grain` is the size of the texture in mm, `relief` its depth. */
export type SteelFinish = Base & { kind: "steel"; color: string; metalness: number; roughness: number; grain: number; relief: number };
/** The general colours of the other species: a tint (r, g, b, strength) over the wood. */
export type TintFinish = Base & { kind: "tint"; tint: [number, number, number, number] | null };
export type Finish = OakFinish | SteelFinish | TintFinish;

export const FINISH_CATEGORIES: Record<FinishCategory, { name: string; text: string }> = {
  "oak-oil": { name: "Eiken, geolied", text: "Europees eiken met Rubio Monocoat Oil Plus 2C. De nerf blijft in elke kleur zichtbaar." },
  "fine-texture": { name: "Fine Texture", text: "Matte poedercoating met een fijne structuur." },
  "anodic-metallic": { name: "Anodic Metallic", text: "Satijnmatte poedercoating op staal met het effect van geanodiseerd metaal." },
  "wood-general": { name: "Kleur en afwerking", text: "" },
};

const oak = (id: string, name: string, text: string, tones: OakFinish["tones"], more: Partial<OakFinish> = {}): OakFinish => ({
  kind: "oak", id, name, text, tones, materials: ["eik"], category: "oak-oil", manufacturer: "Rubio Monocoat", product: `Oil Plus 2C ${name}`,
  code: null, roughness: 0.74, relief: 0.55, verified: false, ...more,
});
const fine = (id: string, name: string, ral: string, text: string, color: string): SteelFinish => ({
  kind: "steel", id, name, text, color, materials: ["staal"], category: "fine-texture", manufacturer: null, product: null, code: ral,
  metalness: 0, roughness: 0.82, grain: 0.7, relief: 0.35, verified: false,
});
const anodic = (id: string, name: string, code: string, text: string, color: string): SteelFinish => ({
  kind: "steel", id, name, text, color, materials: ["staal"], category: "anodic-metallic", manufacturer: "Axalta", product: `Alesta AP ${name}`, code,
  metalness: 0.36, roughness: 0.52, grain: 0.25, relief: 0.05, verified: false,
});
const tint = (id: string, name: string, value: TintFinish["tint"]): TintFinish => ({
  kind: "tint", id, name, text: "", tint: value, materials: ["noten", "zebrano", "essen", "wenge"], category: "wood-general",
  manufacturer: null, product: null, code: null, verified: false,
});

export const FINISHES: Finish[] = [
  // Oak: tones measured on the manufacturer's oak samples (the 2nd, 25th, 50th, 75th and 95th percentile of lightness).
  oak("oak-natural", "Natural", "Licht, alsof het onbehandeld is", [[183, 140, 105], [194, 151, 115], [199, 156, 120], [204, 162, 125], [211, 169, 132]], { recommended: true }),
  oak("oak-pure", "Pure", "Warm, natuurlijk eiken", [[156, 107, 52], [180, 134, 79], [191, 148, 93], [204, 164, 111], [218, 181, 129]], { recommended: true }),
  oak("oak-walnut", "Walnut", "Notenbruine olie op eiken", [[115, 74, 31], [154, 112, 68], [170, 129, 84], [188, 147, 102], [207, 167, 122]], { recommended: true }),
  oak("oak-cotton-white", "Cotton White", "Zacht, gebleekt eiken", [[195, 163, 138], [205, 175, 149], [209, 180, 154], [214, 186, 159], [221, 194, 168]]),
  oak("oak-ash-grey", "Ash Grey", "Gedempt grijsbeige", [[115, 85, 58], [142, 107, 76], [153, 116, 83], [165, 126, 91], [181, 141, 103]]),
  oak("oak-honey", "Honey", "Goudbruin als honing", [[133, 82, 28], [160, 107, 52], [169, 116, 59], [180, 126, 68], [194, 140, 81]]),
  oak("oak-dark-roast", "Dark Roast", "Diep espressobruin", [[61, 40, 28], [79, 54, 43], [88, 62, 50], [101, 74, 61], [124, 94, 79]]),
  oak("oak-charcoal", "Charcoal", "Koel, bijna zwart", [[47, 40, 35], [60, 50, 44], [68, 56, 48], [79, 66, 55], [99, 82, 68]]),
  oak("oak-fern", "Fern", "Diep, natuurlijk groen", [[34, 42, 37], [51, 60, 53], [60, 69, 60], [72, 81, 70], [94, 102, 86]]),
  oak("oak-red-velvet", "Red Velvet", "Warm roodbruin", [[99, 31, 25], [125, 50, 45], [135, 57, 52], [147, 67, 62], [166, 82, 77]]),
  oak("oak-on-request", "Andere afwerking", "Op aanvraag", [[183, 140, 105], [194, 151, 115], [199, 156, 120], [204, 162, 125], [211, 169, 132]], { onRequest: true, manufacturer: null, product: null }),

  fine("steel-jet-black", "Jet Black", "RAL 9005", "Diep, mat zwart", "#0e0e10"),
  fine("steel-anthracite-grey", "Anthracite Grey", "RAL 7016", "Donker blauwgrijs", "#383e42"),
  fine("steel-pure-white", "Pure White", "RAL 9010", "Warm wit", "#f1ece1"),
  fine("steel-grey-beige", "Grey Beige", "RAL 1019", "Rustig grijsbeige", "#a48f7a"),
  fine("steel-olive-green", "Olive Green", "RAL 6003", "Donker olijfgroen", "#50533c"),
  fine("steel-wine-red", "Wine Red", "RAL 3005", "Diep wijnrood", "#5e2028"),
  anodic("steel-anodic-natura", "Anodic Natura", "AE20107000120", "Licht zilvergrijs", "#cbc6c2"),
  anodic("steel-anodic-champagne", "Anodic Champagne", "AE20101000220", "Licht, zacht goud", "#c6c49d"),
  anodic("steel-anodic-bronze", "Anodic Bronze", "AE20108000320", "Warm brons", "#75654c"),
  anodic("steel-anodic-brown", "Anodic Brown", "AE20108000420", "Donker bronsbruin", "#514434"),
  { ...fine("steel-on-request", "Andere afwerking", "", "Op aanvraag", "#383e42"), code: null, onRequest: true },

  // The other species keep the general colours they had.
  tint("naturel", "Naturel", null),
  tint("wit", "Licht gepigmenteerd", [238, 232, 222, 0.42]),
  tint("gerookt", "Gerookt", [78, 54, 36, 0.42]),
  tint("zwart", "Zwart gebeitst", [28, 25, 23, 0.82]),
];

/** Choices from before the catalogue (older links, or coming from another material) and the finish closest to them. */
const CLOSEST: Partial<Record<FinishMaterial, Record<string, string>>> = {
  eik: { naturel: "oak-natural", wit: "oak-cotton-white", gerookt: "oak-dark-roast", zwart: "oak-charcoal" },
  staal: { zwart: "steel-jet-black", antraciet: "steel-anthracite-grey", rvs: "steel-anodic-natura", champagne: "steel-anodic-champagne", brons: "steel-anodic-bronze" },
};

export const getFinish = (id: string): Finish => FINISHES.find((f) => f.id === id) ?? FINISHES[0];
export const finishesFor = (material: FinishMaterial) => FINISHES.filter((f) => f.materials.includes(material));

/** The finish itself when it suits the material, otherwise the closest or the first one that does. */
export function finishOn(material: FinishMaterial, id: string, hint = id): string {
  const list = finishesFor(material), ok = (v?: string) => list.some((f) => f.id === v);
  const near = CLOSEST[material]?.[hint];
  return ok(id) ? id : ok(near) ? near! : list[0].id;
}

/** "Walnut (Rubio Monocoat Oil Plus 2C)", "Jet Black (RAL 9005)" */
export function finishLabel(f: Finish): string {
  if (f.onRequest) return "Andere afwerking, op aanvraag";
  if (f.kind === "oak") return `${f.name}, ${f.manufacturer} Oil Plus 2C op eiken`;
  if (f.kind === "steel") return `${f.name} (${f.code}), ${FINISH_CATEGORIES[f.category].name}`;
  return f.name;
}

/** Everything about the finish that goes along with a quote request. */
export function finishRecord(f: Finish): Array<[string, string]> {
  return [
    ["Afwerking-ID", f.id],
    ["Fabrikant", f.manufacturer ?? "Nog te bepalen"],
    ["Officiële productnaam", f.product ?? "Nog te bepalen"],
    ["Product- of RAL-code", f.code ?? (f.product ? "Geen code, de kleurnaam geldt" : "Nog te bepalen")],
    ["Categorie", f.onRequest ? "Op aanvraag (on-request)" : `${FINISH_CATEGORIES[f.category].name} (${f.category})`],
    ["Kleur op het scherm", f.verified ? "Vergeleken met een fysiek staal" : "Voorlopig, nog niet vergeleken met een fysiek staal"],
  ];
}

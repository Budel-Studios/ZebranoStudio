/**
 * Glascollectie — our own designs in solid wood, named by Robbert (23-12-2026),
 * each with its own page (/collecties/glas/[ontwerp]). The steel doors, some
 * with the same names, are in data/staaldeuren.ts.
 * Images: own renders (Blender), see docs/beelden.md.
 * Every design is available in all four uitvoeringen (data/uitvoeringen.ts);
 * `type`/`uitvoering` is how the photo shows it and the picker's default.
 */
import type { UitvoeringSlug } from "@/data/uitvoeringen";


export type Finish = "walnoot" | "eiken" | "wenge" | "zwart" | "brons" | "antraciet" | "champagne";

export const FINISHES: Record<Finish, { label: string; swatch: string }> = {
  walnoot: { label: "Massief walnoot", swatch: "bg-finish-walnut" },
  eiken: { label: "Massief eiken", swatch: "bg-finish-oak" },
  wenge: { label: "Massief wengé", swatch: "bg-finish-wenge" },
  zwart: { label: "Mat zwart", swatch: "bg-finish-black" },
  brons: { label: "Warm brons", swatch: "bg-finish-bronze" },
  antraciet: { label: "Antraciet", swatch: "bg-finish-anthracite" },
  champagne: { label: "Champagne", swatch: "bg-finish-champagne" },
};

/** A design with its own page: a glass door in solid wood or in steel. */
export type GlassDoor = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  image: { src: string; alt: string };
  /** How the photo shows it, e.g. "Dubbele draaideur". */
  type: string;
  /** The uitvoering in the photo — pre-selected on the design page. */
  uitvoering: UitvoeringSlug;
  glass: string;
  layout: string;
  finish: Finish;
  finishes: Finish[];
  /** Id in data/configurator.ts when it differs from the slug. */
  configurator?: string;
};

export const GLASS_DOORS: GlassDoor[] = [
  {
    slug: "bo",
    name: "Bo",
    tagline: "Eén doorlopend glasvlak, helder of met ribbels.",
    description:
      "Bo is ons rustigste ontwerp: één groot glasvlak in een slanke rand van massief hout, met een smalle houten greep. Kies ribbelglas als je het zicht wilt verzachten, of helder glas voor een vrij doorkijkje.",
    image: { src: "/images/deur-bo.jpg", alt: "Taatsdeur Bo in massief walnoot met één vlak ribbelglas en een smalle houten greep" },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Ribbelglas of helder glas",
    layout: "Eén vlak",
    finish: "walnoot",
    finishes: ["walnoot", "eiken"],
    configurator: "walnoot-03",
  },
  {
    slug: "guus",
    name: "Guus",
    tagline: "Ronde houten staven voor ribbelglas.",
    description:
      "Ronde staven van massief walnoot lopen over de volle hoogte voor het ribbelglas langs. Ze geven Guus ritme en diepte, ook in een zijlicht met dezelfde staven.",
    image: { src: "/images/deur-guus.jpg", alt: "Taatsdeur Guus in massief walnoot met ronde staven voor ribbelglas en een zijlicht" },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Ribbelglas",
    layout: "Ronde staven",
    finish: "walnoot",
    finishes: ["walnoot"],
    configurator: "walnoot-05",
  },
  {
    slug: "jim",
    name: "Jim",
    tagline: "Ribbelglas, één dunne regel en een greep tot onderaan.",
    description:
      "Een houten greep loopt van heuphoogte door tot onderaan de deur en geeft Jim zijn karakter. Eén dunne regel deelt het ribbelglas, en een smal zijlicht in dezelfde stijl vult de opening. Met stijlen van massief walnoot.",
    image: { src: "/images/deur-jim.jpg", alt: "Taatsdeur Jim in massief walnoot met ribbelglas, een lange houten greep en een zijlicht" },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Ribbelglas",
    layout: "Dunne regel · zijlicht",
    finish: "walnoot",
    finishes: ["walnoot"],
    configurator: "massief-15",
  },
  {
    slug: "jesse",
    name: "Jesse",
    tagline: "Vier vakken ribbelglas rond een verdiept greepvlak.",
    description:
      "Bij Jesse loopt een smalle strook glas over de volle hoogte van de deur. Ernaast delen twee regels het ribbelglas op, met daartussen een greepvlak dat in het massieve walnoot is verdiept.",
    image: { src: "/images/deur-jesse.jpg", alt: "Taatsdeur Jesse in massief walnoot met ribbelglas in vier vakken en een verdiept greepvlak" },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Ribbelglas",
    layout: "Smalle strook · 4 vakken",
    finish: "walnoot",
    finishes: ["walnoot"],
    configurator: "massief-16",
  },
  {
    slug: "lucas",
    name: "Lucas",
    tagline: "Stoer raster met rookglas in massief wengé.",
    description:
      "Lucas heeft een raster van twaalf vakken met slanke roeden op rookglas. Het donkere wengé maakt de deur stoer, de smalle profielen houden hem verfijnd.",
    image: { src: "/images/deur-lucas.jpg", alt: "Taatsdeur Lucas in massief wengé met een raster van twaalf vakken rookglas" },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Rookglas",
    layout: "Raster · 12 vakken",
    finish: "wenge",
    finishes: ["wenge"],
    configurator: "massief-11",
  },
  {
    slug: "mik",
    name: "Mik",
    tagline: "Een groot glasvlak naast een smalle strook met greepvlak.",
    description:
      "Mik zet een groot vlak ribbelglas naast een smalle strook. In die strook komen glas, een verdiept greepvlak en een geribbeld paneel van massief walnoot samen.",
    image: { src: "/images/deur-mik.jpg", alt: "Taatsdeur Mik in massief walnoot met ribbelglas, een smalle strook, een greepvlak en een geribbeld paneel" },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Ribbelglas",
    layout: "Groot vlak · smalle strook",
    finish: "walnoot",
    finishes: ["walnoot"],
    configurator: "massief-14",
  },
  {
    slug: "mees",
    name: "Mees",
    tagline: "Negen vakken, drie soorten glas.",
    description:
      "Mees verdeelt de deur in negen ongelijke vakken met ribbelglas, blokjesglas en helder glas. Zo valt het licht overal net anders, in een rustig raam van massief eiken.",
    image: { src: "/images/deur-mees.jpg", alt: "Draaideur Mees in massief eiken met negen vakken ribbelglas, blokjesglas en helder glas" },
    type: "Draaideur",
    uitvoering: "draaideur",
    glass: "Ribbel-, blokjes- en helder glas",
    layout: "9 vakken",
    finish: "eiken",
    finishes: ["eiken"],
    configurator: "massief-12",
  },
  {
    slug: "merle",
    name: "Merle",
    tagline: "Een ronde boog in massief wengé.",
    description:
      "Bij Merle volgt het hout de boog, van het deurblad tot het kozijn. Slanke roeden verdelen het heldere glas in zes vakken. Als taatsdeur, schuifdeur en roomdivider is het blad recht en ligt de boog in het hout.",
    image: { src: "/images/deur-merle.jpg", alt: "Draaideur Merle in massief wengé met een ronde boog en zes vakken helder glas" },
    type: "Draaideur",
    uitvoering: "draaideur",
    glass: "Helder glas",
    layout: "Boog · 6 vakken",
    finish: "wenge",
    finishes: ["wenge"],
    configurator: "massief-19",
  },
];

export function getGlassDoor(slug: string) {
  return GLASS_DOORS.find((d) => d.slug === slug) ?? null;
}

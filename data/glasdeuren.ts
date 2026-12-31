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
  /** Close-up of the grip and the edge around the glass, with its caption. */
  detail?: { src: string; alt: string; caption: string };
  /** The grip in the photo; another one can be chosen in the configurator. */
  grip?: string;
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
      "Bo is ons rustigste ontwerp: één groot glasvlak in een slanke rand van massief hout, met een houten greep die er los voor lijkt te zweven. Kies ribbelglas als je het zicht wilt verzachten, of helder glas voor een vrij doorkijkje.",
    image: { src: "/images/hout-bo.jpg", alt: "Taatsdeur Bo in massief walnoot met één vlak ribbelglas en de zwevende houten greep Vleugel" },
    detail: { src: "/images/hout-bo-detail.jpg", alt: "Greep Vleugel en de schuine dagkant van Bo in massief walnoot", caption: "Van dichtbij: de houten greep Vleugel zweeft voor de stijl, het hout loopt schuin af naar het glas." },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Ribbelglas of helder glas",
    layout: "Eén vlak",
    grip: "Vleugel",
    finish: "walnoot",
    finishes: ["walnoot", "eiken"],
    configurator: "walnoot-03",
  },
  {
    slug: "guus",
    name: "Guus",
    tagline: "Ronde houten staven voor ribbelglas.",
    description:
      "Ronde staven van massief walnoot lopen over de volle hoogte voor het ribbelglas langs, en de ronde greep doet daaraan mee. Ook het hout rond het glas is zacht gebold. Zo krijgt Guus ritme en diepte, ook in een zijlicht met dezelfde staven.",
    image: { src: "/images/hout-guus.jpg", alt: "Taatsdeur Guus in massief walnoot met ronde staven voor ribbelglas, een ronde houten greep en een zijlicht" },
    detail: { src: "/images/hout-guus-detail.jpg", alt: "Ronde greep, ronde staven en het gebolde hout van Guus in massief walnoot", caption: "Van dichtbij: de ronde greep Rondstaaf naast de staven, met de zachte bolling van het hout rond het glas." },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Ribbelglas",
    layout: "Ronde staven",
    grip: "Rondstaaf",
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
    image: { src: "/images/hout-jim.jpg", alt: "Taatsdeur Jim in massief walnoot met ribbelglas, een lange houten greep en een zijlicht" },
    detail: { src: "/images/hout-jim-detail.jpg", alt: "Lange houten greep en dunne regel van Jim in massief walnoot", caption: "Van dichtbij: de lange greep en de dunne regel. Het hout loopt schuin af naar het glas." },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Ribbelglas",
    layout: "Dunne regel · zijlicht",
    grip: "Lange greep tot onderaan",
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
    image: { src: "/images/hout-jesse.jpg", alt: "Taatsdeur Jesse in massief walnoot met ribbelglas in vier vakken en een verdiept greepvlak" },
    detail: { src: "/images/hout-jesse-detail.jpg", alt: "Verdiept greepvlak en regels met een schuine kant van Jesse in massief walnoot", caption: "Van dichtbij: het verdiepte greepvlak tussen twee regels met een schuine kant." },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Ribbelglas",
    layout: "Smalle strook · 4 vakken",
    grip: "Verdiept greepvlak",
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
    image: { src: "/images/hout-lucas.jpg", alt: "Taatsdeur Lucas in massief wengé met een raster van twaalf vakken rookglas en de houten greep Vleugel" },
    detail: { src: "/images/hout-lucas-detail.jpg", alt: "Greep Vleugel en slanke roeden van Lucas in massief wengé", caption: "Van dichtbij: de greep Vleugel in wengé, met de roeden iets verdiept in de schuine rand." },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Rookglas",
    layout: "Raster · 12 vakken",
    grip: "Vleugel",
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
    image: { src: "/images/hout-mik.jpg", alt: "Taatsdeur Mik in massief walnoot met ribbelglas, een smalle strook, een greepvlak en een geribbeld paneel" },
    detail: { src: "/images/hout-mik-detail.jpg", alt: "Verdiept greepvlak en geribbeld paneel van Mik in massief walnoot", caption: "Van dichtbij: het verdiepte greepvlak en het geribbelde paneel, in een rand die schuin afloopt." },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Ribbelglas",
    layout: "Groot vlak · smalle strook",
    grip: "Verdiept greepvlak",
    finish: "walnoot",
    finishes: ["walnoot"],
    configurator: "massief-14",
  },
  {
    slug: "mees",
    name: "Mees",
    tagline: "Negen vakken, drie soorten glas.",
    description:
      "Mees verdeelt de deur in negen ongelijke vakken met ribbelglas, blokjesglas en helder glas. Zo valt het licht overal net anders, in een rustig raam van massief eiken. De greep Vouw loopt over de volle hoogte mee, als een gevouwen rand in het hout.",
    image: { src: "/images/hout-mees.jpg", alt: "Draaideur Mees in massief eiken met negen vakken glas en een greep over de volle hoogte" },
    detail: { src: "/images/hout-mees-detail.jpg", alt: "Greep Vouw en regels met een schuine kant van Mees in massief eiken", caption: "Van dichtbij: de greep Vouw loopt over de volle hoogte langs de rand, naast de schuine kant van de regels." },
    type: "Draaideur",
    uitvoering: "draaideur",
    glass: "Ribbel-, blokjes- en helder glas",
    layout: "9 vakken",
    grip: "Vouw, over de volle hoogte",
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
    image: { src: "/images/hout-merle.jpg", alt: "Draaideur Merle in massief wengé met een ronde boog, zes vakken helder glas en een ronde houten greep" },
    detail: { src: "/images/hout-merle-detail.jpg", alt: "Ronde houten greep Rondstaaf en slanke roeden van Merle in massief wengé", caption: "Van dichtbij: de ronde greep Rondstaaf in wengé. Ook in de boog loopt het hout schuin af naar het glas." },
    type: "Draaideur",
    uitvoering: "draaideur",
    glass: "Helder glas",
    layout: "Boog · 6 vakken",
    grip: "Rondstaaf",
    finish: "wenge",
    finishes: ["wenge"],
    configurator: "massief-19",
  },
];

export function getGlassDoor(slug: string) {
  return GLASS_DOORS.find((d) => d.slug === slug) ?? null;
}

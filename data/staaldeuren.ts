import type { GlassDoor } from "@/data/glasdeuren";

/**
 * Staalcollectie — the five glass doors with a slim steel profile from
 * Robbert's Lovable design (november 2026), until 23-12-2026 in the
 * Glascollectie. They keep their names; the solid-wood Jesse, Bo, Lucas and
 * Guus are other doors (data/glasdeuren.ts). Images: AI-generated in Lovable,
 * see docs/beelden.md.
 */
export const STEEL_DOORS: GlassDoor[] = [
  {
    slug: "jesse",
    name: "Jesse",
    tagline: "Eén vlak helder glas, verder niets.",
    description:
      "Jesse is ons meest pure ontwerp: een slanke taatsdeur met één doorlopend glasvlak en een haarfijn profiel. De deur lijkt bijna te verdwijnen en laat het licht vrij spel tussen twee ruimtes.",
    image: { src: "/images/glas-jesse.jpg", alt: "Glazen taatsdeur Jesse met één vlak helder glas en een zwart profiel" },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Helder glas",
    layout: "Eén vlak",
    finish: "zwart",
    finishes: ["zwart", "brons", "antraciet", "champagne"],
  },
  {
    slug: "bo",
    name: "Bo",
    tagline: "Ribbelglas dat licht doorlaat en zicht verzacht.",
    description:
      "Bo schuift moeiteloos langs een rail boven de opening. Het verticale ribbelglas geeft privacy zonder de ruimte donker te maken, en het warme bronzen profiel maakt het af.",
    image: { src: "/images/glas-bo.jpg", alt: "Glazen schuifdeur Bo met verticaal ribbelglas en een bronzen profiel" },
    type: "Schuifdeur",
    uitvoering: "schuifdeur",
    glass: "Ribbelglas",
    layout: "Eén vlak",
    finish: "brons",
    finishes: ["brons", "zwart", "champagne"],
  },
  {
    slug: "merle",
    name: "Merle",
    tagline: "Een zachte boog met klassieke roedes.",
    description:
      "Merle combineert een ronde bovenkant met zes heldere glasvakken. Tijdloos en een tikje romantisch, mooi in een gang of als entree naar de woonkamer.",
    image: { src: "/images/glas-merle.jpg", alt: "Glazen draaideur Merle met een boog en zes vakken in een zwart profiel" },
    type: "Draaideur",
    uitvoering: "draaideur",
    glass: "Helder glas",
    layout: "Boog · 6 vakken",
    finish: "zwart",
    finishes: ["zwart", "antraciet", "brons"],
  },
  {
    slug: "lucas",
    name: "Lucas",
    tagline: "Stoer raster in getint glas.",
    description:
      "Lucas is een grote taatsdeur met een raster van twaalf vakken en licht getint grijs glas. Industrieel van karakter, maar dankzij de slanke profielen toch verfijnd.",
    image: { src: "/images/glas-lucas.jpg", alt: "Glazen taatsdeur Lucas met een raster van twaalf vakken in getint glas" },
    type: "Taatsdeur",
    uitvoering: "taatsdeur",
    glass: "Grijs getint glas",
    layout: "Raster · 12 vakken",
    finish: "antraciet",
    finishes: ["antraciet", "zwart"],
  },
  {
    slug: "guus",
    name: "Guus",
    tagline: "Dubbele deuren in satijnglas.",
    description:
      "Guus opent in twee delen en geeft zo een royale doorgang. Het gesatineerde glas zorgt voor rust en privacy, ideaal voor een werkkamer of bibliotheek.",
    image: { src: "/images/glas-guus.jpg", alt: "Dubbele glazen draaideur Guus met satijnglas en een champagnekleurig profiel" },
    type: "Dubbele draaideur",
    uitvoering: "draaideur",
    glass: "Satijnglas",
    layout: "Horizontaal · 4 vakken",
    finish: "champagne",
    finishes: ["champagne", "brons", "zwart"],
  },
];

export function getSteelDoor(slug: string) {
  return STEEL_DOORS.find((d) => d.slug === slug) ?? null;
}

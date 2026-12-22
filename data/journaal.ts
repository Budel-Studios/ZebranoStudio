/**
 * Het Studiojournaal — articles as typed data (no CMS), newest first.
 * Shown on /journaal and /journaal/[slug] while the module `journal` in
 * lib/site.ts is on. Same rule as the rest of the site: no claims about our
 * own supply, certificates or projects that are not in data/feiten.ts, and
 * facts about a material come with a source in `sources`.
 *
 * Inline links in paragraphs and list items: [label](/path or https://…).
 */
import { configuratorHref } from "@/data/configurator";
import type { Img } from "@/lib/images";

export type ArticleSection = {
  title: string;
  paragraphs: string[];
  items?: string[];
};

export type Article = {
  slug: string;
  /** Page title for search results, without the brand. */
  metaTitle: string;
  description: string;
  eyebrow: string;
  title: string;
  intro: string;
  /** ISO dates. Change `updated` only when the content really changes. */
  published: string;
  updated: string;
  image: Img;
  /** Shown under the image; say so when it is not a photo. */
  imageCaption?: string;
  /** Share image, 1200 × 630, under /public. */
  ogImage: { url: string; alt: string };
  facts?: Array<{ label: string; value: string }>;
  sections: ArticleSection[];
  questions?: Array<{ question: string; answer: string[] }>;
  sources?: Array<{ label: string; href: string }>;
};

export const ARTICLES: Article[] = [
  {
    slug: "wenge-hout-binnendeuren",
    metaTitle: "Wengé hout voor binnendeuren: kleur en herkomst",
    description:
      "Wengé is een van de donkerste houtsoorten voor je interieur. Lees hoe het eruitziet in een binnendeur, hoe het verkleurt en waarom herkomst telt.",
    eyebrow: "Materiaal",
    title: "Wengé: donker hout met een verhaal",
    intro:
      "Bijna zwart, met een fijne streep die je pas van dichtbij ziet. Wengé geeft een binnendeur meteen karakter. Het is ook hout waarbij je moet weten waar het vandaan komt. Dit wil je weten voordat je kiest.",
    published: "2026-12-23",
    updated: "2026-12-23",
    image: {
      src: "/images/journaal/wenge-nerf.jpg",
      alt: "Illustratie van drie planken wengé met een donkerbruine, fijn gestreepte nerf",
    },
    imageCaption: "Illustratie: zo loopt de fijne streep in wengé. Echt hout verschilt per plank.",
    ogImage: { url: "/og/journaal-wenge.jpg", alt: "Donkerbruine, fijn gestreepte nerf van wengé" },
    facts: [
      { label: "Botanische naam", value: "Millettia laurentii" },
      { label: "Herkomst", value: "Centraal-Afrika" },
      { label: "Kleur", value: "Donkerbruin met bijna zwarte strepen" },
      { label: "Gewicht", value: "Ongeveer 870 kg per m³, gedroogd" },
      { label: "Rode lijst", value: "Bedreigd (beoordeling uit 1998)" },
    ],
    sections: [
      {
        title: "Wat is wengé?",
        paragraphs: [
          "Wengé is het hout van de Millettia laurentii, een loofboom uit Centraal-Afrika. Vers geschaafd is het middelbruin met bijna zwarte strepen. Met een olie erop wordt het een stuk donkerder, soms bijna zwart.",
          "Het is zwaar en hard hout. Mooi voor een deur die je voelt als je hem opent, maar lastig voor de maker: het maakt gereedschap snel bot en splintert makkelijk. Vakwerk zie je hier dus echt terug.",
        ],
      },
      {
        title: "Zo staat wengé in je interieur",
        paragraphs: [
          "Een deur in wengé is een donker vlak in de kamer. Dat werkt het best als de rest eromheen rustig blijft: lichte wanden, een vloer in eiken of steen, en niet te veel andere donkere houtsoorten.",
        ],
        items: [
          "**Met glas** blijft een donkere deur licht. [Grijs getint glas](/materialenbibliotheek/grijs-getint-glas) sluit mooi aan op de kleur, [helder glas](/materialenbibliotheek/helder-glas) geeft juist contrast.",
          `**Als voorbeeld**: ons ontwerp Lucas, een raster van twaalf vakken met rookglas. [Bekijk Lucas in wengé in 3D](${configuratorHref({ design: "massief-11", exec: "taatsdeur" })}).`,
          "**Als [taatsdeur](/taatsdeuren)** krijgt de streep de ruimte, omdat je een groot en rustig vlak ziet.",
          "**Als [roomdivider](/roomdividers)** tekent het donkere hout een scherpe lijn tussen twee ruimtes, zonder ze af te sluiten.",
        ],
      },
      {
        title: "Verkleurt wengé?",
        paragraphs: [
          "Ja. Veel houtsoorten worden donkerder met de jaren, maar wengé kan in de zon juist lichter worden. Hangt je deur vol in het licht, houd daar dan rekening mee bij de keuze van de afwerking. Vraag ook om een staal en leg dat een tijd op de plek waar de deur komt.",
        ],
      },
      {
        title: "Is wengé bedreigd?",
        paragraphs: [
          "Wengé staat als bedreigd op de rode lijst van de IUCN, de internationale organisatie voor natuurbehoud. Die beoordeling komt uit 1998. Eind 2022 bekeek een groep experts de soort opnieuw. Zij kwamen uit op ‘bijna bedreigd’, een lichtere categorie, als voorstel aan de IUCN. De actuele status vind je op de [rode lijst zelf](https://www.iucnredlist.org/species/33219/9767710).",
          "Verboden is het hout daarmee niet. Wel is het een reden om niet zomaar wengé te kopen. Vanaf 30 december 2026 geldt voor de meeste bedrijven bovendien de Europese ontbossingsverordening (EUDR), en daar valt ook hout onder.",
          "Vraag je leverancier daarom altijd om drie dingen:",
        ],
        items: [
          "de botanische naam en het land van herkomst;",
          "papieren waaruit blijkt dat het hout legaal is gekapt;",
          "een keurmerk zoals FSC of PEFC, met een certificaatnummer dat je kunt controleren.",
        ],
      },
      {
        title: "Alternatieven voor wengé",
        paragraphs: [
          "Wil je de sfeer, maar liever een andere houtsoort? Dan zijn dit goede routes:",
        ],
        items: [
          "**[Noten](/materialenbibliotheek/noten)**: diep, warm bruin met een levendige nerf. Iets lichter en zachter van sfeer dan wengé.",
          "**[Eiken](/materialenbibliotheek/eiken) met een donkere afwerking**: gerookt of zwart gebeitst, met de rustige, rechte nerf van eiken.",
          "**[Zebranofineer](/materialenbibliotheek/zebranofineer)**: als je vooral voor de streep valt. Lichter van kleur en veel uitgesprokener.",
        ],
      },
    ],
    questions: [
      {
        question: "Is wengé hetzelfde als zwart gebeitst eiken?",
        answer: [
          "Nee. Bij wengé zit de donkere kleur in het hout zelf. Bij zwart gebeitst eiken ligt de kleur in de bovenste laag en zie je de nerf van eiken.",
        ],
      },
      {
        question: "Massief wengé of wengéfineer?",
        answer: [
          "Fineer is een dunne laag echt hout op een drager. Je hebt er dus veel minder wengé voor nodig, en de tekening loopt gelijkmatig door over een groot vlak. Massief hout is door en door wengé en kun je later opnieuw schuren.",
        ],
      },
      {
        question: "Hoe onderhoud je een deur van donker hout?",
        answer: [
          "Stof hem regelmatig af met een zachte, droge doek en neem vlekken licht vochtig af. Op donker hout zie je stof en vingers sneller. Een geoliede deur heeft af en toe nieuwe olie nodig.",
        ],
      },
    ],
    sources: [
      { label: "The Wood Database: Wenge", href: "https://www.wood-database.com/wenge/" },
      {
        label: "ATIBT: herbeoordeling van 19 Centraal-Afrikaanse houtsoorten (2022)",
        href: "https://www.atibt.org/en/news/13262/iucn-red-list-update-19-central-african-timber-species-reviewed-by-expert-panel",
      },
      { label: "IUCN Red List: Millettia laurentii", href: "https://www.iucnredlist.org/species/33219/9767710" },
      { label: "Douane: regels voor ontbossingsvrije producten (EUDR)", href: "https://www.douane.nl/onderwerpen/vgem/milieu/eudr/" },
    ],
  },
];

export function getArticle(slug: string) {
  return ARTICLES.find((a) => a.slug === slug) ?? null;
}

const dateFormat = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function articleDate(iso: string) {
  return dateFormat.format(new Date(iso));
}

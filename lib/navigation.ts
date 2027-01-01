import { company } from "@/data/company";
import { UITVOERINGEN } from "@/data/uitvoeringen";
import { IMAGES, PHOTOS, type Img } from "@/lib/images";
import { isModuleOn, type ModuleKey } from "@/lib/site";

/**
 * Navigation — one source for the menu (mega panel + mobile accordion) and
 * the footer, as in the Lovable design: three groups (Deuren, Collecties,
 * Zebrano) plus "Samenwerken". Items tied to a module (lib/site.ts) only appear
 * when that module is on.
 */

export type NavItem = {
  label: string;
  href: string;
  /** Preview image in the mega panel. */
  image?: Img;
  /** One line under the preview image. */
  note?: string;
  module?: ModuleKey;
};

export type NavGroup = {
  id: string;
  label: string;
  intro: string;
  items: NavItem[];
  cta: { label: string; href: string };
};

export const NAV: NavGroup[] = [
  {
    id: "deuren",
    label: "Deuren",
    intro: "Elk ontwerp in vier uitvoeringen. Jij kiest hoe hij opengaat.",
    // The four uitvoeringen (data/uitvoeringen.ts); wandvlak is an option of the draaideur.
    items: UITVOERINGEN.map((u) => ({ label: u.plural, href: u.href, image: u.image, note: u.beweging })),
    // The old menu's "Materialenbibliotheek" pill, with "Bekijk materialen" as fallback when the module is off.
    cta: isModuleOn("materialenbibliotheek")
      ? { label: "Materialenbibliotheek", href: "/materialenbibliotheek" }
      : { label: "Bekijk materialen", href: "/materialen" },
  },
  {
    id: "collecties",
    label: "Collecties",
    intro: "Vijf collecties voor je deur, boiserie voor je wand.",
    items: [
      {
        label: "Glascollectie",
        href: "/collecties/glas",
        image: IMAGES.colGlas,
        note: "Designdeuren van glas: transparantie, elegantie en moderne functionaliteit in één.",
      },
      {
        label: "Staalcollectie",
        href: "/collecties/staal",
        image: IMAGES.colStaal,
        note: "Glazen deuren met een slank stalen profiel, van strak tot klassiek.",
      },
      {
        label: "Fineercollectie",
        href: "/collecties/fineer",
        image: IMAGES.colFineer,
        note: "Houtfineer met rijke texturen, natuurlijke nerven en architectonische precisie.",
      },
      {
        label: "3D-collectie",
        href: "/collecties/3d",
        image: IMAGES.col3d,
        note: "Deuren met diepte: sculpturale oppervlakken die een statement maken.",
      },
      {
        label: "Ateliercollectie",
        href: "/collecties/atelier",
        image: IMAGES.colAtelier,
        note: "Volledig maatwerk, ontworpen in onze studio, zonder grenzen.",
      },
      { label: "Boiserie", href: "/boiserie", image: IMAGES.col3d, note: "Wandpanelen op maat, afgestemd op je deuren." },
    ],
    cta: { label: "Start je ontwerp", href: "/contact" },
  },
  {
    id: "zebrano",
    label: "Zebrano",
    intro: "Twee broers, één passie: hout dat een leven lang meegaat.",
    items: [
      { label: "Ons verhaal", href: "/ons-verhaal", image: PHOTOS.verhaalHero },
      { label: "Ontmoet de makers", href: "/de-makers", image: PHOTOS.makersHero },
      { label: "Bewust vakmanschap", href: "/bewust-vakmanschap", image: PHOTOS.vakmanschapBos },
      { label: "MTB Bouw-familie", href: "/mtb-bouw", image: IMAGES.colAtelier },
      { label: "Service", href: "/service", image: IMAGES.doorTaats },
      { label: "Veelgestelde vragen", href: "/veelgestelde-vragen", image: IMAGES.doorSchuif },
    ],
    cta: { label: "Contact", href: "/contact" },
  },
];

/** Groups with switched-off module items removed. */
export function visibleNav(): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => isModuleOn(i.module)) }));
}

/** Link next to the groups: the partner programme ("Trade" on the original site, "Zakelijk" in Lovable). */
export const samenwerkenLink = { label: "Samenwerken", href: "/architecten" };

/** Drawing tool for our own use (lib/site.ts → MODULES.admin); null when the module is off. */
export const adminLink = isModuleOn("admin") ? { label: "Admin", href: "/admin" } : null;

/** Primary call to action in the menu bar and on every page. */
export const primaryCta = { label: "Vraag een voorstel", href: "/contact" };

/** Button in the menu bar (Robbert, 22-12-2026): the configurator, or the request form when that module is off. */
export const headerCta = isModuleOn("configurator") ? { label: "Configureer", href: "/configurator" } : primaryCta;

/** Footer columns (Lovable design). Links tied to a module only show when it is on (visibleFooterColumns). */
export const footerColumns: Array<{ title: string; links: Array<{ label: string; href: string; module?: ModuleKey }> }> = [
  {
    title: "Deuren",
    links: [
      { label: "Taatsdeuren", href: "/taatsdeuren" },
      { label: "Schuifdeuren", href: "/schuifdeuren" },
      { label: "Draaideuren", href: "/draaideuren" },
      { label: "Roomdividers", href: "/roomdividers" },
      { label: "Materialen", href: "/materialen" },
      { label: "Materialenbibliotheek", href: "/materialenbibliotheek", module: "materialenbibliotheek" },
      { label: "Stel je deur samen", href: "/configurator", module: "configurator" },
    ],
  },
  {
    title: "Zebrano",
    links: [
      { label: "Collecties", href: "/collecties" },
      { label: "Boiserie", href: "/boiserie" },
      { label: "Samenwerken", href: "/architecten" },
      { label: "Ons verhaal", href: "/ons-verhaal" },
      { label: "Ontmoet de makers", href: "/de-makers" },
      { label: "Bewust vakmanschap", href: "/bewust-vakmanschap" },
      { label: "Studiojournaal", href: "/journaal", module: "journal" },
      { label: "Een merk van MTB Bouw", href: "/mtb-bouw" },
    ],
  },
  {
    title: "Service",
    links: [
      { label: "Contact", href: "/contact" },
      { label: "Service", href: "/service" },
      { label: "Veelgestelde vragen", href: "/veelgestelde-vragen" },
      { label: "Algemene voorwaarden", href: "/algemene-voorwaarden" },
      { label: "Privacyverklaring", href: "/privacy" },
      { label: "Cookiebeleid", href: "/cookiebeleid" },
    ],
  },
];

/** Everything in the menu bar that depends on the language. The Dutch one is below, the others come from lib/intl-nav.ts. */
export type HeaderConfig = {
  home: string;
  nav: NavGroup[];
  /** Plain links next to the groups. */
  links: Array<{ label: string; href: string }>;
  cta: { label: string; href: string };
  /** Second button in the mobile menu, when it differs from `cta`. */
  secondCta?: { label: string; href: string };
  phone: string;
  labels: { main: string; open: string; close: string; menu: string; closeShort: string; home: string; call: string };
};

export const headerNl: HeaderConfig = {
  home: "/",
  nav: visibleNav(),
  links: [samenwerkenLink, ...(adminLink ? [adminLink] : [])],
  cta: headerCta,
  secondCta: headerCta !== primaryCta ? primaryCta : undefined,
  phone: company.telefoon,
  labels: {
    main: "Hoofdmenu",
    open: "Menu openen",
    close: "Menu sluiten",
    menu: "Menu",
    closeShort: "Sluiten",
    home: "Zebrano Studio, naar de homepage",
    call: "Bel ons",
  },
};

export type FooterConfig = {
  home: string;
  line: string;
  cta: { label: string; href: string };
  columns: Array<{ title: string; links: Array<{ label: string; href: string }> }>;
  phone: string;
  /** Country under the address, on the German and English pages. */
  country?: string;
  labels: { contact: string; visit: string; home: string; tradeName: string; languages: string };
};

export function footerNl(): FooterConfig {
  return {
    home: "/",
    line: "Luxe deuren, voor iedereen bereikbaar.",
    cta: { label: "Bekijk de collecties", href: "/collecties" },
    columns: visibleFooterColumns(),
    phone: company.telefoon,
    labels: {
      contact: "Contact",
      visit: "Bezoek op afspraak",
      home: "Zebrano Studio, naar de homepage",
      tradeName: "een handelsnaam van",
      languages: "Taal",
    },
  };
}

export function visibleFooterColumns() {
  return footerColumns.map((c) => ({ ...c, links: c.links.filter((l) => isModuleOn(l.module)) }));
}

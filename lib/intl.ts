import { GLASS_DOORS } from "@/data/glasdeuren";
import { STEEL_DOORS } from "@/data/staaldeuren";
import type { UitvoeringSlug } from "@/data/uitvoeringen";

/**
 * Languages. Dutch is the main site at the root; German (/de) and English
 * (/en) are a smaller set of pages with their own addresses in that language.
 * One table says which pages exist and how they belong together: routes,
 * hreflang, sitemap and the language links all follow from it.
 */
export type IntlLang = "de" | "en";
export type Lang = "nl" | IntlLang;
export const INTL_LANGS: IntlLang[] = ["de", "en"];
export const LANG_NAMES: Record<Lang, string> = { nl: "Nederlands", de: "Deutsch", en: "English" };

export type PageKey =
  | "home"
  | `door:${UitvoeringSlug}`
  | "collections"
  | "collection:glas"
  | "collection:staal"
  | `design:glas:${string}`
  | `design:staal:${string}`
  | "trade"
  | "faq"
  | "contact"
  | "thanks"
  | "privacy"
  | "imprint";

/** Path per language; `null` where the page does not exist. */
const ROUTES = new Map<PageKey, Record<Lang, string | null>>([
  ["home", { nl: "/", de: "/de", en: "/en" }],
  ["door:taatsdeur", { nl: "/taatsdeuren", de: "/de/pivottueren", en: "/en/pivot-doors" }],
  ["door:schuifdeur", { nl: "/schuifdeuren", de: "/de/schiebetueren", en: "/en/sliding-doors" }],
  ["door:draaideur", { nl: "/draaideuren", de: "/de/drehtueren", en: "/en/hinged-doors" }],
  ["door:roomdivider", { nl: "/roomdividers", de: "/de/raumteiler", en: "/en/room-dividers" }],
  ["collections", { nl: "/collecties", de: "/de/kollektionen", en: "/en/collections" }],
  ["collection:glas", { nl: "/collecties/glas", de: "/de/kollektionen/glas", en: "/en/collections/glass" }],
  ["collection:staal", { nl: "/collecties/staal", de: "/de/kollektionen/stahl", en: "/en/collections/steel" }],
  ...GLASS_DOORS.map((d): [PageKey, Record<Lang, string>] => [
    `design:glas:${d.slug}`,
    { nl: `/collecties/glas/${d.slug}`, de: `/de/kollektionen/glas/${d.slug}`, en: `/en/collections/glass/${d.slug}` },
  ]),
  ...STEEL_DOORS.map((d): [PageKey, Record<Lang, string>] => [
    `design:staal:${d.slug}`,
    { nl: `/collecties/staal/${d.slug}`, de: `/de/kollektionen/stahl/${d.slug}`, en: `/en/collections/steel/${d.slug}` },
  ]),
  ["trade", { nl: "/architecten", de: "/de/architekten", en: "/en/architects" }],
  ["faq", { nl: "/veelgestelde-vragen", de: "/de/haeufige-fragen", en: "/en/faq" }],
  ["contact", { nl: "/contact", de: "/de/kontakt", en: "/en/contact" }],
  ["thanks", { nl: null, de: "/de/danke", en: "/en/thank-you" }],
  ["privacy", { nl: "/privacy", de: "/de/datenschutz", en: "/en/privacy" }],
  ["imprint", { nl: null, de: "/de/impressum", en: "/en/legal-notice" }],
]);

/** Pages that are not indexed and stay out of the sitemap. */
const NOINDEX = new Set<PageKey>(["thanks"]);
export const isIndexed = (key: PageKey) => !NOINDEX.has(key);

export const intlKeys = [...ROUTES.keys()];

export function intlPath(lang: IntlLang, key: PageKey): string {
  const path = ROUTES.get(key)?.[lang];
  if (!path) throw new Error(`No ${lang} page for ${key}`);
  return path;
}

/** The page behind /de/… or /en/…, from the segments after the language. */
export function resolveIntl(lang: IntlLang, slug: string[] = []): PageKey | undefined {
  const path = ["", lang, ...slug].join("/");
  return intlKeys.find((k) => ROUTES.get(k)![lang] === path);
}

/**
 * hreflang for a page, from its path in any language. Undefined when the page
 * exists in one language only. x-default is the English page.
 */
export function languageAlternates(path: string): Record<string, string> | undefined {
  const row = [...ROUTES.values()].find((r) => Object.values(r).includes(path));
  if (!row) return undefined;
  const found = (["nl", "de", "en"] as Lang[]).filter((l) => row[l]);
  if (found.length < 2) return undefined;
  return { ...Object.fromEntries(found.map((l) => [l, row[l]!])), ...(row.en ? { "x-default": row.en } : {}) };
}

/** All pages with their address per language, for the language links in the footer. */
export const languageRows = [...ROUTES.values()];

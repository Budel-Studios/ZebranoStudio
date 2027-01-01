import type { MetadataRoute } from "next";
import { collecties } from "@/data/collecties";
import { GLASS_DOORS } from "@/data/glasdeuren";
import { STEEL_DOORS } from "@/data/staaldeuren";
import { ARTICLES } from "@/data/journaal";
import { MATERIALS } from "@/data/materialenbibliotheek";
import { doorPages } from "@/data/producten";
import { INTL_LANGS, intlKeys, intlPath, isIndexed, languageAlternates } from "@/lib/intl";
import { isModuleOn, SITE_URL } from "@/lib/site";

/**
 * Sitemap: only published, canonical, indexable URLs that return 200.
 * `lastModified` is the date of the last real content change — update it when
 * you change a page's content, not on every deploy. Flow pages (/bedankt) and
 * switched-off modules are left out on purpose.
 */
const CONTENT_UPDATED = "2026-12-23";
/** Glass collection, library and configurator: profiles, grips and new photos. */
const GLASS_UPDATED = "2026-12-31";
/** German and English pages. */
const INTL_UPDATED = "2027-01-01";
const isGlassUpdate = (path: string) => /^\/(collecties\/glas|materialenbibliotheek|configurator)(\/|$)/.test(path);

/** The main photos of a page, for Google Images. */
const IMAGES = new Map<string, string[]>([
  ...doorPages.map((p): [string, string[]] => [`/${p.slug}`, [p.hero.src]]),
  ...collecties.map((c): [string, string[]] => [`/collecties/${c.slug}`, [c.hero.src]]),
  ...GLASS_DOORS.map((d): [string, string[]] => [`/collecties/glas/${d.slug}`, [d.image.src, ...(d.detail ? [d.detail.src] : [])]]),
  ...STEEL_DOORS.map((d): [string, string[]] => [`/collecties/staal/${d.slug}`, [d.image.src]]),
]);

const paths: string[] = [
  "/",
  ...doorPages.map((p) => `/${p.slug}`),
  "/materialen",
  ...(isModuleOn("materialenbibliotheek")
    ? ["/materialenbibliotheek", ...MATERIALS.map((m) => `/materialenbibliotheek/${m.slug}`)]
    : []),
  ...(isModuleOn("configurator") ? ["/configurator"] : []),
  "/collecties",
  ...collecties.map((c) => `/collecties/${c.slug}`),
  ...GLASS_DOORS.map((d) => `/collecties/glas/${d.slug}`),
  ...STEEL_DOORS.map((d) => `/collecties/staal/${d.slug}`),
  "/architecten",
  "/ons-verhaal",
  "/de-makers",
  "/bewust-vakmanschap",
  "/mtb-bouw",
  "/service",
  "/veelgestelde-vragen",
  "/contact",
  "/privacy",
  "/algemene-voorwaarden",
  "/cookiebeleid",
];

const absolute = (path: string) => (path === "/" ? SITE_URL : `${SITE_URL}${path}`);

/** The same page in the other languages (hreflang), when there is one. */
function languages(path: string) {
  const found = languageAlternates(path);
  return found ? { alternates: { languages: Object.fromEntries(Object.entries(found).map(([l, p]) => [l, absolute(p)])) } } : {};
}

const images = (path: string) => (IMAGES.has(path) ? { images: IMAGES.get(path)!.map((src) => `${SITE_URL}${src}`) } : {});

/** /de and /en; the photos are those of the Dutch page. */
function intlPages(): MetadataRoute.Sitemap {
  return INTL_LANGS.flatMap((lang) =>
    intlKeys.filter(isIndexed).map((key) => {
      const path = intlPath(lang, key);
      const nl = languageAlternates(path)?.nl;
      return { url: absolute(path), lastModified: new Date(INTL_UPDATED), ...languages(path), ...(nl ? images(nl) : {}) };
    }),
  );
}

export default function sitemap(): MetadataRoute.Sitemap {
  const dutch = paths.map((path) => ({
    url: absolute(path),
    lastModified: new Date(isGlassUpdate(path) ? GLASS_UPDATED : CONTENT_UPDATED),
    ...languages(path),
    ...images(path),
  }));
  const pages = [...dutch, ...intlPages()];
  if (!isModuleOn("journal")) return pages;
  const latest = ARTICLES.map((a) => a.updated).sort().at(-1) ?? CONTENT_UPDATED;
  return [
    ...pages,
    { url: `${SITE_URL}/journaal`, lastModified: new Date(latest) },
    ...ARTICLES.map((a) => ({ url: `${SITE_URL}/journaal/${a.slug}`, lastModified: new Date(a.updated) })),
  ];
}

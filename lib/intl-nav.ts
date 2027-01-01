import { company } from "@/data/company";
import { getCopy } from "@/data/intl";
import { UITVOERINGEN } from "@/data/uitvoeringen";
import { IMAGES } from "@/lib/images";
import { intlPath, type IntlLang } from "@/lib/intl";
import type { FooterConfig, HeaderConfig } from "@/lib/navigation";

/** Menu bar and footer of the German and English pages: same design, fewer links. */
export function headerFor(lang: IntlLang): HeaderConfig {
  const t = getCopy(lang);
  const c = t.collections.items;
  const request = { label: t.ui.request, href: intlPath(lang, "contact") };
  return {
    home: intlPath(lang, "home"),
    nav: [
      {
        id: "doors",
        label: t.nav.doors,
        intro: t.nav.doorsIntro,
        items: UITVOERINGEN.map(({ slug, image }) => ({
          label: t.doors[slug].plural,
          href: intlPath(lang, `door:${slug}`),
          image: { src: image.src, alt: t.doors[slug].alt },
          note: t.doors[slug].motion,
        })),
        cta: request,
      },
      {
        id: "collections",
        label: t.nav.collections,
        intro: t.nav.collectionsIntro,
        items: [
          { label: c.glas.name, href: intlPath(lang, "collection:glas"), image: { src: IMAGES.colGlas.src, alt: c.glas.alt }, note: c.glas.tagline },
          { label: c.staal.name, href: intlPath(lang, "collection:staal"), image: { src: IMAGES.colStaal.src, alt: c.staal.alt }, note: c.staal.tagline },
        ],
        cta: { label: t.ui.allCollections, href: intlPath(lang, "collections") },
      },
    ],
    links: [
      { label: t.nav.trade, href: intlPath(lang, "trade") },
      { label: t.nav.faq, href: intlPath(lang, "faq") },
    ],
    cta: request,
    phone: company.telefoonInt,
    labels: {
      main: t.ui.mainMenu,
      open: t.ui.openMenu,
      close: t.ui.closeMenu,
      menu: t.ui.menu,
      closeShort: t.ui.close,
      home: t.ui.toHome,
      call: t.contact.phone,
    },
  };
}

export function footerFor(lang: IntlLang): FooterConfig {
  const t = getCopy(lang);
  const c = t.collections.items;
  return {
    home: intlPath(lang, "home"),
    line: t.footerLine,
    cta: { label: t.ui.viewCollections, href: intlPath(lang, "collections") },
    columns: [
      { title: t.nav.doors, links: UITVOERINGEN.map(({ slug }) => ({ label: t.doors[slug].plural, href: intlPath(lang, `door:${slug}`) })) },
      {
        title: t.nav.collections,
        links: [
          { label: t.ui.allCollections, href: intlPath(lang, "collections") },
          { label: c.glas.name, href: intlPath(lang, "collection:glas") },
          { label: c.staal.name, href: intlPath(lang, "collection:staal") },
          { label: t.nav.trade, href: intlPath(lang, "trade") },
        ],
      },
      {
        title: t.ui.service,
        links: [
          { label: t.ui.request, href: intlPath(lang, "contact") },
          { label: t.faq.h1, href: intlPath(lang, "faq") },
          { label: t.privacy.meta.title, href: intlPath(lang, "privacy") },
          { label: t.imprint.meta.title, href: intlPath(lang, "imprint") },
          { label: t.ui.terms, href: "/algemene-voorwaarden" },
        ],
      },
    ],
    phone: company.telefoonInt,
    country: t.ui.country,
    labels: { contact: t.contact.label, visit: t.ui.visit, home: t.ui.toHome, tradeName: t.ui.tradeName, languages: t.ui.languages },
  };
}

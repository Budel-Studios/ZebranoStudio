import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DESIGNS, designAlt, type DesignCollection } from "@/components/intl/cards";
import { IntlCollection, IntlCollections, IntlDesign } from "@/components/intl/collections";
import { IntlDoor } from "@/components/intl/door";
import { IntlHome } from "@/components/intl/home";
import { IntlContact, IntlFaq, IntlLegal, IntlThanks, IntlTrade } from "@/components/intl/info";
import { fill, getCopy } from "@/data/intl";
import type { Meta } from "@/data/intl/types";
import { UITVOERINGEN, type UitvoeringSlug } from "@/data/uitvoeringen";
import { IMAGES } from "@/lib/images";
import { intlKeys, intlPath, isIndexed, resolveIntl, type IntlLang, type PageKey } from "@/lib/intl";
import { metaDescription, pageMetadata } from "@/lib/seo";
import { shareImage } from "@/lib/share-images";
import { SITE_NAME, SITE_URL } from "@/lib/site";

/** One German or English page: finds the page behind the address and shows it. */
export function IntlPage({ lang, slug }: { lang: IntlLang; slug?: string[] }) {
  const key = resolveIntl(lang, slug);
  if (!key) notFound();
  const [kind, a, b] = key.split(":") as [string, string, string];
  switch (kind) {
    case "home":
      return <IntlHome lang={lang} />;
    case "door":
      return <IntlDoor lang={lang} slug={a as UitvoeringSlug} />;
    case "collections":
      return <IntlCollections lang={lang} />;
    case "collection":
      return <IntlCollection lang={lang} collection={a as DesignCollection} />;
    case "design":
      return <IntlDesign lang={lang} collection={a as DesignCollection} slug={b} />;
    case "trade":
      return <IntlTrade lang={lang} />;
    case "faq":
      return <IntlFaq lang={lang} />;
    case "contact":
      return <IntlContact lang={lang} />;
    case "thanks":
      return <IntlThanks lang={lang} />;
    case "privacy":
    case "imprint":
      return <IntlLegal lang={lang} page={kind} />;
    default:
      notFound();
  }
}

/** Title, description and photo per page. */
function pageInfo(lang: IntlLang, key: PageKey): { meta: Meta; photo?: { src: string; alt: string } } {
  const t = getCopy(lang);
  const [kind, a, b] = key.split(":") as [string, string, string];
  switch (kind) {
    case "door":
      return {
        meta: t.doors[a as UitvoeringSlug].meta,
        photo: { src: UITVOERINGEN.find((u) => u.slug === a)!.image.src, alt: t.doors[a as UitvoeringSlug].alt },
      };
    case "collections":
      return { meta: t.collections.meta, photo: { src: IMAGES.colFineer.src, alt: t.collections.items.fineer.alt } };
    case "collection": {
      const c = a as DesignCollection;
      return { meta: t.collectionPages[c].meta, photo: { src: (c === "glas" ? IMAGES.colGlas : IMAGES.colStaal).src, alt: t.collections.items[c].alt } };
    }
    case "design": {
      const c = a as DesignCollection;
      const door = DESIGNS[c].find((d) => d.slug === b)!;
      const d = t.designs[c][b]!;
      return {
        meta: { title: fill(t.designPage.metaTitle[c], door.name), description: metaDescription(`${door.name}: ${d.tagline}`, t.designPage.metaTail) },
        photo: { src: door.image.src, alt: designAlt(lang, c, door) },
      };
    }
    case "trade":
      return { meta: t.trade.meta, photo: { src: IMAGES.doorWandvlak.src, alt: t.trade.alt } };
    case "faq":
      return { meta: t.faq.meta };
    case "contact":
      return { meta: t.contact.meta };
    case "thanks":
      return { meta: { title: t.thanks.title, description: t.thanks.title } };
    case "privacy":
      return { meta: t.privacy.meta };
    case "imprint":
      return { meta: t.imprint.meta };
    default:
      return { meta: t.home.meta };
  }
}

export function intlMetadata(lang: IntlLang, slug?: string[]): Metadata {
  const key = resolveIntl(lang, slug);
  if (!key) return {};
  const t = getCopy(lang);
  const { meta, photo } = pageInfo(lang, key);
  return pageMetadata({
    ...(key === "home" ? { absoluteTitle: meta.title } : { title: meta.title }),
    description: meta.description,
    path: intlPath(lang, key),
    noindex: !isIndexed(key),
    locale: t.ogLocale,
    image: shareImage(photo ?? { src: IMAGES.heroTaats.src, alt: t.home.heroAlt }),
  });
}

/** Segments after /de or /en of every page. */
export const intlParams = (lang: IntlLang) => intlKeys.map((key) => ({ slug: intlPath(lang, key).split("/").slice(2) }));

export function intlLayoutMetadata(lang: IntlLang): Metadata {
  const { title, description } = getCopy(lang).home.meta;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${SITE_NAME}` },
    description,
    applicationName: SITE_NAME,
    robots: { index: true, follow: true },
    verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
  };
}

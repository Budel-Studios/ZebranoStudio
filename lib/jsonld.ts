import { company } from "@/data/company";
import type { Article } from "@/data/journaal";
import { SITE_NAME, SITE_URL } from "@/lib/site";

/**
 * Structured data. One organisation node with a fixed @id, referenced from
 * page-level nodes. Zebrano Studio is a trade name of MTB Bouw B.V.
 * No FAQPage schema (Google no longer shows FAQ results) and no ratings.
 */

export const ORG_ID = `${SITE_URL}/#organization`;

export function organizationSchema(description?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    "@id": ORG_ID,
    name: SITE_NAME,
    legalName: company.entiteit,
    url: SITE_URL,
    logo: `${SITE_URL}/brand/logo-512.png`,
    image: `${SITE_URL}/og/default.jpg`,
    description:
      description ??
      "Exclusieve binnendeuren op maat: elk ontwerp als taatsdeur, schuifdeur, draaideur (ook wandvlak) of roomdivider, en boiserie.",
    email: company.email,
    telephone: company.telefoonHref,
    address: {
      "@type": "PostalAddress",
      streetAddress: company.adres,
      postalCode: company.postcode,
      addressLocality: company.plaats,
      addressCountry: "NL",
    },
    areaServed: { "@type": "Country", name: "Nederland" },
    parentOrganization: {
      "@type": "Organization",
      name: company.moeder,
      legalName: company.entiteit,
      url: "https://www.mtbbouw.com",
    },
    sameAs: [company.instagram, company.pinterest],
  };
}

export function breadcrumbSchema(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.path === "/" ? SITE_URL : `${SITE_URL}${item.path}`,
    })),
  };
}

export function serviceSchema({
  name,
  description,
  path,
  area = "Nederland",
}: {
  name: string;
  description: string;
  path: string;
  /** The Netherlands, in the language of the page. */
  area?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    description,
    url: `${SITE_URL}${path}`,
    provider: { "@id": ORG_ID },
    areaServed: { "@type": "Country", name: area },
  };
}

export function articleSchema(article: Article) {
  const url = `${SITE_URL}/journaal/${article.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.description,
    image: [`${SITE_URL}${article.image.src}`, `${SITE_URL}${article.ogImage.url}`],
    datePublished: article.published,
    dateModified: article.updated,
    inLanguage: "nl-NL",
    mainEntityOfPage: url,
    author: { "@type": "Organization", "@id": ORG_ID, name: SITE_NAME, url: SITE_URL },
    publisher: { "@id": ORG_ID },
  };
}

/** Serialise for a <script type="application/ld+json"> tag. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

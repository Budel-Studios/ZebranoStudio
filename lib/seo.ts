import type { Metadata } from "next";
import { languageAlternates } from "@/lib/intl";
import { SITE_NAME } from "@/lib/site";

/**
 * Per-page metadata helper (same pattern as De Kozijnstudio). Every indexable
 * route gets its own title, description and absolute self-canonical
 * (resolved against metadataBase = SITE_URL), plus a complete Open Graph /
 * Twitter block — Next.js replaces (not merges) a parent's openGraph object.
 *
 * `title` is the page part only; the root layout template appends
 * " | Zebrano Studio". Pass `absoluteTitle` to set the full title yourself.
 */

export const DEFAULT_OG_IMAGE = {
  url: "/og/default.jpg",
  width: 1200,
  height: 630,
  alt: "Zebrano Studio — exclusieve binnendeuren op maat",
};

/** Google shows roughly this many characters of a description. */
const DESCRIPTION_MAX = 160;

/**
 * Description from page text: `extra` is added only if it still fits. Text
 * that is too long itself ends at the last whole sentence that fits.
 */
export function metaDescription(text: string, extra: string): string {
  const full = `${text} ${extra}`;
  if (full.length <= DESCRIPTION_MAX) return full;
  if (text.length <= DESCRIPTION_MAX) return text;
  const cut = text.slice(0, DESCRIPTION_MAX);
  const sentence = cut.lastIndexOf(". ");
  return sentence > 60 ? cut.slice(0, sentence + 1) : `${cut.slice(0, cut.lastIndexOf(" ", DESCRIPTION_MAX - 1))}…`;
}

export function pageMetadata({
  title,
  absoluteTitle,
  description,
  path,
  noindex = false,
  type = "website",
  image,
  locale = "nl_NL",
}: {
  title?: string;
  absoluteTitle?: string;
  description: string;
  /** Route path starting with "/", without trailing slash ("/" for home). */
  path: string;
  noindex?: boolean;
  type?: "website" | "article";
  /** Optional page-specific share image (path under /public). */
  image?: { url: string; alt: string };
  /** Open Graph locale of the page. */
  locale?: string;
}): Metadata {
  const fullTitle = absoluteTitle ?? `${title} | ${SITE_NAME}`;
  const og = image ? { ...image, width: 1200, height: 630 } : DEFAULT_OG_IMAGE;
  return {
    title: absoluteTitle ? { absolute: absoluteTitle } : title,
    description,
    // hreflang for pages that also exist in German or English (lib/intl.ts).
    alternates: { canonical: path, ...(noindex ? {} : { languages: languageAlternates(path) }) },
    openGraph: {
      title: fullTitle,
      description,
      url: path,
      siteName: SITE_NAME,
      locale,
      type,
      images: [og],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [og.url],
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

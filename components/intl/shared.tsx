import { CtaSection, type Crumb } from "@/components/ui/primitives";
import { company } from "@/data/company";
import { getCopy } from "@/data/intl";
import { intlPath, type IntlLang } from "@/lib/intl";

/** First breadcrumb: the homepage in this language. */
export const homeCrumb = (lang: IntlLang): Crumb => ({ name: getCopy(lang).ui.home, path: intlPath(lang, "home") });

/** The green closing block in this language. */
export function IntlCta({ lang }: { lang: IntlLang }) {
  const t = getCopy(lang);
  return (
    <CtaSection
      {...t.cta}
      cta={{ label: t.ui.request, href: intlPath(lang, "contact") }}
      call={`${t.ui.call} ${company.telefoonInt}`}
    />
  );
}

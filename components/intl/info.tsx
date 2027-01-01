import Link from "next/link";
import { ArrowUpRight, Phone } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons";
import { DESIGNS } from "@/components/intl/cards";
import { NumberedList } from "@/components/intl/home";
import { IntlRequestForm } from "@/components/intl/request-form";
import { homeCrumb, IntlCta } from "@/components/intl/shared";
import { LEGAL_REVIEWED, LegalPage } from "@/components/legal-page";
import { Arrow } from "@/components/ui/arrow";
import { button } from "@/components/ui/button";
import { ConceptNotice } from "@/components/ui/concept-notice";
import { FaqList } from "@/components/ui/faq-list";
import { Breadcrumbs, container, DotTitle, Eyebrow, PageHeader, PageHero, SplitIntro } from "@/components/ui/primitives";
import { company } from "@/data/company";
import { isVerified } from "@/data/feiten";
import { getCopy } from "@/data/intl";
import { UITVOERINGEN } from "@/data/uitvoeringen";
import { IMAGES } from "@/lib/images";
import { intlPath, type IntlLang } from "@/lib/intl";
import { cn } from "@/lib/utils";

export function IntlTrade({ lang }: { lang: IntlLang }) {
  const t = getCopy(lang);
  return (
    <>
      <PageHero
        eyebrow={t.trade.eyebrow}
        title={t.trade.h1}
        intro={<p>{t.trade.intro}</p>}
        image={{ src: IMAGES.doorWandvlak.src, alt: t.trade.alt }}
        crumbs={[{ name: t.nav.trade, path: intlPath(lang, "trade") }]}
        home={homeCrumb(lang)}
      >
        <div className="flex flex-wrap items-center gap-4">
          <Link href={`${intlPath(lang, "contact")}?client=business`} className={button()}>
            {t.trade.cta} <Arrow />
          </Link>
          <a href={`tel:${company.telefoonHref}`} className={button({ variant: "text" })}>
            {t.ui.orCall} {company.telefoonInt}
          </a>
        </div>
      </PageHero>
      <section className={cn(container, "pb-24 lg:pb-32")}>
        <SplitIntro eyebrow={t.trade.eyebrow} title={t.trade.split.title}>
          <p>{t.trade.split.text}</p>
        </SplitIntro>
        <NumberedList items={t.trade.benefits} className="lg:grid-cols-4" />
      </section>
      <IntlCta lang={lang} />
    </>
  );
}

function Draft({ lang }: { lang: IntlLang }) {
  const t = getCopy(lang);
  return (
    <ConceptNotice label={t.legal.draft}>
      {t.legal.concept}{" "}
      <a href={`mailto:${company.email}`} className="link-line">
        {company.email}
      </a>
      .
    </ConceptNotice>
  );
}

export function IntlFaq({ lang }: { lang: IntlLang }) {
  const t = getCopy(lang);
  return (
    <>
      <PageHeader
        eyebrow={t.ui.service}
        title={t.faq.h1}
        intro={<p>{t.faq.intro}</p>}
        crumbs={[{ name: t.faq.h1, path: intlPath(lang, "faq") }]}
        home={homeCrumb(lang)}
      />
      <div className={cn(container, "max-w-5xl pb-24 pt-10 lg:pb-32")}>
        {!isVerified("servicevoorwaarden") && (
          <div className="mb-12">
            <Draft lang={lang} />
          </div>
        )}
        <FaqList items={t.faq.items} />
      </div>
      <IntlCta lang={lang} />
    </>
  );
}

const row = "group flex items-center justify-between gap-6 border-b py-5";

export function IntlContact({ lang }: { lang: IntlLang }) {
  const t = getCopy(lang);
  const subjects = Object.fromEntries([
    ...(["glas", "staal"] as const).flatMap((c) => DESIGNS[c].map((d) => [`${c}-${d.slug}`, `${d.name} (${t.collections.items[c].name})`])),
    ...UITVOERINGEN.map(({ slug }) => [slug, t.doors[slug].plural]),
    ["flush", t.doorPage.flush],
  ]);
  const lines = [
    { href: `tel:${company.telefoonHref}`, label: t.contact.phone, value: company.telefoonInt, icon: <Phone strokeWidth={1.25} aria-hidden className="size-5 text-copper" /> },
    { href: `https://wa.me/${company.whatsappHref}`, label: "WhatsApp", value: company.whatsapp, icon: <WhatsAppIcon aria-hidden className="size-5 text-copper" /> },
  ];
  return (
    <section className={cn(container, "pb-24 pt-32 lg:pb-32 lg:pt-40")}>
      <Breadcrumbs items={[{ name: t.contact.label, path: intlPath(lang, "contact") }]} home={homeCrumb(lang)} />
      <div className="grid gap-14 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <Eyebrow>{t.contact.label}</Eyebrow>
          <h1 className="mt-6 text-5xl leading-[1.02] sm:text-6xl lg:text-7xl">{t.contact.h1}</h1>
          <p className="mt-8 max-w-md text-lg leading-relaxed text-muted-foreground">{t.contact.intro}</p>
          <div className="mt-12 border-t">
            {lines.map((l) => (
              <a key={l.label} href={l.href} className={row} {...(l.href.startsWith("https") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                <span className="flex items-center gap-4">
                  {l.icon}
                  <span>
                    <span className="block text-[0.6875rem] uppercase tracking-[0.2em] text-muted-foreground">{l.label}</span>
                    <span className="mt-1 block font-display text-2xl font-light">
                      <span className="link-line">{l.value}</span>
                    </span>
                  </span>
                </span>
                <ArrowUpRight strokeWidth={1.25} aria-hidden className="size-4 text-muted-foreground" />
              </a>
            ))}
            <p className="pt-5 text-sm leading-relaxed text-muted-foreground">
              {company.naam} · {company.adres}, {company.postcodePlaats}, {t.ui.country} · {t.ui.visit}
              <br />
              <a href={`mailto:${company.email}`} className="link-line text-foreground">
                {company.email}
              </a>
            </p>
          </div>
        </div>
        <div className="lg:col-span-7">
          <div className="rounded-sm border bg-card p-6 sm:p-10 lg:p-12">
            <Eyebrow>{t.ui.request}</Eyebrow>
            <h2 className="mb-10 mt-5 text-3xl sm:text-4xl">{t.contact.formTitle}</h2>
            <IntlRequestForm
              form={{ lang, copy: t.form, privacyHref: intlPath(lang, "privacy"), thanksHref: intlPath(lang, "thanks") }}
              subjects={subjects}
              as={Object.fromEntries(UITVOERINGEN.map(({ slug }) => [slug, t.doors[slug].as]))}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function IntlThanks({ lang }: { lang: IntlLang }) {
  const t = getCopy(lang);
  return (
    <section className="flex min-h-[80vh] items-center justify-center px-4 pb-24 pt-36">
      <div className="max-w-xl animate-rise text-center">
        <h1 className="text-5xl leading-[1.02] sm:text-6xl">
          <DotTitle>{t.thanks.title}</DotTitle>
        </h1>
        <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
          {t.thanks.text}{" "}
          <a href={`tel:${company.telefoonHref}`} className="link-line text-foreground">
            {company.telefoonInt}
          </a>
          .
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href={intlPath(lang, "home")} className={button()}>
            {t.thanks.back} <Arrow />
          </Link>
          <Link href={intlPath(lang, "collections")} className={button({ variant: "outline" })}>
            {t.ui.viewCollections}
          </Link>
        </div>
      </div>
    </section>
  );
}

export function IntlLegal({ lang, page }: { lang: IntlLang; page: "privacy" | "imprint" }) {
  const t = getCopy(lang);
  return (
    <LegalPage
      doc={t[page]}
      path={intlPath(lang, page)}
      concept={page === "privacy" && !LEGAL_REVIEWED}
      words={{
        eyebrow: t.legal.eyebrow,
        updated: `${t.legal.updated} ${t.legal.updatedOn}`,
        contents: t.legal.contents,
        draft: t.legal.draft,
        concept: (
          <>
            {t.legal.concept}{" "}
            <a href={`mailto:${company.email}`} className="link-line">
              {company.email}
            </a>
            .
          </>
        ),
        home: homeCrumb(lang),
      }}
    />
  );
}

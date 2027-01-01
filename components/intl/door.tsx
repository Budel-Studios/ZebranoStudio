import Image from "next/image";
import Link from "next/link";
import { DesignCards, designAlt, DESIGNS, DoorCards, DoorTabs } from "@/components/intl/cards";
import { IntlCta, homeCrumb } from "@/components/intl/shared";
import { Arrow } from "@/components/ui/arrow";
import { button } from "@/components/ui/button";
import { container, Eyebrow, JsonLd, PageHero, SectionHeading } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/reveal";
import { company } from "@/data/company";
import { configuratorHref } from "@/data/configurator";
import { getGlassDoor } from "@/data/glasdeuren";
import { fill, getCopy } from "@/data/intl";
import type { TextBlock } from "@/data/intl/types";
import { UITVOERINGEN, type UitvoeringSlug } from "@/data/uitvoeringen";
import { IMAGES } from "@/lib/images";
import { intlPath, type IntlLang } from "@/lib/intl";
import { serviceSchema } from "@/lib/jsonld";
import { isModuleOn } from "@/lib/site";
import { cn } from "@/lib/utils";

/** The designs whose close-up goes with the two lower text blocks. */
const DETAILS: Record<UitvoeringSlug, [string, string]> = {
  taatsdeur: ["bo", "mik"],
  schuifdeur: ["jesse", "lucas"],
  draaideur: ["merle", "jim"],
  roomdivider: ["mees", "guus"],
};

/** German and English page of one door type, as components/door/door-page.tsx. */
export function IntlDoor({ lang, slug }: { lang: IntlLang; slug: UitvoeringSlug }) {
  const t = getCopy(lang);
  const d = t.doors[slug];
  const path = intlPath(lang, `door:${slug}`);
  const contact = intlPath(lang, "contact");
  const nr = UITVOERINGEN.findIndex((u) => u.slug === slug);
  return (
    <>
      <PageHero
        eyebrow={`${t.doorPage.type} ${String(nr + 1).padStart(2, "0")} / 04`}
        title={d.h1}
        intro={<p>{d.intro}</p>}
        image={{ src: UITVOERINGEN[nr]!.image.src, alt: d.alt }}
        crumbs={[{ name: d.plural, path }]}
        home={homeCrumb(lang)}
        top={<DoorTabs lang={lang} current={slug} />}
      >
        <div className="flex flex-wrap items-center gap-4">
          <Link href={`${contact}?type=${slug}`} className={button()}>
            {t.ui.request} <Arrow />
          </Link>
          <a href={`tel:${company.telefoonHref}`} className={button({ variant: "text" })}>
            {t.ui.orCall} {company.telefoonInt}
          </a>
        </div>
        {isModuleOn("configurator") && (
          <Link href={configuratorHref({ exec: slug })} hrefLang="nl" className={cn(button({ variant: "text" }), "mt-4")}>
            {t.ui.configure} ({t.ui.dutchOnly}) <Arrow diagonal={false} />
          </Link>
        )}
      </PageHero>

      <section className={cn(container, "pb-24 lg:pb-32")}>
        <div className="grid gap-14 border-t pt-14 lg:grid-cols-2 lg:gap-16">
          {d.blocks.slice(0, 2).map((b, i) => (
            <Reveal key={b.title} delay={i * 100}>
              <Block block={b} />
            </Reveal>
          ))}
        </div>
      </section>

      {d.option && (
        <section className={cn(container, "pb-24 lg:pb-32")}>
          <div className="grid items-center gap-10 border-t pt-14 lg:grid-cols-12 lg:gap-16">
            <Reveal className="lg:col-span-6">
              <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-muted">
                <Image src={IMAGES.doorWandvlak.src} alt={d.option.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
              </div>
            </Reveal>
            <Reveal delay={100} className="lg:col-span-5 lg:col-start-8">
              <Block block={d.option} />
              <ul className="mt-8 space-y-3 border-t pt-6">
                {d.option.points.map((p) => (
                  <li key={p} className="flex gap-3 text-[0.9375rem]">
                    <span aria-hidden className="mt-[0.7em] h-px w-4 shrink-0 bg-copper" />
                    {p}
                  </li>
                ))}
              </ul>
              <Link href={`${contact}?type=${slug}&option=flush`} className={cn(button(), "mt-8")}>
                {fill(t.ui.requestFor, t.doorPage.flush)} <Arrow />
              </Link>
            </Reveal>
          </div>
        </section>
      )}

      <section className={cn(container, "pb-24 lg:pb-32")}>
        <SectionHeading
          eyebrow={fill(t.doorPage.designs, d.as)}
          title={t.doorPage.designsTitle}
          action={
            <Link href={intlPath(lang, "collections")} className={button({ variant: "text" })}>
              {t.ui.allCollections}
            </Link>
          }
        />
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">{fill(t.doorPage.designsText, d.as)}</p>
        <DesignCards
          lang={lang}
          items={(["glas", "staal"] as const).flatMap((collection) => DESIGNS[collection].map((door) => ({ collection, door })))}
          className="mt-12"
        />
      </section>

      <section className="bg-sand">
        <div className={cn(container, "space-y-24 py-24 lg:space-y-32 lg:py-32")}>
          {d.blocks.slice(2).map((b, i) => {
            const door = getGlassDoor(DETAILS[slug][i]!)!;
            return (
              <div key={b.title} className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
                <Reveal className={cn("lg:col-span-7", i % 2 === 1 && "lg:order-2 lg:col-start-6")}>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-muted">
                    <Image
                      src={door.detail!.src}
                      alt={`${designAlt(lang, "glas", door)}. ${t.designs.glas[door.slug]!.caption}`}
                      fill
                      sizes="(min-width: 1024px) 55vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                </Reveal>
                <Reveal delay={100} className={cn("lg:col-span-4", i % 2 === 1 ? "lg:order-1 lg:col-start-1 lg:row-start-1" : "lg:col-start-9")}>
                  <p className="text-[0.6875rem] tabular-nums tracking-[0.2em] text-copper">{String(i + 1).padStart(2, "0")}</p>
                  <Block block={b} className="mt-4" small />
                </Reveal>
              </div>
            );
          })}
        </div>
      </section>

      <section className={cn(container, "py-24 lg:py-32")}>
        <SectionHeading eyebrow={t.doorPage.others} title={t.doorPage.othersTitle} />
        <DoorCards lang={lang} not={slug} className="mt-12" />
      </section>

      <IntlCta lang={lang} />
      <JsonLd data={serviceSchema({ name: d.h1, description: d.meta.description, path, area: t.ui.country })} />
    </>
  );
}

function Block({ block, className, small = false }: { block: TextBlock; className?: string; small?: boolean }) {
  return (
    <div className={className}>
      <Eyebrow>{block.label}</Eyebrow>
      <h2 className={cn("mt-5 leading-[1.08]", small ? "text-3xl sm:text-4xl" : "max-w-[16ch] text-4xl sm:text-5xl")}>{block.title}</h2>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">{block.text}</p>
    </div>
  );
}

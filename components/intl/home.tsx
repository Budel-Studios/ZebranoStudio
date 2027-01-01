import Image from "next/image";
import Link from "next/link";
import { CollectionCards, DoorCards } from "@/components/intl/cards";
import { Arrow } from "@/components/ui/arrow";
import { button } from "@/components/ui/button";
import { container, Eyebrow, SectionHeading, SplitIntro } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/reveal";
import { company } from "@/data/company";
import { getCopy } from "@/data/intl";
import { IMAGES, PHOTOS } from "@/lib/images";
import { intlPath, type IntlLang } from "@/lib/intl";
import { cn } from "@/lib/utils";

/** German and English homepage: the Dutch one (app/(nl)/page.tsx), a little shorter. */
export function IntlHome({ lang }: { lang: IntlLang }) {
  const t = getCopy(lang);
  const h = t.home;
  const contact = intlPath(lang, "contact");
  return (
    <>
      <section className={cn(container, "pt-24 sm:pt-28")}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-between lg:col-span-5 lg:min-h-[calc(100svh-9rem)] lg:py-6">
            <div className="animate-rise">
              <Eyebrow>{h.eyebrow}</Eyebrow>
              <h1 className="mt-8 text-[clamp(3rem,6.4vw,6.75rem)] leading-[0.95] tracking-[-0.03em]">
                {h.h1[0]}
                <br />
                <span className="text-muted-foreground">{h.h1[1]}</span> {h.h1[2]}
              </h1>
            </div>
            <div className="mt-10 animate-rise [animation-delay:200ms]">
              <p className="max-w-sm text-lg leading-relaxed text-muted-foreground">{h.intro}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href={contact} className={button({ size: "lg" })}>
                  {t.ui.request} <Arrow />
                </Link>
                <Link href={intlPath(lang, "collections")} className={button({ variant: "outline", size: "lg" })}>
                  {t.ui.viewCollections}
                </Link>
              </div>
              <dl className="mt-12 grid grid-cols-3 border-t text-sm">
                {h.facts.map(([k, v]) => (
                  <div key={k} className="border-r py-4 pr-4 last:border-r-0 [&:not(:first-child)]:pl-4">
                    <dt className="text-[0.6875rem] uppercase tracking-[0.2em] text-muted-foreground">{k}</dt>
                    <dd className="mt-1.5">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          <div className="lg:col-span-7">
            <div className="relative h-[70svh] min-h-[480px] overflow-hidden rounded-sm bg-muted lg:h-[calc(100svh-9rem)]">
              <Image src={IMAGES.heroTaats.src} alt={h.heroAlt} fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="animate-unveil object-cover" />
            </div>
          </div>
        </div>
      </section>

      <section className={cn(container, "py-24 lg:py-32")}>
        <Reveal>
          <Eyebrow>{h.doors.eyebrow}</Eyebrow>
          <h2 className="mt-5 text-4xl sm:text-5xl">
            {h.doors.title[0]}
            <br />
            <span className="text-muted-foreground">{h.doors.title[1]}</span>
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">{h.doors.text}</p>
        </Reveal>
        <DoorCards lang={lang} className="mt-12" />
      </section>

      <section className={cn(container, "pb-24 lg:pb-32")}>
        <SplitIntro eyebrow={h.why.eyebrow} title={h.why.title}>
          <p>{h.why.text}</p>
        </SplitIntro>
        <NumberedList items={h.why.reasons} className="lg:grid-cols-4" />
      </section>

      <section className="px-3 sm:px-4">
        <div className="mx-auto max-w-[1600px] rounded-sm bg-forest px-6 py-24 text-forest-foreground sm:px-10 lg:px-14 lg:py-32">
          <div className="grid gap-10 lg:grid-cols-12">
            <Reveal className="lg:col-span-6">
              <p className="eyebrow text-forest-muted">{h.steps.eyebrow}</p>
              <h2 className="mt-5 max-w-[14ch] text-4xl leading-[1.08] sm:text-5xl">{h.steps.title}</h2>
            </Reveal>
            <Reveal delay={100} className="flex flex-col justify-end lg:col-span-5 lg:col-start-8">
              <p className="text-lg leading-relaxed text-forest-muted">{h.steps.text}</p>
            </Reveal>
          </div>
          <ol className="mt-16 grid gap-px overflow-hidden rounded-sm bg-forest-line sm:grid-cols-2 lg:grid-cols-4">
            {h.steps.items.map(([title, text], i) => (
              <Reveal as="li" key={title} delay={i * 80} className="bg-forest p-7 lg:p-8">
                <div className="flex items-center gap-3">
                  <span className="font-display text-4xl font-light">{String(i + 1).padStart(2, "0")}</span>
                  <span className="h-px flex-1 bg-forest-line" />
                </div>
                <h3 className="mt-10 text-2xl">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-forest-muted">{text}</p>
              </Reveal>
            ))}
          </ol>
          <div className="mt-12 flex flex-wrap items-center gap-4">
            <Link href={contact} className={button({ variant: "light", size: "lg" })}>
              {t.ui.request} <Arrow />
            </Link>
            <a href={`tel:${company.telefoonHref}`} className={button({ variant: "outlineLight", size: "lg" })}>
              {t.ui.call} {company.telefoonInt}
            </a>
          </div>
        </div>
      </section>

      <section className={cn(container, "py-24 lg:py-32")}>
        <SectionHeading
          eyebrow={h.collections.eyebrow}
          title={h.collections.title}
          action={
            <Link href={intlPath(lang, "collections")} className={button({ variant: "outline", size: "sm" })}>
              {t.ui.allCollections} <Arrow />
            </Link>
          }
        />
        <CollectionCards lang={lang} slugs={["glas", "staal"]} className="mt-12" />
      </section>

      <section className={cn(container, "pb-24 lg:pb-32")}>
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-6">
            <div className="grid grid-cols-5 gap-4">
              <div className="relative col-span-3 aspect-[3/4] overflow-hidden rounded-sm bg-muted">
                <Image src={PHOTOS.verhaalHero.src} alt={h.story.alts[0]} fill sizes="(min-width: 1024px) 30vw, 60vw" className="object-cover" />
              </div>
              <div className="relative col-span-2 mt-16 aspect-[2/3] overflow-hidden rounded-sm bg-muted">
                <Image src={PHOTOS.homeHout.src} alt={h.story.alts[1]} fill sizes="(min-width: 1024px) 20vw, 40vw" className="object-cover" />
              </div>
            </div>
          </Reveal>
          <Reveal delay={100} className="lg:col-span-5 lg:col-start-8">
            <Eyebrow>{h.story.eyebrow}</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.08] sm:text-5xl">{h.story.title}</h2>
            <div className="mt-6 space-y-4 text-lg leading-relaxed text-muted-foreground">
              {h.story.text.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className={cn(container, "pb-16 lg:pb-24")}>
        <Reveal className="border-y py-10">
          <p className="max-w-3xl font-display text-2xl font-light leading-snug sm:text-3xl">{h.family}</p>
        </Reveal>
      </section>
    </>
  );
}

/** Numbered title and text in columns with hairlines. */
export function NumberedList({ items, className }: { items: Array<[string, string]>; className?: string }) {
  return (
    <div className={cn("mt-16 grid sm:grid-cols-2", className)}>
      {items.map(([title, text], i) => (
        <Reveal
          key={title}
          delay={i * 60}
          className="border-t py-8 sm:pr-8 lg:border-l lg:border-t-0 lg:px-6 lg:py-2 lg:first:border-l-0 lg:first:pl-0"
        >
          <p className="text-[0.6875rem] tabular-nums tracking-[0.2em] text-copper">{String(i + 1).padStart(2, "0")}</p>
          <h3 className="mt-4 text-xl">{title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{text}</p>
        </Reveal>
      ))}
    </div>
  );
}

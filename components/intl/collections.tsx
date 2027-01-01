import Image from "next/image";
import Link from "next/link";
import { CollectionCards, designAlt, DesignCards, DESIGNS, DoorTabs, type DesignCollection } from "@/components/intl/cards";
import { homeCrumb, IntlCta } from "@/components/intl/shared";
import { UitvoeringIcon } from "@/components/uitvoering-icon";
import { Arrow } from "@/components/ui/arrow";
import { button } from "@/components/ui/button";
import { Breadcrumbs, container, DotTitle, Eyebrow, PageHeader, SectionHeading } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/reveal";
import { company } from "@/data/company";
import { configuratorHref, inConfigurator } from "@/data/configurator";
import { FINISHES } from "@/data/glasdeuren";
import { fill, getCopy } from "@/data/intl";
import { UITVOERINGEN } from "@/data/uitvoeringen";
import { intlPath, type IntlLang } from "@/lib/intl";
import { isModuleOn } from "@/lib/site";
import { cn } from "@/lib/utils";

export function IntlCollections({ lang }: { lang: IntlLang }) {
  const t = getCopy(lang);
  return (
    <>
      <PageHeader
        eyebrow={t.collections.eyebrow}
        title={t.collections.h1}
        intro={<p>{t.collections.intro}</p>}
        crumbs={[{ name: t.collections.eyebrow, path: intlPath(lang, "collections") }]}
        home={homeCrumb(lang)}
      />
      <section className={cn(container, "space-y-16 py-16 lg:pb-32")}>
        <h2 className="sr-only">{t.ui.allCollections}</h2>
        <CollectionCards lang={lang} slugs={["glas", "staal"]} />
        <CollectionCards lang={lang} slugs={["fineer", "3d", "atelier"]} />
      </section>
      <IntlCta lang={lang} />
    </>
  );
}

export function IntlCollection({ lang, collection }: { lang: IntlLang; collection: DesignCollection }) {
  const t = getCopy(lang);
  const c = t.collections.items[collection];
  const other = collection === "glas" ? "staal" : "glas";
  return (
    <>
      <PageHeader
        eyebrow={t.collections.eyebrow}
        title={<DotTitle>{c.name}</DotTitle>}
        intro={<p>{t.collectionPages[collection].intro}</p>}
        crumbs={[
          { name: t.collections.eyebrow, path: intlPath(lang, "collections") },
          { name: c.name, path: intlPath(lang, `collection:${collection}`) },
        ]}
        home={homeCrumb(lang)}
      />
      <div className={cn(container, "pb-24 pt-10")}>
        <DoorTabs lang={lang} />
        <ul className="mt-14 grid gap-x-5 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {DESIGNS[collection].map((door, i) => {
            const d = t.designs[collection][door.slug]!;
            return (
              <Reveal as="li" key={door.slug} delay={(i % 3) * 70}>
                <Link href={intlPath(lang, `design:${collection}:${door.slug}`)} className="group block">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-muted">
                    <Image
                      src={door.image.src}
                      alt={designAlt(lang, collection, door)}
                      fill
                      priority={i < 3}
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="img-zoom object-cover"
                    />
                  </div>
                  <div className="mt-5 flex items-baseline justify-between gap-4 border-b pb-4">
                    <div className="flex items-baseline gap-4">
                      <span className="text-[0.6875rem] tabular-nums tracking-[0.2em] text-copper">{String(i + 1).padStart(2, "0")}</span>
                      <h2 className="text-3xl">
                        <span className="link-line">{door.name}</span>
                      </h2>
                    </div>
                    <Arrow className="text-muted-foreground" />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{d.tagline}</p>
                  <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.8125rem] text-muted-foreground">
                    <span>{d.glass}</span>
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden className={`size-2.5 rounded-full ${FINISHES[door.finish].swatch}`} />
                      {t.finishes[door.finish]}
                    </span>
                  </p>
                </Link>
              </Reveal>
            );
          })}
        </ul>
      </div>
      <section className={cn(container, "pb-24 lg:pb-32")}>
        <SectionHeading eyebrow={t.ui.otherCollections} title={t.collections.items[other].name} className="border-t pt-14" />
        <CollectionCards lang={lang} slugs={[other]} className="mt-10" />
      </section>
      <IntlCta lang={lang} />
    </>
  );
}

export function IntlDesign({ lang, collection, slug }: { lang: IntlLang; collection: DesignCollection; slug: string }) {
  const t = getCopy(lang);
  const p = t.designPage;
  const doors = DESIGNS[collection];
  const index = doors.findIndex((d) => d.slug === slug);
  const door = doors[index]!;
  const next = doors[(index + 1) % doors.length]!;
  const d = t.designs[collection][slug]!;
  const base = intlPath(lang, `collection:${collection}`);
  const configurator = door.configurator ?? door.slug;
  const specs: Array<[string, string]> = [
    [p.shownAs, t.doors[door.uitvoering].label],
    [p.glass, d.glass],
    [p.layout, d.layout],
    [p.finish, t.finishes[door.finish]],
    ...(d.grip ? ([[p.grip, d.grip]] as Array<[string, string]>) : []),
    [p.size, p.sizeValue],
  ];
  return (
    <div className={cn(container, "pb-24 pt-28 lg:pt-32")}>
      <Breadcrumbs
        className="mb-8"
        home={homeCrumb(lang)}
        label={t.ui.breadcrumb}
        items={[
          { name: t.collections.eyebrow, path: intlPath(lang, "collections") },
          { name: t.collections.items[collection].name, path: base },
          { name: door.name, path: `${base}/${slug}` },
        ]}
      />
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          <div className="relative aspect-[4/5] animate-unveil overflow-hidden rounded-sm bg-muted">
            <Image src={door.image.src} alt={designAlt(lang, collection, door)} fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover" />
          </div>
          {door.detail && d.caption && (
            <figure className="mt-5">
              <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-muted">
                <Image src={door.detail.src} alt={`${door.name}, ${t.finishes[door.finish]}: ${d.grip}`} fill sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover" />
              </div>
              <figcaption className="mt-3 max-w-[60ch] text-[0.9375rem] text-muted-foreground">{d.caption}</figcaption>
            </figure>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <Eyebrow>
              {t.ui.design} {String(index + 1).padStart(2, "0")} / {String(doors.length).padStart(2, "0")}
            </Eyebrow>
            <h1 className="mt-6 text-6xl leading-none sm:text-7xl lg:text-8xl">
              <DotTitle>{door.name}</DotTitle>
            </h1>
            <p className="mt-6 text-xl leading-snug">{d.tagline}</p>
            <p className="mt-5 leading-relaxed text-muted-foreground">{d.description}</p>

            <dl className="mt-10 border-t">
              {specs.map(([label, value]) => (
                <div key={label} className="grid grid-cols-2 gap-4 border-b py-3.5 text-[0.9375rem]">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-8 text-[0.6875rem] font-medium uppercase tracking-[0.22em] text-muted-foreground">{p.available}</p>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-3">
              {door.finishes.map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm">
                  <span aria-hidden className={`size-4 rounded-full ring-1 ring-border ring-offset-2 ring-offset-background ${FINISHES[f].swatch}`} />
                  {t.finishes[f]}
                </li>
              ))}
            </ul>

            <div className="mt-10 border-t pt-8">
              <h2 className="text-2xl">{p.chooseType}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{fill(p.allFour, door.name)}</p>
              <ul className="mt-5 grid grid-cols-2 gap-2">
                {UITVOERINGEN.map((u) => (
                  <li key={u.slug}>
                    <Link
                      href={`${intlPath(lang, "contact")}?design=${collection}-${slug}&type=${u.slug}`}
                      aria-label={fill(t.ui.requestFor, `${door.name} ${t.doors[u.slug].as}`)}
                      className="group flex h-full items-center gap-3 rounded-sm border px-3 py-3 transition-colors duration-300 hover:border-foreground"
                    >
                      <UitvoeringIcon slug={u.slug} className="size-9" />
                      <span className="font-display text-lg leading-tight">{t.doors[u.slug].label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-col items-start gap-4">
                {isModuleOn("configurator") && inConfigurator(configurator) && (
                  <Link href={configuratorHref({ design: configurator, exec: door.uitvoering })} hrefLang="nl" className={button({ variant: "text" })}>
                    {t.ui.configure} ({t.ui.dutchOnly}) <Arrow diagonal={false} />
                  </Link>
                )}
                <a href={`tel:${company.telefoonHref}`} className={button({ variant: "text" })}>
                  {t.ui.orCall} {company.telefoonInt}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="mt-24 border-t pt-12 lg:mt-32">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="text-3xl sm:text-4xl">{t.ui.otherDesigns}</h2>
          <Link href={`${base}/${next.slug}`} className={button({ variant: "outline", size: "sm" })}>
            {t.ui.next} {next.name} <Arrow diagonal={false} />
          </Link>
        </div>
        <DesignCards lang={lang} items={doors.filter((o) => o !== door).map((o) => ({ collection, door: o }))} className="mt-10" />
      </section>
    </div>
  );
}

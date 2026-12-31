import Image from "next/image";
import Link from "next/link";
import { getDesign, inConfigurator } from "@/data/configurator";
import { isModuleOn } from "@/lib/site";
import { UitvoeringPicker } from "@/components/uitvoering/uitvoering-picker";
import { Arrow } from "@/components/ui/arrow";
import { button } from "@/components/ui/button";
import { Breadcrumbs, container, DotTitle, Eyebrow } from "@/components/ui/primitives";
import { company } from "@/data/company";
import { FINISHES, type GlassDoor } from "@/data/glasdeuren";
import { detailOfDoor } from "@/lib/deur-details";
import { PROFILES } from "@/lib/profiel";
import { cn } from "@/lib/utils";

type Props = {
  door: GlassDoor;
  /** All designs of the collection, in order. */
  doors: GlassDoor[];
  /** Route segment, e.g. "glas". */
  slug: string;
  /** "Glascollectie". */
  collection: string;
};

/**
 * One design of the Glas- or Staalcollectie — the Lovable product page: image
 * left, sticky details right. "Kies je uitvoering" picks one of the four
 * (pre-selected: the one in the photo, or ?uitvoering= from a door page) and
 * fills the request.
 */
export function DesignPage({ door, doors, slug, collection }: Props) {
  const base = `/collecties/${slug}`;
  const index = doors.findIndex((d) => d.slug === door.slug);
  const next = doors[(index + 1) % doors.length]!;
  const others = doors.filter((d) => d.slug !== door.slug);

  const profile = door.configurator && inConfigurator(door.configurator) ? getDesign(door.configurator).slim?.profile : undefined;

  // Profile and grip link to their page in the materialenbibliotheek.
  const linked = detailOfDoor(door);

  const specs: Array<[string, string, string?]> = [
    ["Op de foto", door.type],
    ["Glas", door.glass],
    ["Indeling", door.layout],
    ...(profile
      ? ([["Hout", FINISHES[door.finish].label], ["Profiel rond het glas", PROFILES[profile].name, linked.profile]] as Array<[string, string, string?]>)
      : ([["Standaard profiel", FINISHES[door.finish].label]] as Array<[string, string]>)),
    ...(door.grip ? ([["Greep", door.grip, linked.grip]] as Array<[string, string, string?]>) : []),
    ["Afmetingen", "Volledig op maat"],
    ["Montage", "Op aanvraag"],
  ];

  return (
    <div className={cn(container, "pb-24 pt-28 lg:pt-32")}>
      <Breadcrumbs
        className="mb-8"
        items={[
          { name: "Collecties", path: "/collecties" },
          { name: collection, path: base },
          { name: door.name, path: `${base}/${door.slug}` },
        ]}
      />

      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          <div className="relative aspect-[4/5] animate-unveil overflow-hidden rounded-sm bg-muted">
            <Image src={door.image.src} alt={door.image.alt} fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover" />
          </div>
          {door.detail && (
            <figure className="mt-5">
              <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-muted">
                <Image src={door.detail.src} alt={door.detail.alt} fill sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover" />
              </div>
              <figcaption className="mt-3 max-w-[60ch] text-[0.9375rem] text-muted-foreground">{door.detail.caption}</figcaption>
            </figure>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <div className="animate-rise">
              <Eyebrow>
                Ontwerp {String(index + 1).padStart(2, "0")} / {String(doors.length).padStart(2, "0")}
              </Eyebrow>
              <h1 className="mt-6 text-6xl leading-none sm:text-7xl lg:text-8xl">
                <DotTitle>{door.name}</DotTitle>
              </h1>
              <p className="mt-6 text-xl leading-snug">{door.tagline}</p>
              <p className="mt-5 leading-relaxed text-muted-foreground">{door.description}</p>
            </div>

            <dl className="mt-10 animate-rise border-t [animation-delay:120ms]">
              {specs.map(([label, value, href]) => (
                <div key={label} className="grid grid-cols-2 gap-4 border-b py-3.5 text-[0.9375rem]">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>
                    {href ? (
                      <Link href={href} className="link-line">
                        {value}
                      </Link>
                    ) : (
                      value
                    )}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 animate-rise [animation-delay:180ms]">
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.22em] text-muted-foreground">Verkrijgbaar in</p>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-3">
                {door.finishes.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm">
                    <span
                      className={`size-4 rounded-full ring-1 ring-border ring-offset-2 ring-offset-background ${FINISHES[f].swatch}`}
                    />
                    {FINISHES[f].label}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-10 animate-rise border-t pt-8 [animation-delay:240ms]">
              <UitvoeringPicker
                subject={door.name}
                contactQuery={`collectie=${slug}&ontwerp=${door.slug}`}
                initial={door.uitvoering}
                configurator={isModuleOn("configurator") && inConfigurator(door.configurator ?? door.slug) ? (door.configurator ?? door.slug) : undefined}
                note={`Op de foto als ${door.type.toLowerCase()}. ${door.name} kan in alle vier.`}
                compact
              />
              <a href={`tel:${company.telefoonHref}`} className={cn(button({ variant: "text" }), "mt-4")}>
                of bel {company.telefoon}
              </a>
            </div>
          </div>
        </div>
      </div>

      <section className="mt-24 border-t pt-12 lg:mt-32">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="text-3xl sm:text-4xl">Andere ontwerpen</h2>
          <Link href={`${base}/${next.slug}`} className={button({ variant: "outline", size: "sm" })}>
            Volgende: {next.name} <Arrow diagonal={false} />
          </Link>
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
          {others.map((d) => (
            <li key={d.slug}>
              <Link href={`${base}/${d.slug}`} className="group block">
                <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-muted">
                  <Image src={d.image.src} alt={d.image.alt} fill sizes="(min-width: 1024px) 25vw, 50vw" className="img-zoom object-cover" />
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-3">
                  <h3 className="text-2xl">
                    <span className="link-line">{d.name}</span>
                  </h3>
                  <span className="text-[0.8125rem] text-muted-foreground">{d.glass}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

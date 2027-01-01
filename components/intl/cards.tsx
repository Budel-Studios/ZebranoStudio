import Image from "next/image";
import Link from "next/link";
import { UitvoeringIcon } from "@/components/uitvoering-icon";
import { Arrow } from "@/components/ui/arrow";
import { Reveal } from "@/components/ui/reveal";
import { getCopy } from "@/data/intl";
import { GLASS_DOORS, type GlassDoor } from "@/data/glasdeuren";
import { STEEL_DOORS } from "@/data/staaldeuren";
import { UITVOERINGEN, type UitvoeringSlug } from "@/data/uitvoeringen";
import { intlPath, type IntlLang } from "@/lib/intl";
import { cn } from "@/lib/utils";

export type DesignCollection = "glas" | "staal";
export const DESIGNS: Record<DesignCollection, GlassDoor[]> = { glas: GLASS_DOORS, staal: STEEL_DOORS };

/** Description of a design photo, e.g. "Pivot door Bo: solid walnut, fluted glass". */
export function designAlt(lang: IntlLang, collection: DesignCollection, door: GlassDoor) {
  const t = getCopy(lang);
  return `${t.doors[door.uitvoering].label} ${door.name}: ${t.finishes[door.finish]}, ${t.designs[collection][door.slug]!.glass}`;
}

/** The door types as tabs, as UitvoeringTabs on the Dutch site. */
export function DoorTabs({ lang, current, className }: { lang: IntlLang; current?: UitvoeringSlug; className?: string }) {
  const t = getCopy(lang);
  return (
    <nav aria-label={t.home.doors.eyebrow} className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.22em] text-muted-foreground">{t.home.doors.eyebrow}</p>
        <p className="text-sm text-muted-foreground">{t.nav.doorsIntro}</p>
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {UITVOERINGEN.map(({ slug }) => {
          const on = slug === current;
          return (
            <li key={slug}>
              <Link
                href={intlPath(lang, `door:${slug}`)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "group flex h-full items-center gap-3 rounded-sm border px-3 py-3 transition-colors duration-300 sm:px-4",
                  on ? "border-primary bg-primary text-primary-foreground" : "hover:border-foreground",
                )}
              >
                <UitvoeringIcon slug={slug} className={cn("size-9", !on && "text-foreground")} />
                <span className="min-w-0">
                  <span className="block font-display text-lg leading-tight">{t.doors[slug].label}</span>
                  <span className={cn("mt-0.5 hidden text-[0.75rem] leading-snug lg:block", on ? "text-primary-foreground/70" : "text-muted-foreground")}>
                    {t.doors[slug].motion}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The door types as photo cards, as UitvoeringCards on the Dutch site. */
export function DoorCards({ lang, not, className }: { lang: IntlLang; not?: UitvoeringSlug; className?: string }) {
  const t = getCopy(lang);
  const items = UITVOERINGEN.filter((u) => u.slug !== not);
  return (
    <div
      className={cn(
        "no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:overflow-visible lg:px-0",
        items.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3",
        className,
      )}
    >
      {items.map(({ slug, image }, i) => (
        <Reveal key={slug} delay={i * 70} className="w-[68vw] shrink-0 snap-start sm:w-[42vw] lg:w-auto">
          <Link href={intlPath(lang, `door:${slug}`)} className="group block">
            <div className="relative aspect-[3/4] overflow-hidden rounded-sm bg-muted">
              <Image src={image.src} alt={t.doors[slug].alt} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 42vw, 68vw" className="img-zoom object-cover" />
              <span className="absolute bottom-3 left-3 flex rounded-sm bg-background/90 p-1.5 text-foreground backdrop-blur">
                <UitvoeringIcon slug={slug} className="size-10" />
              </span>
            </div>
            <div className="mt-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[0.6875rem] tabular-nums text-muted-foreground">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-1 font-display text-2xl">
                  <span className="link-line">{t.doors[slug].plural}</span>
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">{t.doors[slug].motion}</p>
              </div>
              <Arrow diagonal={false} className="mt-6 text-muted-foreground" />
            </div>
          </Link>
        </Reveal>
      ))}
    </div>
  );
}

/** Small cards of designs that link to their page. */
export function DesignCards({
  lang,
  items,
  className,
}: {
  lang: IntlLang;
  items: Array<{ collection: DesignCollection; door: GlassDoor }>;
  className?: string;
}) {
  const t = getCopy(lang);
  return (
    <ul
      className={cn(
        "no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-x-5 lg:gap-y-10 lg:overflow-visible lg:px-0",
        className,
      )}
    >
      {items.map(({ collection, door }, i) => (
        <Reveal as="li" key={`${collection}-${door.slug}`} delay={(i % 4) * 70} className="w-[58vw] shrink-0 snap-start sm:w-[36vw] lg:w-auto">
          <Link href={intlPath(lang, `design:${collection}:${door.slug}`)} className="group block">
            <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-muted">
              <Image
                src={door.image.src}
                alt={designAlt(lang, collection, door)}
                fill
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 36vw, 58vw"
                className="img-zoom object-cover"
              />
            </div>
            <div className="mt-4 border-b pb-3">
              <h3 className="text-2xl">
                <span className="link-line">{door.name}</span>
              </h3>
              <p className="mt-1 text-[0.8125rem] text-muted-foreground">
                {t.finishes[door.finish]} · {t.designs[collection][door.slug]!.glass}
              </p>
            </div>
          </Link>
        </Reveal>
      ))}
    </ul>
  );
}

/** The five collections; only glass and steel have their own page here. */
export function CollectionCards({ lang, slugs, className }: { lang: IntlLang; slugs: Array<keyof typeof COLLECTION_IMAGES>; className?: string }) {
  const t = getCopy(lang);
  return (
    <ul className={cn("grid gap-x-5 gap-y-12 sm:grid-cols-2", slugs.length === 3 && "lg:grid-cols-3", className)}>
      {slugs.map((slug, i) => {
        const c = t.collections.items[slug];
        const href = slug === "glas" || slug === "staal" ? intlPath(lang, `collection:${slug}`) : null;
        const card = (
          <>
            <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-muted">
              <Image src={COLLECTION_IMAGES[slug]} alt={c.alt} fill sizes="(min-width: 640px) 50vw, 100vw" className="img-zoom object-cover" />
            </div>
            <div className="mt-5 flex items-center justify-between border-b pb-4">
              <h3 className="text-2xl sm:text-3xl">
                <span className={href ? "link-line" : undefined}>{c.name}</span>
              </h3>
              {href && <Arrow className="text-muted-foreground" />}
            </div>
            <p className="mt-4">{c.tagline}</p>
            <p className="mt-1.5 max-w-xl leading-relaxed text-muted-foreground">{c.text}</p>
          </>
        );
        return (
          <Reveal as="li" key={slug} delay={i * 70}>
            {href ? (
              <Link href={href} className="group block">
                {card}
              </Link>
            ) : (
              card
            )}
          </Reveal>
        );
      })}
    </ul>
  );
}

const COLLECTION_IMAGES = {
  glas: "/images/col-glas.jpg",
  staal: "/images/glas-lucas.jpg",
  fineer: "/images/col-fineer.jpg",
  "3d": "/images/col-3d.jpg",
  atelier: "/images/col-atelier.jpg",
} as const;

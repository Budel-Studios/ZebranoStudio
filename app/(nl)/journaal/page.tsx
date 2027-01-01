import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { container, CtaSection, PageHeader } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/reveal";
import { articleDate, ARTICLES } from "@/data/journaal";
import { pageMetadata } from "@/lib/seo";
import { isModuleOn } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata = pageMetadata({
  title: "Studiojournaal: over hout, glas en deuren",
  description: "Artikelen van Zebrano Studio over houtsoorten, glas en binnendeuren op maat. Eerlijke uitleg die je helpt kiezen.",
  path: "/journaal",
});

export default function JournaalPage() {
  if (!isModuleOn("journal")) notFound();
  return (
    <>
      <PageHeader
        eyebrow="Zebrano"
        title="Studiojournaal"
        crumbs={[{ name: "Studiojournaal", path: "/journaal" }]}
        intro={<p>Over hout, glas en alles wat een deur bijzonder maakt. Uitleg die je helpt kiezen.</p>}
      />
      <ul className={cn(container, "grid gap-x-5 gap-y-14 pb-24 pt-14 sm:grid-cols-2 lg:grid-cols-3 lg:pb-32")}>
        {ARTICLES.map((a) => (
          <Reveal as="li" key={a.slug}>
            <Link href={`/journaal/${a.slug}`} className="group block">
              <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-muted">
                <Image
                  src={a.image.src}
                  alt={a.image.alt}
                  fill
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="img-zoom object-cover"
                />
              </div>
              <p className="mt-5 text-[0.8125rem] text-muted-foreground">
                {a.eyebrow} · <time dateTime={a.published}>{articleDate(a.published)}</time>
              </p>
              <h2 className="mt-2 text-2xl leading-[1.15]">
                <span className="link-line">{a.title}</span>
              </h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">{a.description}</p>
            </Link>
          </Reveal>
        ))}
      </ul>
      <CtaSection />
    </>
  );
}

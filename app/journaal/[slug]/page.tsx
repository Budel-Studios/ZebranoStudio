import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FaqList } from "@/components/ui/faq-list";
import { Breadcrumbs, container, CtaSection, Eyebrow, JsonLd } from "@/components/ui/primitives";
import { RichText } from "@/components/ui/rich-text";
import { articleDate, ARTICLES, getArticle } from "@/data/journaal";
import { articleSchema } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";
import { isModuleOn } from "@/lib/site";
import { cn } from "@/lib/utils";

export const dynamicParams = false;

export function generateStaticParams() {
  return isModuleOn("journal") ? ARTICLES.map((a) => ({ slug: a.slug })) : [];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const article = getArticle((await params).slug);
  if (!article) return {};
  return pageMetadata({
    title: article.metaTitle,
    description: article.description,
    path: `/journaal/${article.slug}`,
    type: "article",
    image: article.ogImage,
  });
}

/** One article: header, wide image, facts in a sticky column left, text right. */
export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const article = getArticle((await params).slug);
  if (!article) notFound();
  const path = `/journaal/${article.slug}`;

  return (
    <>
      <article className={cn(container, "pb-24 pt-32 lg:pb-32 lg:pt-40")}>
        <Breadcrumbs
          className="mb-8"
          items={[
            { name: "Studiojournaal", path: "/journaal" },
            { name: article.title, path },
          ]}
        />
        <JsonLd data={articleSchema(article)} />

        <header className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="animate-rise lg:col-span-7">
            <Eyebrow>{article.eyebrow}</Eyebrow>
            <h1 className="mt-6 text-5xl leading-[1.04] sm:text-6xl lg:text-7xl">{article.title}</h1>
          </div>
          <div className="animate-rise [animation-delay:120ms] lg:col-span-5">
            <p className="text-lg leading-relaxed text-muted-foreground">{article.intro}</p>
            <p className="mt-5 text-[0.8125rem] text-muted-foreground">
              <Link href="/journaal" className="link-line text-foreground">Studiojournaal</Link> · <time dateTime={article.published}>{articleDate(article.published)}</time>
            </p>
          </div>
        </header>

        <figure className="mt-12">
          <div className="relative aspect-[4/3] animate-unveil overflow-hidden rounded-sm bg-muted sm:aspect-[2/1] lg:aspect-[5/2]">
            <Image src={article.image.src} alt={article.image.alt} fill priority sizes="(min-width: 1600px) 1536px, 100vw" className="object-cover" />
          </div>
          {article.imageCaption && (
            <figcaption className="mt-3 text-[0.8125rem] text-muted-foreground">{article.imageCaption}</figcaption>
          )}
        </figure>

        <div className="mt-16 grid gap-14 lg:mt-24 lg:grid-cols-12 lg:gap-16">
          {article.facts && (
            <aside aria-label="In het kort" className="lg:col-span-4">
              <div className="lg:sticky lg:top-28">
                <p className="text-[0.6875rem] font-medium uppercase tracking-[0.22em] text-muted-foreground">In het kort</p>
                <dl className="mt-5 border-t">
                  {article.facts.map((f) => (
                    <div key={f.label} className="grid grid-cols-5 gap-4 border-b py-3.5 text-[0.9375rem]">
                      <dt className="col-span-2 text-muted-foreground">{f.label}</dt>
                      <dd className="col-span-3">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </aside>
          )}

          <div className="space-y-14 lg:col-span-7 lg:col-start-6">
            {article.sections.map((s) => (
              <section key={s.title}>
                <h2 className="text-3xl leading-[1.1] sm:text-4xl">{s.title}</h2>
                <div className="mt-5 space-y-4 text-lg leading-relaxed text-muted-foreground">
                  {s.paragraphs.map((p) => (
                    <p key={p}>
                      <RichText>{p}</RichText>
                    </p>
                  ))}
                  {s.items && (
                    <ul className="space-y-3 pt-1">
                      {s.items.map((it) => (
                        <li key={it} className="flex gap-4">
                          <span aria-hidden className="mt-3.5 h-px w-4 shrink-0 bg-copper" />
                          <p>
                            <RichText>{it}</RichText>
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            ))}

            {article.questions && (
              <section>
                <h2 className="mb-8 text-3xl leading-[1.1] sm:text-4xl">Veelgestelde vragen</h2>
                <FaqList items={article.questions} />
              </section>
            )}

            {article.sources && (
              <section className="text-[0.9375rem]">
                <h2 className="text-xl">Bronnen</h2>
                <ul className="mt-4 space-y-2 text-muted-foreground">
                  {article.sources.map((s) => (
                    <li key={s.href}>
                      <a href={s.href} rel="noopener" className="link-line hover:text-foreground">
                        {s.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </article>

      <CtaSection
        eyebrow="Jouw deur"
        title="Twijfel je over de houtsoort?"
        text="Vertel ons over je ruimte en het licht dat er valt. We denken mee over hout, glas en afwerking en sturen je een voorstel op maat."
      />
    </>
  );
}

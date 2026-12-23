import Link from "next/link";
import { notFound } from "next/navigation";
import { Configurator } from "@/components/configurator/configurator";
import { Arrow } from "@/components/ui/arrow";
import { button } from "@/components/ui/button";
import { container, Eyebrow } from "@/components/ui/primitives";
import { atelierStart } from "@/data/configurator";
import { pageMetadata } from "@/lib/seo";
import { isModuleOn } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata = pageMetadata({
  title: "Atelier: deel zelf je deur in",
  description:
    "Ontwerp je eigen deur in massief hout. Maak zelf de vakken met stijlen en roeden en kies per vak het glas, een houten paneel of een 3D-structuur. Je ziet je deur meteen in een ruimte.",
  path: "/atelier",
});

const STAPPEN = [
  { t: "Maak je vakken", p: "Begin leeg, met een raster of met een voorbeeld. Zet er staande en liggende roeden in, schuif ze op hun plek en voeg vakken samen." },
  { t: "Vul elk vak", p: "Kies per vak een glassoort, een houten paneel met de nerf staand of liggend, of een 3D-structuur. Met een 3D-structuur wordt de deur wat dikker." },
  { t: "Vraag een voorstel", p: "Je tekening gaat met alle maten mee met je aanvraag. We rekenen je indeling na en nemen contact met je op." },
];

export default async function AtelierPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  if (!isModuleOn("atelier")) notFound();
  const { c } = await searchParams;
  return (
    <>
      <Configurator initial={atelierStart(c)} atelier />

      <section className={cn(container, "py-24 lg:py-32")}>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <Eyebrow>Atelier</Eyebrow>
            <h2 className="mt-6 text-4xl leading-[1.05] sm:text-5xl">Jij tekent, wij maken.</h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
              In Atelier bepaal je zelf hoe je deur is ingedeeld. Elk vak krijgt zijn eigen glas, hout of structuur, in een rand van massief hout.
            </p>
            <p className="mt-4 max-w-md text-sm text-muted-foreground">Kleuren en materialen op het scherm zijn indicatief.</p>
          </div>
          <ol className="grid gap-px border-t lg:col-span-7">
            {STAPPEN.map((s, i) => (
              <li key={s.t} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-4 border-b py-7">
                <span className="font-display text-2xl font-light text-copper">{i + 1}</span>
                <div>
                  <h3 className="text-2xl">{s.t}</h3>
                  <p className="mt-2 max-w-xl leading-relaxed text-muted-foreground">{s.p}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-4 border-t pt-10">
          <Link href="/configurator" className={button({ variant: "text" })}>
            Liever een kant-en-klaar ontwerp
          </Link>
          <Link href="/contact" className={cn(button(), "ml-auto")}>
            Liever eerst persoonlijk advies <Arrow />
          </Link>
        </div>
      </section>
    </>
  );
}

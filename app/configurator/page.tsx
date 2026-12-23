import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Configurator } from "@/components/configurator/configurator";
import { Arrow } from "@/components/ui/arrow";
import { button } from "@/components/ui/button";
import { container, Eyebrow } from "@/components/ui/primitives";
import { decodeState } from "@/data/configurator";
import { UITVOERINGEN } from "@/data/uitvoeringen";
import { pageMetadata } from "@/lib/seo";
import { isModuleOn } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata = pageMetadata({
  title: "Stel je deur samen in 3D",
  description:
    "Stel je eigen Zebrano-deur samen: kies het ontwerp en de uitvoering, vul je opening in, met of zonder zijlicht en bovenlicht, kies het hout, het glas en het beslag, bekijk hem in een ruimte naar keuze en vraag een voorstel aan.",
  path: "/configurator",
});

const STAPPEN = [
  {
    t: "Kies ontwerp en uitvoering",
    p: "Elk ontwerp is een enkele deur en staat standaard op taats. Je kiest hem ook als draaideur, schuifdeur of roomdivider.",
  },
  {
    t: "Vul je opening in",
    p: "Geef de maat van de opening in de muur. Een deurblad is maximaal 1 meter breed; is je opening breder, dan komt er een zijlicht in dezelfde stijl naast. Daarna kies je hout, glas en beslag.",
  },
  {
    t: "Vraag een voorstel",
    p: "Je configuratie gaat mee met je aanvraag. We nemen contact met je op om je deur samen verder uit te werken.",
  },
];

export default async function ConfiguratorPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  if (!isModuleOn("configurator")) notFound();
  const { c } = await searchParams;
  const initial = decodeState(c);
  if (initial?.design === "atelier" && isModuleOn("atelier")) redirect(`/atelier?c=${encodeURIComponent(c!)}`);
  return (
    <>
      <Configurator initial={initial} />

      <section className={cn(container, "py-24 lg:py-32")}>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <Eyebrow>Configurator</Eyebrow>
            <h2 className="mt-6 text-4xl leading-[1.05] sm:text-5xl">Je deur, in een ruimte naar keuze.</h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
              Kies een ontwerp en hoe het opengaat, vul de maat van je opening in en kies hout, glas en beslag. Je ziet je deur meteen in een
              interieur, open of dicht. Klopt het? Dan vraag je met één klik een voorstel aan.
            </p>
            <p className="mt-4 max-w-md text-sm text-muted-foreground">
              Kleuren en materialen op het scherm zijn indicatief. De ontwerpen Lijn en Venster zijn voorbeelden.
            </p>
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
          <p className="text-sm text-muted-foreground">Meer over de uitvoeringen:</p>
          {UITVOERINGEN.map((u) => (
            <Link key={u.slug} href={u.href} className={button({ variant: "text" })}>
              {u.plural}
            </Link>
          ))}
          <Link href="/contact" className={cn(button(), "ml-auto")}>
            Liever eerst persoonlijk advies <Arrow />
          </Link>
        </div>
      </section>
    </>
  );
}

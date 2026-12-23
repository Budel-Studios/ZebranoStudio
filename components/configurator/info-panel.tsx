"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Arrow } from "@/components/ui/arrow";
import { button } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/primitives";
import { UITVOERINGEN } from "@/data/uitvoeringen";
import { cn } from "@/lib/utils";

const STEPS = [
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

const TIPS = [
  "Boven je deur kies je de ruimte. Met 3D kijk je vrij rond: sleep met je muis of vinger.",
  "Met de knop Open de deur zie je hoe je deur beweegt.",
  "Je keuzes staan in de link van deze pagina. Bewaar of deel de link om later verder te gaan.",
];

/**
 * How the configurator works, as a panel from the right. Always in the page
 * (closed until asked for), so search engines read the text too.
 */
export function InfoPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} aria-labelledby="configurator-info"
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-xl bg-transparent p-3 text-foreground backdrop:bg-foreground/35 open:animate-in open:fade-in open:slide-in-from-right-8 open:duration-500 motion-reduce:animate-none sm:p-4">
      <div className="relative flex h-full flex-col overflow-hidden rounded-sm border bg-background">
        <div className="flex items-center justify-between gap-4 border-b py-3 pl-5 pr-3 sm:pl-8">
          <Eyebrow>Configurator</Eyebrow>
          <button type="button" onClick={onClose} aria-label="Sluit de uitleg" className="grid size-10 place-items-center rounded-sm hover:bg-sand">
            <X className="size-5" strokeWidth={1.25} />
          </button>
        </div>
        <div className="relative flex-1 overflow-y-auto overscroll-contain px-5 pb-10 pt-8 sm:px-8">
          <h2 id="configurator-info" className="text-3xl leading-[1.08] sm:text-[2.375rem]">Zo werkt de configurator</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Je stelt je deur stap voor stap samen en ziet hem meteen in een interieur, open of dicht. Klopt het? Dan vraag je een voorstel aan.
          </p>
          <ol className="mt-8 border-t">
            {STEPS.map((s, i) => (
              <li key={s.t} className="grid grid-cols-[2.25rem_minmax(0,1fr)] border-b py-5">
                <span className="font-display text-xl font-light text-copper">{i + 1}</span>
                <div>
                  <h3 className="text-xl">{s.t}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted-foreground">{s.p}</p>
                </div>
              </li>
            ))}
          </ol>
          <h3 className="mt-8 text-xl">Handig om te weten</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-muted-foreground marker:text-copper">
            {TIPS.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <p className="mt-6 text-sm text-muted-foreground">
            Kleuren en materialen op het scherm zijn indicatief. De ontwerpen Lijn en Venster zijn voorbeelden.
          </p>
          <h3 className="mt-8 text-xl">Meer over de uitvoeringen</h3>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
            {UITVOERINGEN.map((u) => (
              <Link key={u.slug} href={u.href} className={button({ variant: "text" })}>{u.plural}</Link>
            ))}
          </div>
          <Link href="/contact" className={cn(button({ variant: "outline" }), "mt-9")}>
            Liever eerst persoonlijk advies <Arrow />
          </Link>
        </div>
      </div>
    </dialog>
  );
}

"use client";

import { useEffect, useState } from "react";
import { FINISH_CATEGORIES, finishesFor, getFinish, type Finish, type FinishMaterial } from "@/data/finishes";
import type { PatternId } from "@/data/configurator";
import { drawSwatch, finishFlat } from "@/components/configurator/finish-textures";
import { cn } from "@/lib/utils";

/** The finishes of data/finishes.ts for one material, as large samples with the name beneath. */

const cache = new Map<string, string>();

/** Drawn after the first paint, one by one, so the panel opens at once; until then the plain colour. */
export function FinishSwatch({ finish, pattern = "recht", className }: { finish: Finish; pattern?: PatternId; className?: string }) {
  const key = `${finish.id}/${pattern}`, [, setDrawn] = useState("");
  useEffect(() => {
    if (finish.kind === "tint" || cache.has(key)) return;
    const t = setTimeout(() => {
      cache.set(key, drawSwatch(finish, pattern));
      setDrawn(key);
    });
    return () => clearTimeout(t);
  }, [finish, key, pattern]);
  if (finish.kind === "tint") return null;
  const src = cache.get(key);
  return <span aria-hidden className={cn("block w-full bg-cover bg-center", className)} style={{ backgroundColor: finishFlat(finish), backgroundImage: src && `url(${src})` }} />;
}

function Swatch({ f, on, onPick, tall }: { f: Finish; on: boolean; onPick: () => void; tall?: boolean }) {
  return (
    <button type="button" aria-pressed={on} onClick={onPick} className="group block w-full text-left focus-visible:outline-none">
      <span className={cn("block overflow-hidden rounded-sm ring-1 ring-foreground/12 ring-offset-background transition-shadow duration-300 ease-door group-hover:ring-foreground/45 group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2",
        on && "ring-2 ring-foreground ring-offset-2 group-hover:ring-foreground")}>
        <FinishSwatch finish={f} className={cn("transition-transform duration-700 ease-door group-hover:scale-[1.03]", tall ? "aspect-[3/4]" : "aspect-[4/3]")} />
      </span>
      <span className="mt-2.5 flex items-center gap-2 text-[0.9375rem] font-medium leading-tight">
        {f.name}
        {on && <span aria-hidden className="size-2 shrink-0 rounded-full bg-copper" />}
      </span>
      <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">{f.text}</span>
      {f.code && <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">{f.code}</span>}
    </button>
  );
}

export function FinishPicker({ material, value, onPick }: { material: FinishMaterial; value: string; onPick: (id: string) => void }) {
  const all = finishesFor(material), list = all.filter((f) => !f.onRequest), request = all.find((f) => f.onRequest), first = list.filter((f) => f.recommended);
  const groups = [
    ...(first.length ? [{ key: "first", title: "Aanbevolen", text: "", list: first, tall: true }] : []),
    ...[...new Set(list.map((f) => f.category))].map((c) => ({
      key: c, title: first.length ? "Alle kleuren" : FINISH_CATEGORIES[c].name, text: first.length ? "" : FINISH_CATEGORIES[c].text,
      list: list.filter((f) => f.category === c && !f.recommended), tall: false,
    })),
  ];
  const chosen = getFinish(value);
  return (
    <>
      {groups.map((g) => (
        <div key={g.key} className="mb-8" role="group" aria-label={g.title}>
          <h3 className="font-sans text-sm font-semibold tracking-normal">{g.title}</h3>
          {g.text && <p className="mt-1 text-[0.8125rem] text-muted-foreground">{g.text}</p>}
          <div className={cn("mt-3 grid gap-x-3.5 gap-y-6", g.tall ? "grid-cols-3" : "grid-cols-2")}>
            {g.list.map((f) => <Swatch key={f.id} f={f} on={f.id === value} tall={g.tall} onPick={() => onPick(f.id)} />)}
          </div>
        </div>
      ))}
      {request && (
        <button type="button" aria-pressed={request.id === value} onClick={() => onPick(request.id)}
          className={cn("mb-7 block w-full rounded-sm border bg-card p-4 text-left transition-[border-color,box-shadow] duration-300 ease-door hover:border-foreground/45 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-2",
            request.id === value && "border-foreground shadow-[inset_0_0_0_1px_var(--color-foreground)]")}>
          <b className="flex items-center gap-2 text-[0.9375rem] font-medium">
            Andere afwerking op aanvraag
            {request.id === value && <span aria-hidden className="size-2 rounded-full bg-copper" />}
          </b>
          <small className="mt-1 block text-[0.8125rem] leading-snug text-muted-foreground">
            {chosen.onRequest ? "Schrijf bij je aanvraag welke afwerking je zoekt. Het model blijft zolang in een neutrale kleur staan." : "Zoek je een andere kleur? Dan kijken we samen wat er kan."}
          </small>
        </button>
      )}
    </>
  );
}

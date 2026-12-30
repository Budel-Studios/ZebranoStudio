"use client";

import { Download } from "lucide-react";
import { useDeferredValue, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { SheetView } from "@/components/admin/sheet-view";
import { button } from "@/components/ui/button";
import { container } from "@/components/ui/primitives";
import { execsFor, glassFor, speciesFor } from "@/data/configurator";
import {
  buildDoor, change, check, divide, encodeTech, handlesFor, hasCentre, isSized, leafSize, type Lights, openingFor, positionsFor, sizesFor, TECH_DESIGNS, techDesign, type TechInput, withHandle,
} from "@/lib/tekening/model";
import { GRIP_POSITIONS, GRIP_SIZES, HANDLES } from "@/lib/tekening/handles";
import { buildModelSpace, buildSheets } from "@/lib/tekening/sheets";
import { cn } from "@/lib/utils";

const field = "h-10 w-full rounded-sm border border-input bg-card px-3 text-sm tabular-nums";
const LIGHTS: Array<{ id: Lights; name: string }> = [{ id: "geen", name: "Geen" }, { id: "links", name: "Links" }, { id: "rechts", name: "Rechts" }, { id: "beide", name: "Links en rechts" }];
const valid = (i: TechInput) => Object.keys(check(i)).length === 0;

function save(data: BlobPart, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([data], { type })), a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Small configurator that turns an opening in the wall into sizes, a parts list and a technical drawing. */
export function DrawingTool({ initial, date }: { initial: TechInput; date: string }) {
  const [draft, setDraft] = useState(initial);
  // The drawing keeps the last sizes that work while someone is still typing.
  const [good, setGood] = useState(initial);
  const [basis, setBasis] = useState<"opening" | "blad">("opening");
  const [project, setProject] = useState("");
  const [page, setPage] = useState(0);
  const [failed, setFailed] = useState(false);

  const update = (next: TechInput) => {
    setDraft(next);
    if (valid(next)) setGood(next);
  };
  const set = (p: Partial<TechInput>) => update({ ...draft, ...p });
  useEffect(() => {
    window.history.replaceState(window.history.state, "", `/admin?t=${encodeTech(good)}`);
  }, [good]);

  const shown = useDeferredValue(good), title = useDeferredValue(project.trim());
  const door = useMemo(() => buildDoor(shown), [shown]);
  const sheets = useMemo(() => buildSheets(door, { project: title, date }), [door, title, date]);

  const errors = check(draft), blocked = !valid(draft), design = techDesign(draft.design);
  const divider = draft.exec === "roomdivider", screen = !!design.slim?.screen, sized = Number.isFinite(draft.width) && Number.isFinite(draft.height);
  // With side lights or a top light the opening is leading and the leaf gets its own fields.
  const split = divider || !sized ? null : divide(draft), lit = !!split && (split.lights !== "geen" || split.topLight), byLeaf = !divider && !lit && basis === "blad";
  const forced = split && [
    ...(split.needSide ? ["Een deurblad is maximaal 1000 mm breed. Bij deze breedte hoort een zijlicht."] : []),
    ...(split.needTop ? ["Bij deze hoogte hoort een bovenlicht."] : []),
  ];
  // A grip that no longer fits stays in the list, so the field shows what the message is about.
  const gripOptions = divider || !sized ? [] : HANDLES.filter((h) => h.id === draft.handle || handlesFor(draft).includes(h));
  const [lw, lh] = leafSize(draft), width = byLeaf ? lw : draft.width, height = byLeaf ? lh : draft.height;
  const setSize = (w: number, h: number) => {
    const [ow, oh] = byLeaf ? openingFor(draft, w, h) : [w, h];
    set({ width: ow, height: oh });
  };
  const file = `zebrano-${design.name}-${good.exec}-${good.width}x${good.height}`.toLowerCase().replace(/[^a-z0-9.-]+/g, "-");

  async function download(kind: "pdf" | "dxf") {
    setFailed(false);
    try {
      const d = buildDoor(good);
      if (kind === "pdf") {
        const { sheetsToPdf } = await import("@/lib/tekening/pdf");
        save((await sheetsToPdf(buildSheets(d, { project: project.trim(), date }), `${d.nr} ${d.title}`)) as BlobPart, "application/pdf", `${file}.pdf`);
      } else {
        const { primsToDxf } = await import("@/lib/tekening/dxf");
        save(primsToDxf(buildModelSpace(d)), "application/dxf", `${file}.dxf`);
      }
    } catch {
      setFailed(true);
    }
  }

  const sideLabel = draft.exec === "draaideur" ? "Scharnieren" : draft.exec === "taatsdeur" ? "Taatspunt" : "Schuift naar";
  return (
    <div className={cn(container, "pb-20 pt-28 lg:pt-32")}>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-b pb-6">
        <div>
          <h1 className="text-4xl leading-tight sm:text-5xl">Technische tekening</h1>
          <p className="mt-2 max-w-[62ch] text-muted-foreground">Vul de maat van de opening in. De maten, stuklijst en tekening rekenen direct mee.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={button()} disabled={blocked} onClick={() => download("pdf")}>
            <Download strokeWidth={1.25} className="size-4" aria-hidden /> PDF, {sheets.length} x A3
          </button>
          <button type="button" className={button({ variant: "outline" })} disabled={blocked} onClick={() => download("dxf")}>
            <Download strokeWidth={1.25} className="size-4" aria-hidden /> DXF, 1:1
          </button>
        </div>
        {failed && <p role="alert" className="w-full text-sm text-destructive">Het bestand is niet gemaakt. Ververs de pagina en download opnieuw; je maten blijven bewaard in het adres.</p>}
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <form className="space-y-7" onSubmit={(e) => e.preventDefault()}>
          <div className="space-y-4">
            <Select label="Ontwerp" value={draft.design} options={TECH_DESIGNS} onChange={(v) => update(change(good, v, good.exec))} />
            <Select label="Uitvoering" value={draft.exec} options={execsFor(design)} onChange={(v) => update(change(good, good.design, v))} />
          </div>

          <fieldset className="space-y-4 border-t pt-6">
            <legend className="sr-only">Maten in mm</legend>
            {!divider && !lit && (
              <Choice label="Ik geef de maat van" value={basis} onChange={setBasis} options={[["opening", "Wandopening"], ["blad", "Deurblad"]]} />
            )}
            <div className="grid grid-cols-2 gap-3">
              <NumberField label={divider ? "Totale breedte" : "Breedte"} value={width} error={!!errors.width} onChange={(v) => setSize(v, height)} />
              <NumberField label={divider ? "Kamerhoogte" : "Hoogte"} value={height} error={!!errors.height} onChange={(v) => setSize(width, v)} />
              {!divider && <NumberField label="Wanddikte" value={draft.wall} error={!!errors.wall} onChange={(wall) => set({ wall })} />}
              {!divider && hasCentre(draft) && <NumberField label="Hart greep" value={draft.gripCentre} error={!!errors.gripCentre} onChange={(gripCentre) => set({ gripCentre })} />}
              {divider && !screen && <NumberField label="Panelen" unit="stuks" value={draft.panels} error={!!errors.panels} onChange={(panels) => set({ panels })} />}
              {divider && !screen && <NumberField label="Tussenruimte" value={draft.gap} error={!!errors.gap} onChange={(gap) => set({ gap })} />}
            </div>
            {!divider && (
              <Select<Lights> label="Zijlicht" value={split?.lights ?? draft.lights} onChange={(lights) => set({ lights, leafW: 0 })}
                options={LIGHTS.filter((o) => !(split?.needBoth ? o.id !== "beide" : split?.needSide && o.id === "geen"))} />
            )}
            {!divider && (
              <Choice label="Bovenlicht" value={split?.topLight ?? draft.topLight ? "ja" : "nee"} onChange={(v) => set({ topLight: v === "ja", leafH: 0 })}
                options={split?.needTop ? [["ja", "Ja"]] : [["nee", "Nee"], ["ja", "Ja"]]} />
            )}
            {forced?.map((t) => <p key={t} className="text-[0.8125rem] leading-relaxed text-muted-foreground">{t}</p>)}
            {lit && split && (
              <div className="grid grid-cols-2 gap-3">
                {split.lights !== "geen" && <NumberField label="Breedte deurblad" value={lw} error={!!errors.leafW} onChange={(leafW) => set({ leafW })} />}
                {split.topLight && <NumberField label="Hoogte deurblad" value={lh} error={!!errors.leafH} onChange={(leafH) => set({ leafH })} />}
              </div>
            )}
            {!divider && <Choice label={sideLabel} value={draft.side} onChange={(side) => set({ side })} options={[["links", "Links"], ["rechts", "Rechts"]]} />}
            {blocked && (
              <div role="alert" className="space-y-1 text-sm text-destructive">
                {Object.entries(errors).map(([k, t]) => <p key={k}>{t}</p>)}
                <p className="text-muted-foreground">De tekening toont nog de vorige maat.</p>
              </div>
            )}
          </fieldset>

          <div className="space-y-4 border-t pt-6">
            <Select label="Hout" value={draft.species} options={speciesFor(design)} onChange={(species) => set({ species })} />
            {!divider && sized && <Select label="Greep" value={draft.handle} options={gripOptions} onChange={(h) => set(withHandle(draft, h))} />}
            {sized && isSized(draft) && (
              <Select label="Maat greep" value={draft.gripSize} options={GRIP_SIZES.filter((s) => s.id === draft.gripSize || sizesFor(draft).includes(s))}
                onChange={(gripSize) => set(withHandle({ ...draft, gripSize }, draft.handle))} />
            )}
            {sized && isSized(draft) && draft.gripSize === "groot" && (
              <Select label="Positie greep" value={draft.gripPos} options={GRIP_POSITIONS.filter((p) => p.id === draft.gripPos || positionsFor(draft).includes(p))} onChange={(gripPos) => set({ gripPos })} />
            )}
            {design.hasGlass && <Select label="Glas" value={draft.glass} options={glassFor(design)} onChange={(glass) => set({ glass })} />}
            <Labelled label="Project op de tekening">
              {(id) => <input id={id} className={field} value={project} maxLength={60} autoComplete="off" onChange={(e) => setProject(e.target.value)} />}
            </Labelled>
            <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">De projectnaam komt alleen op je tekening en wordt niet bewaard.</p>
          </div>
        </form>

        <div className="min-w-0">
          <div className="flex gap-6 overflow-x-auto no-scrollbar" role="group" aria-label="Tekenbladen">
            {sheets.map((s, i) => (
              <button key={s.title} type="button" aria-pressed={page === i} onClick={() => setPage(i)} className={cn("whitespace-nowrap pb-3 text-sm", page !== i && "text-muted-foreground")}>
                <span className="link-line" data-active={page === i}>{s.title}</span>
              </button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-sm border bg-white">
            <div className="min-w-[56rem] lg:min-w-0">
              <SheetView sheet={sheets[page]} label={`${sheets[page].title} van ${door.title}`} />
            </div>
          </div>

          {door.warnings.length > 0 && (
            <ul className="mt-5 space-y-1 border-l-2 border-copper pl-4 text-sm">
              {door.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          )}

          <h2 className="mt-10 text-2xl">Berekende maten</h2>
          <dl className="mt-4 grid gap-x-12 border-t sm:grid-cols-2">
            {door.facts.map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-6 border-b py-2.5 text-sm">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">
            Dit is een concept, niet voor productie. De constructie is nog niet nagerekend door een constructeur. Meet de opening ter plaatse in en controleer
            het beslag bij de leverancier.
          </p>
        </div>
      </div>
    </div>
  );
}

function Labelled({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[0.8125rem] text-muted-foreground">{label}</label>
      {children(id)}
    </div>
  );
}

function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: ReadonlyArray<{ id: T; name: string }>; onChange: (v: T) => void }) {
  return (
    <Labelled label={label}>
      {(id) => (
        <select id={id} className={field} value={value} onChange={(e) => onChange(e.target.value as T)}>
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      )}
    </Labelled>
  );
}

function NumberField({ label, value, error, unit = "mm", onChange }: { label: string; value: number; error: boolean; unit?: string; onChange: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <Labelled label={label}>
      {(id) => (
        <div className="relative">
          <input id={id} inputMode="numeric" autoComplete="off" aria-invalid={error} className={cn(field, "pr-12", error && "border-destructive")}
            // While typing the text is leading, otherwise the value.
            value={text ?? (Number.isFinite(value) ? String(value) : "")}
            onChange={(e) => {
              const t = e.target.value.replace(/[^\d]/g, "");
              setText(t);
              onChange(t ? Number(t) : NaN);
            }}
            onBlur={() => setText(null)}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[0.8125rem] text-muted-foreground">{unit}</span>
        </div>
      )}
    </Labelled>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id}>
      <p id={id} className="mb-1.5 text-[0.8125rem] text-muted-foreground">{label}</p>
      <div className={cn("grid gap-1 rounded-sm border border-input bg-card p-1", options.length > 1 && "grid-cols-2")}>
        {options.map(([v, name]) => (
          <label key={v} className={cn("cursor-pointer rounded-[2px] py-1.5 text-center text-sm has-focus-visible:outline has-focus-visible:outline-ring", v === value && "bg-primary text-primary-foreground")}>
            <input type="radio" name={id} className="sr-only" checked={v === value} onChange={() => onChange(v)} />
            {name}
          </label>
        ))}
      </div>
    </div>
  );
}

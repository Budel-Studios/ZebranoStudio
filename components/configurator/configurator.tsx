"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { submitAanvraag } from "@/app/contact/actions";
import { Arrow } from "@/components/ui/arrow";
import { button } from "@/components/ui/button";
import {
  canHaveSidePanel, configCode, defaultSize, designDefaults, DESIGNS, EXECS, execsFor, encodeState, FINISHES, framesFor, getDesign, getPhotoRoom, GLASS,
  glassFor, GRAINS, handlesFor, limits, panelRange, METALS, nameOf,
  normalize, OPEN_QUESTIONS, PATTERNS, PHOTO_ROOMS, RELIEFS, ROOMS, RULES, SHEENS, showsMetal, speciesFor, summaryRows, visibleSteps, woodName,
  type ConfigState, type Design, type Option,
} from "@/data/configurator";
import { woodBase, woodCanvas, type WoodOpts } from "@/components/configurator/textures";
import type { ConfiguratorScene } from "@/components/configurator/scene";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";

/**
 * The door configurator: 3D view (left / top on mobile) and a step-by-step
 * panel. All choices and rules live in data/configurator.ts; the 3D view in
 * components/configurator/scene.ts. The request is sent through the same
 * server action as /contact (lib/email.ts), with the configuration in the
 * message, and ends on /bedankt.
 */

const swatchCache = new Map<string, string>();
function woodSwatch(o: WoodOpts) {
  if (typeof document === "undefined") return "";
  const k = JSON.stringify(o);
  if (!swatchCache.has(k)) swatchCache.set(k, woodCanvas(220, 0.32, o).toDataURL("image/jpeg", 0.85));
  return swatchCache.get(k)!;
}

const ICONS: Record<string, ReactNode> = {
  draaideur: (<><path d="M6 54V4h32v50" /><path d="M6 4l20 6v44L6 54" /><path d="M26 54c0-10 6-18 12-22" strokeDasharray="2 3" /></>),
  taatsdeur: (<><path d="M6 54V4h32v50" /><path d="M14 6l18 5v42l-18 1z" /><circle cx="16" cy="54" r="1.6" /><path d="M8 50c4-6 14-8 26-4" strokeDasharray="2 3" /></>),
  schuifdeur: (<><path d="M2 6h40" /><path d="M6 54V10h18v44M20 54V10h18v44" /><path d="M10 32h8M14 28l-4 4 4 4" /></>),
  roomdivider: (<><path d="M3 4h38M3 54h38" /><path d="M4 4v50M16 4v50M28 4v50M40 4v50" /><path d="M8 18h4M20 18h4M32 18h4" /></>),
};

const optCls = (on: boolean) =>
  cn(
    "relative flex min-h-12 flex-col items-start gap-0.5 rounded-sm border bg-card p-3.5 text-left transition-[border-color,box-shadow] duration-300 ease-door hover:border-foreground/45 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-2",
    on && "border-foreground shadow-[inset_0_0_0_1px_var(--color-foreground)] after:absolute after:right-3 after:top-3 after:size-2 after:rounded-full after:bg-copper",
  );

function Group({ title, aside, note, children }: { title: string; aside?: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-7">
      <h3 className="mb-2.5 flex justify-between gap-3 font-sans text-sm font-semibold tracking-normal">
        {title}
        {aside && <span className="font-normal text-muted-foreground">{aside}</span>}
      </h3>
      {children}
      {note && <p className="mt-2 text-[0.8125rem] text-muted-foreground">{note}</p>}
    </div>
  );
}

function Options<K extends keyof ConfigState>({
  k, list, s, set, cols = 2,
}: { k: K; list: Option[]; s: ConfigState; set: (p: Partial<ConfigState>) => void; cols?: 1 | 2 | 3 }) {
  return (
    <div className={cn("grid gap-2", cols === 1 ? "grid-cols-1" : cols === 3 ? "grid-cols-2 min-[421px]:grid-cols-3" : "grid-cols-2")}>
      {list.map((o) => (
        <button key={o.id} type="button" aria-pressed={String(s[k]) === o.id} onClick={() => set({ [k]: (typeof s[k] === "number" ? Number(o.id) : o.id) } as Partial<ConfigState>)} className={optCls(String(s[k]) === o.id)}>
          <b className="pr-4 text-[0.9375rem] font-medium">{o.name}</b>
          {o.sub && <small className="text-[0.8125rem] leading-snug text-muted-foreground">{o.sub}</small>}
        </button>
      ))}
    </div>
  );
}

function DesignDrawing({ d, s }: { d: Design; s: ConfigState }) {
  const w = 0.9, h = 2.3, c = woodBase(d.slim && !d.slim.species.includes(s.species) ? d.slim.species[0] : s.species, s.finish);
  return (
    <svg viewBox={`-0.05 -0.05 ${w + 0.1} ${h + 0.1}`} className="h-[150px] w-[76px]" aria-hidden>
      {d.regions(w, h).map((r, i) => (
        <rect key={i} x={r.x} y={h - r.y - r.h} width={r.w} height={r.h}
          fill={r.k === "wood" || r.k === "rod" ? `rgb(${c.join(",")})` : r.k === "glass" ? "#cfdcd8" : "var(--color-foreground)"} fillOpacity={r.k === "glass" ? 0.75 : 1} />
      ))}
      <rect x={0} y={0} width={w} height={h} fill="none" stroke="var(--color-foreground)" strokeWidth={0.008} />
    </svg>
  );
}

function Range({ k, label, lim, s, set }: { k: "width" | "height"; label: string; lim: [number, number]; s: ConfigState; set: (p: Partial<ConfigState>) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Group title={label} aside={`${lim[0]}–${lim[1]} mm`}>
      <div className="grid grid-cols-[minmax(0,1fr)_124px] items-center gap-3.5">
        <input type="range" min={lim[0]} max={lim[1]} step={10} value={s[k]} aria-label={label}
          onChange={(e) => set({ [k]: Number(e.target.value) })} className="cfg-range" />
        <label className="flex h-12 items-center rounded-sm border bg-card px-3">
          <input type="number" inputMode="numeric" min={lim[0]} max={lim[1]} value={draft ?? s[k]} aria-label={`${label} in millimeters`}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => { if (draft !== null) set({ [k]: Number(draft) }); setDraft(null); }}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
            className="w-full bg-transparent text-base tabular-nums outline-none" />
          <span className="text-sm text-muted-foreground">mm</span>
        </label>
      </div>
    </Group>
  );
}

export function Configurator({ initial }: { initial: Partial<ConfigState> | null }) {
  const router = useRouter();
  const [s, setS] = useState<ConfigState>(() => normalize(initial ?? {}));
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const hostRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ConfiguratorScene | null>(null);
  const d = getDesign(s.design);
  const steps = visibleSteps(s);
  const idx = Math.max(0, steps.findIndex((st) => st.id === s.step));
  const hasMotion = s.exec !== "roomdivider" || s.dDoor !== "geen";

  const set = (p: Partial<ConfigState>) => {
    if (p.exec && p.exec !== s.exec) setOpen(false);
    setS((prev) => {
      const next = { ...prev, ...p };
      if (p.design && p.design !== prev.design) {
        // Between two sample designs the visitor's own wood and glass stay as they are.
        if (d.slim || getDesign(p.design).slim) Object.assign(next, designDefaults(p.design));
        // One continuous screen has a single panel; other dividers start at the drawn three.
        if (d.slim?.screen) next.panels = 3;
        // Follow the new design's own size, unless the visitor already set one.
        const f = prev.leaves === 2 ? 2 : 1, [w, h] = defaultSize(prev.design, prev.exec), [nw, nh] = defaultSize(p.design, prev.exec);
        if (prev.width === w * f && prev.height === h) Object.assign(next, { width: nw * f, height: nh });
      }
      if (p.exec && p.exec !== prev.exec) {
        const [w, h] = defaultSize(next.design, p.exec);
        next.leaves = p.exec === "roomdivider" ? 1 : prev.leaves;
        next.width = w * (next.leaves === 2 ? 2 : 1);
        next.height = h;
        if (p.exec !== "roomdivider") next.side = designDefaults(next.design).side ?? "geen";
      }
      if (p.leaves && p.leaves !== prev.leaves) next.width = Math.round(p.leaves === 2 ? prev.width * 2 : prev.width / 2);
      return normalize(next);
    });
  };

  const go = (id: ConfigState["step"]) => {
    setS((prev) => ({ ...prev, step: id }));
    bodyRef.current?.scrollTo({ top: 0 });
    if (window.innerWidth < 1024 && bodyRef.current) {
      const top = bodyRef.current.getBoundingClientRect().top + window.scrollY - (hostRef.current?.offsetHeight ?? 0) - 90;
      if (window.scrollY > top) window.scrollTo({ top });
    }
  };

  // 3D view: loaded on the client only, so three.js stays out of the first page load.
  useEffect(() => {
    let alive = true;
    import("@/components/configurator/scene")
      .then(({ ConfiguratorScene }) => {
        if (!alive || !frameRef.current || !canvasRef.current) return;
        sceneRef.current = new ConfiguratorScene(frameRef.current, canvasRef.current);
        setStatus("ready");
      })
      .catch(() => alive && setStatus("error"));
    return () => {
      alive = false;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Stage size, to place the photo so its door opening stays in view.
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStage({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const photo = getPhotoRoom(s.room);
  const frameStyle = useMemo(() => {
    if (!photo || !stage.w) return undefined;
    // Cover the stage where possible, but never crop the opening (with room for a sliding door's run).
    const runW = (photo.x1 - photo.x0) * (s.exec === "schuifdeur" ? 2.6 : 1.3);
    // Keep the opening between the room buttons (top) and the summary (bottom).
    const padTop = 56, padBottom = stage.w < 640 ? 76 : 70, band = Math.max(120, stage.h - padTop - padBottom);
    const scale = Math.min(Math.max(stage.w / photo.w, stage.h / photo.h), band / (photo.y1 - photo.y0), stage.w / runW);
    const w = photo.w * scale, h = photo.h * scale;
    const place = (size: number, box: number, focus: number, at: number) =>
      size <= box ? (box - size) / 2 : Math.min(0, Math.max(box - size, at - focus * scale));
    return {
      width: w,
      height: h,
      left: place(w, stage.w, (photo.x0 + photo.x1) / 2, stage.w / 2),
      top: place(h, stage.h, (photo.y0 + photo.y1) / 2, padTop + band / 2),
    };
  }, [photo, stage, s.exec]);
  const room3d = !photo;

  const sceneKey = useMemo(() => encodeState(s), [s]);
  useEffect(() => {
    if (status === "ready") sceneRef.current?.update(s);
    // Shareable link: the configuration in ?c=…, without adding history entries.
    window.history.replaceState(null, "", `?c=${sceneKey}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneKey, status]);
  useEffect(() => sceneRef.current?.setOpen(open), [open, status]);

  const rows = summaryRows(s);
  const sumParts = [
    nameOf(EXECS, s.exec) + (s.exec === "roomdivider" ? (d.slim?.screen ? "" : `, ${s.panels} panelen`) : s.leaves === 2 ? ", dubbel" : ""),
    `${s.width} × ${s.height} mm`,
    ...(d.hasWood ? [`${woodName(s)}, ${nameOf(FINISHES, s.finish).toLowerCase()}`] : []),
    ...(d.hasGlass ? [nameOf(GLASS, s.glass).toLowerCase() + (d.hasWood && !/glas$/i.test(nameOf(GLASS, s.glass)) ? " glas" : "")] : []),
    ...(d.slim ? [] : [`${nameOf(METALS, s.metal).toLowerCase()} beslag`]),
  ];

  return (
    <section className="px-3 pb-3 pt-[76px] sm:px-4 sm:pt-[84px] lg:h-[100svh]">
      <h1 className="sr-only">Stel je deur samen in 3D</h1>
      <div className="mx-auto grid h-full max-w-[1600px] gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)]">
        {/* 3D view */}
        <div ref={hostRef} className="sticky top-[72px] z-10 h-[46svh] min-h-[300px] overflow-hidden rounded-sm bg-sand sm:top-[80px] lg:relative lg:top-0 lg:h-full">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo.src} alt="" aria-hidden className="absolute inset-0 size-full scale-110 object-cover opacity-70 blur-2xl" />
          )}
          <div ref={frameRef} className="absolute inset-0" style={frameStyle}>
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.src} alt={`Ruimte: ${photo.sub.toLowerCase()}`} className="absolute inset-0 size-full select-none" draggable={false} />
            )}
            <canvas ref={canvasRef} className={cn("absolute inset-0 size-full", room3d && "cursor-grab touch-pan-y active:cursor-grabbing")}
              aria-label={room3d ? "3D-weergave van je deur. Sleep om rond te kijken." : "Je deur in de gekozen ruimte."} />
          </div>
          {status !== "ready" && (
            <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
              {status === "error" ? "De 3D-weergave kon niet laden. Je kunt je deur wel samenstellen." : "De 3D-weergave laadt…"}
            </p>
          )}
          <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2 sm:inset-x-4 sm:top-4">
            <div className="min-w-0">
              <div className="no-scrollbar -m-1 flex gap-1.5 overflow-x-auto p-1" role="group" aria-label="Kies de ruimte">
                {[...PHOTO_ROOMS.map((r) => ({ id: r.id as ConfigState["room"], name: r.name, sub: r.sub, on: s.room === r.id })),
                  { id: (room3d ? s.room : "japandi") as ConfigState["room"], name: "3D", sub: "Vrij rondkijken in een 3D-ruimte", on: room3d }].map((r) => (
                  <button key={r.name} type="button" aria-pressed={r.on} onClick={() => set({ room: r.id })} title={r.sub}
                    className={cn("h-9 shrink-0 rounded-sm border px-3 text-[0.8125rem] backdrop-blur-md transition-colors duration-300",
                      r.on ? "border-foreground bg-foreground text-background" : "border-foreground/15 bg-background/80 hover:border-foreground")}>
                    {r.name}
                  </button>
                ))}
              </div>
              {room3d && (
                <div className="no-scrollbar -m-1 mt-0.5 flex gap-1.5 overflow-x-auto p-1" role="group" aria-label="Kies de 3D-ruimte">
                  {ROOMS.map((r) => (
                    <button key={r.id} type="button" aria-pressed={s.room === r.id} onClick={() => set({ room: r.id })} title={r.sub}
                      className={cn("h-8 shrink-0 rounded-sm border px-2.5 text-xs backdrop-blur-md transition-colors duration-300",
                        s.room === r.id ? "border-foreground/60 bg-background text-foreground" : "border-foreground/10 bg-background/60 text-foreground/75 hover:border-foreground")}>
                      {r.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex shrink-0 gap-1.5">
              {hasMotion && (
                <button type="button" onClick={() => setOpen((o) => !o)} className="h-9 rounded-sm border border-foreground/15 bg-background/80 px-3 text-[0.8125rem] backdrop-blur-md hover:border-foreground">
                  {open ? "Sluit" : "Open"}<span className="max-sm:hidden"> de deur</span>
                </button>
              )}
              {room3d && <button type="button" onClick={() => sceneRef.current?.resetView()} className="h-9 rounded-sm border border-foreground/15 bg-background/80 px-3 text-[0.8125rem] backdrop-blur-md hover:border-foreground max-sm:hidden">
                Beeld terug
              </button>}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-4 bottom-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 sm:inset-x-6 sm:bottom-5">
            <p className="font-display text-2xl font-light leading-none sm:text-4xl">
              {d.name}<span className="text-copper">.</span>
            </p>
            <p className="rounded-sm bg-background/70 px-1.5 text-[0.8125rem] text-foreground/80 backdrop-blur-sm sm:text-sm">{sumParts.join(" · ")}</p>
          </div>
        </div>

        {/* Panel */}
        <div className="flex flex-col rounded-sm border bg-background lg:h-full lg:overflow-hidden">
          <div className="border-b px-5 pb-3 pt-4 sm:px-7">
            <ol className="flex gap-1" aria-label="Stappen">
              {steps.map((st, j) => (
                <li key={st.id} className="flex flex-1">
                  <button type="button" onClick={() => go(st.id)} aria-label={`Stap ${j + 1}: ${st.t}`} aria-current={j === idx ? "step" : undefined}
                    className="relative h-6 flex-1 after:absolute after:inset-x-0 after:top-[11px] after:h-0.5 after:transition-colors after:duration-500">
                    <span aria-hidden className={cn("absolute inset-x-0 top-[11px] h-0.5", j < idx ? "bg-foreground/45" : j === idx ? "top-[10px] h-[3px] bg-copper" : "bg-border")} />
                  </button>
                </li>
              ))}
            </ol>
            <p className="mt-1 flex justify-between gap-3 text-[0.8125rem] text-muted-foreground">
              <span>Stap {idx + 1} van {steps.length}</span>
              <span>{steps[idx].t}</span>
            </p>
          </div>

          <div ref={bodyRef} className="flex-1 px-5 pb-8 pt-7 sm:px-7 lg:overflow-y-auto">
            <StepBody s={s} set={set} d={d} rows={rows} onSent={() => router.push("/bedankt")} />
          </div>

          <div className="sticky bottom-0 flex gap-2.5 border-t bg-background px-5 py-4 sm:px-7 lg:static lg:rounded-b-sm">
            {idx > 0 && (
              <button type="button" onClick={() => go(steps[idx - 1].id)} className={button({ variant: "outline", size: "lg" })}>
                Vorige
              </button>
            )}
            {idx < steps.length - 1 && (
              <button type="button" onClick={() => go(steps[idx + 1].id)} className={cn(button({ size: "lg" }), "flex-1")}>
                {idx === steps.length - 2 ? "Naar overzicht" : `Volgende: ${steps[idx + 1].t.split(" ")[0].toLowerCase()}`}
                <Arrow diagonal={false} />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function StepBody({ s, set, d, rows, onSent }: { s: ConfigState; set: (p: Partial<ConfigState>) => void; d: Design; rows: Array<[string, string]>; onSent: () => void }) {
  const head = (eyebrow: string, title: string, lead: ReactNode) => (
    <>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-4 text-3xl leading-[1.08] sm:text-[2.375rem]">{title}</h2>
      <p className="mb-7 mt-3 max-w-[42ch] text-muted-foreground">{lead}</p>
    </>
  );
  const metalOpts = (
    <div className="grid grid-cols-2 gap-2">
      {METALS.map((m) => (
        <button key={m.id} type="button" aria-pressed={s.metal === m.id} onClick={() => set({ metal: m.id })} className={cn(optCls(s.metal === m.id), "flex-row items-center gap-3")}>
          <span className="size-6 shrink-0 rounded-full border" style={{ background: m.c }} />
          <b className="text-[0.9375rem] font-medium">{m.name}</b>
        </button>
      ))}
    </div>
  );

  switch (s.step) {
    case "ontwerp":
      return (
        <>
          {head("Collectie", "Kies je ontwerp", "Het ontwerp bepaalt de vlakverdeling en de materialen. Daarna kies je hoe de deur opengaat.")}
          <div className="grid gap-2">
            {DESIGNS.map((x) => (
              <button key={x.id} type="button" aria-pressed={s.design === x.id} onClick={() => set({ design: x.id })}
                className={cn(optCls(s.design === x.id), "grid grid-cols-[76px_minmax(0,1fr)] items-center gap-4")}>
                <DesignDrawing d={x} s={s} />
                <span>
                  <b className="text-[0.9375rem] font-medium">{x.name}</b>
                  <small className="mt-1 block text-[0.8125rem] leading-snug text-muted-foreground">{x.text}</small>
                  <span className="mt-2 block text-xs text-copper">{x.status}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      );
    case "uitvoering": {
      const r = panelRange(s);
      return (
        <>
          {head("Uitvoering", d.execs?.[0] === "roomdivider" ? "Vast in de ruimte" : "Hoe gaat hij open?", d.execs ? `${d.name} is getekend als ${nameOf(EXECS, d.execs[0]).toLowerCase()}.` : "Elk ontwerp maken we als draaideur, taatsdeur, schuifdeur of roomdivider.")}
          <Group title="Uitvoering">
            <div className="grid grid-cols-2 gap-2">
              {execsFor(d).map((x) => (
                <button key={x.id} type="button" aria-pressed={s.exec === x.id} onClick={() => set({ exec: x.id })} className={optCls(s.exec === x.id)}>
                  <svg viewBox="0 0 44 58" fill="none" stroke="currentColor" strokeWidth={1.25} className="mb-1 h-14 w-11" aria-hidden>{ICONS[x.id]}</svg>
                  <b className="text-[0.9375rem] font-medium">{x.name}</b>
                  <small className="text-[0.8125rem] leading-snug text-muted-foreground">{d.slim && x.id === "roomdivider" ? "Vast van vloer tot plafond" : x.sub}</small>
                </button>
              ))}
            </div>
          </Group>
          {s.exec !== "roomdivider" && (
            <Group title="Aantal deuren"><Options k="leaves" s={s} set={set} list={[{ id: "1", name: "Enkele deur" }, { id: "2", name: "Dubbele deur" }]} /></Group>
          )}
          {s.exec === "draaideur" && s.leaves === 1 && (
            <Group title="Draairichting" note="Gezien vanaf de kant waar de deur naartoe opendraait.">
              <Options k="hinge" s={s} set={set} list={[{ id: "links", name: "Scharnieren links" }, { id: "rechts", name: "Scharnieren rechts" }]} />
            </Group>
          )}
          {s.exec === "taatsdeur" && s.leaves === 1 && (
            <Group title="Taatspunt" note="Het draaipunt ligt een stukje uit de rand; de precieze plek bepalen we samen.">
              <Options k="pivot" s={s} set={set} list={[{ id: "links", name: "Aan de linkerkant" }, { id: "rechts", name: "Aan de rechterkant" }]} />
            </Group>
          )}
          {canHaveSidePanel(s) && (
            <Group title="Vast paneel naast de deur" note="Even breed als de deur, met dezelfde staven.">
              <Options k="side" s={s} set={set} list={[{ id: "vast", name: "Met vast paneel" }, { id: "geen", name: "Alleen de deur" }]} />
            </Group>
          )}
          {s.exec === "schuifdeur" && (
            <>
              {s.leaves === 1 && (
                <Group title="Schuifrichting"><Options k="slide" s={s} set={set} list={[{ id: "links", name: "Opent naar links" }, { id: "rechts", name: "Opent naar rechts" }]} /></Group>
              )}
              {d.slim ? <Group title="Montage" note="Voor de wand, met de rail verborgen in een houten koof." /> : <Group title="Montage">
                <Options k="mount" s={s} set={set} list={[{ id: "op", name: "Voor de wand", sub: "Zichtbare rail" }, { id: "in", name: "In de wand", sub: "Verdwijnt in een sparing" }]} />
              </Group>}
            </>
          )}
          {s.exec === "roomdivider" && (
            <>
              {!d.slim?.screen && <Group title="Aantal panelen" aside={`${r[0]} tot ${r[1]}`}>
                <div className="flex w-max items-center rounded-sm border bg-card">
                  <button type="button" className="size-12 text-xl" aria-label="Eén paneel minder" onClick={() => set({ panels: s.panels - 1 })}>−</button>
                  <output className="min-w-14 text-center tabular-nums">{s.panels}</output>
                  <button type="button" className="size-12 text-xl" aria-label="Eén paneel meer" onClick={() => set({ panels: s.panels + 1 })}>+</button>
                </div>
              </Group>}
              {d.slim ? <Group title="Opstelling" note={d.slim.screen ? "Eén doorlopend scherm, vast tussen vloer en plafond." : "Losse, vaste panelen tussen vloer en plafond, met 220 mm ruimte ertussen."} /> : <Group title="Deurdeel"><Options k="dDoor" s={s} set={set} list={[{ id: "geen", name: "Alleen vaste panelen" }, { id: "taats", name: "Met een taatsdeur" }]} /></Group>}
              {s.dDoor !== "geen" && (
                <Group title="Plek van de deur"><Options k="dPos" s={s} set={set} cols={3} list={[{ id: "links", name: "Links" }, { id: "midden", name: "Midden" }, { id: "rechts", name: "Rechts" }]} /></Group>
              )}
            </>
          )}
        </>
      );
    }
    case "maten": {
      const L = limits(s), r = RULES[s.exec], f = s.leaves === 2 && s.exec !== "roomdivider" ? 2 : 1;
      const wl = s.exec === "roomdivider" ? "Totale breedte" : s.exec === "schuifdeur" ? "Breedte doorgang" : s.leaves === 2 ? "Breedte (beide deuren)" : "Breedte deur";
      const pre = s.exec === "roomdivider" ? [[2400, 2600], [3600, 2700], [4800, 2800]] : s.exec === "taatsdeur" ? [[1000, 2400], [1200, 2700], [1400, 3000]] : [[830, 2315], [930, d.slim ? 2315 : 2400], [1000, 2600]];
      return (
        <>
          {head("Maatvoering", "Hoe groot wordt hij?", "Geef de maat van de deur zelf. De definitieve maat stemmen we later samen af.")}
          <Range k="width" label={wl} lim={L.w} s={s} set={set} />
          <Range k="height" label="Hoogte" lim={L.h} s={s} set={set} />
          <Group title="Veelgekozen">
            <div className="flex flex-wrap gap-2">
              {pre.map(([w, h]) => (
                <button key={`${w}x${h}`} type="button" onClick={() => set({ width: w * f, height: h })} className="h-9 rounded-sm border px-3 text-[0.8125rem] hover:border-foreground">
                  {w * f} × {h}
                </button>
              ))}
            </div>
          </Group>
          <p className="text-[0.8125rem] text-muted-foreground">De grenzen zijn voorbeeldwaarden en worden nog bevestigd.{r.note ? ` Bij een ${s.exec} is ${r.note}.` : ""}</p>
        </>
      );
    }
    case "materiaal": {
      if (!d.hasWood)
        return (
          <>
            {head("Materiaal", "Profiel en kleur", `${d.name} heeft geen houten vlakken. Je kiest hier de kleur van het profiel; het beslag krijgt dezelfde kleur.`)}
            <Group title="Profielkleur">{metalOpts}</Group>
          </>
        );
      const base: WoodOpts = { species: s.species, finish: s.finish, pattern: s.pattern, grain: s.grain };
      const sw = (k: "species" | "finish" | "pattern", list: Option[]) => (
        <div className="grid grid-cols-2 gap-2">
          {list.map((o) => (
            <button key={o.id} type="button" aria-pressed={s[k] === o.id} onClick={() => set({ [k]: o.id } as Partial<ConfigState>)}
              className={cn(optCls(s[k] === o.id), "gap-0 overflow-hidden p-0 after:bottom-4 after:top-auto")}>
              <span className="block aspect-[4/3] w-full border-b bg-cover bg-center" style={{ backgroundImage: `url(${woodSwatch({ ...base, [k]: o.id })})` }} />
              <span className="flex flex-col px-3 pb-3 pt-2.5">
                <b className="text-[0.9375rem] font-medium">{o.name}</b>
                {o.sub && <small className="text-[0.8125rem] leading-snug text-muted-foreground">{o.sub}</small>}
              </span>
            </button>
          ))}
        </div>
      );
      if (d.slim)
        return (
          <>
            {head("Materiaal", "Massief hout", `${d.name} maken we van ${woodName(s).toLowerCase()}, zonder fineer. Je kiest de kleur en de glans.`)}
            {d.slim.species.length > 1 && <Group title="Houtsoort">{sw("species", speciesFor(d))}</Group>}
            <Group title="Kleur en afwerking">{sw("finish", FINISHES)}</Group>
            <Group title="Glans"><Options k="sheen" s={s} set={set} list={SHEENS} /></Group>
            <p className="text-[0.8125rem] text-muted-foreground">Stalen en kleuren op het scherm zijn indicatief. Het echte hout zie je bij de afspraak.</p>
          </>
        );
      const parket = s.pattern === "parket";
      return (
        <>
          {head("Materiaal", "Hout en afwerking", "Houtsoort, kleur, patroon en reliëf kies je los van elkaar.")}
          <Group title="Houtsoort">{sw("species", speciesFor(d))}</Group>
          <Group title="Kleur en afwerking">{sw("finish", FINISHES)}</Group>
          <Group title="Glans"><Options k="sheen" s={s} set={set} list={SHEENS} /></Group>
          <Group title="Patroon">{sw("pattern", PATTERNS)}</Group>
          <Group title={parket ? "Richting van het patroon" : "Nerfrichting"}><Options k="grain" s={s} set={set} list={GRAINS} /></Group>
          {parket && !RULES.reliefMetParket ? (
            <Group title="Reliëf" note="Reliëf combineren we (nog) niet met het parketpatroon." />
          ) : (
            <Group title="Reliëf of 3D-bewerking" note="Het reliëf volgt de nerfrichting."><Options k="relief" s={s} set={set} list={RELIEFS} /></Group>
          )}
          <p className="text-[0.8125rem] text-muted-foreground">Stalen en kleuren op het scherm zijn indicatief. Het echte hout zie je bij de afspraak.</p>
        </>
      );
    }
    case "glas":
      return (
        <>
          {head("Glas", "Welk glas?", d.hasWood ? d.id === "walnoot-02" ? "Je kiest het glas van het grote middenvlak. De stroken onder en boven zijn altijd helder." : d.slim?.mixed ? "Getekend met ribbelglas (staand en liggend), blokjesglas en helder glas door elkaar. Liever één soort in alle vakken? Dat kan ook." : `Het glas in ${d.name} maken we in een van deze glassoorten.` : `Het glasvlak van ${d.name} maken we in een van deze glassoorten.`)}
          <Group title="Glassoort">
            <div className="grid grid-cols-2 gap-2">
              {glassFor(d).map((g) => (
                <button key={g.id} type="button" aria-pressed={s.glass === g.id} onClick={() => set({ glass: g.id })} className={cn(optCls(s.glass === g.id), "flex-row items-center gap-3")}>
                  <span className="size-6 shrink-0 rounded-full border"
                    style={{ background: g.c, opacity: 0.35 + g.o * 0.65, backgroundImage: g.bump === "blokjes" ? "linear-gradient(rgba(0,0,0,.22) 1px,transparent 1px),linear-gradient(90deg,rgba(0,0,0,.22) 1px,transparent 1px)" : g.bump ? "repeating-linear-gradient(90deg,transparent 0 3px,rgba(0,0,0,.18) 3px 4px)" : undefined, backgroundSize: g.bump === "blokjes" ? "6px 6px" : undefined }} />
                  <b className="text-[0.9375rem] font-medium">{g.name}</b>
                </button>
              ))}
            </div>
          </Group>
        </>
      );
    case "beslag":
      return (
        <>
          {head("Details", "Beslag en afwerking", d.slim ? "Het staal en het beslag zitten zoveel mogelijk verborgen in het hout." : "De greep en de kleur van het beslag maken de deur af.")}
          {!(d.slim && s.exec === "roomdivider") && <Group title="Greep"><Options k="handle" s={s} set={set} list={handlesFor(s)} /></Group>}
          {!showsMetal(s) ? null : d.hasWood ? <Group title={d.slim ? "Kleur van de scharnieren" : "Beslagkleur"}>{metalOpts}</Group> : <Group title="Beslagkleur" note={`Volgt de profielkleur: ${nameOf(METALS, s.metal)}.`} />}
          {(s.exec === "draaideur" || s.exec === "taatsdeur") && (
            <Group title="Kozijn of omlijsting"><Options k="frame" s={s} set={set} cols={1} list={framesFor(s)} /></Group>
          )}
          {s.exec === "schuifdeur" && (
            <Group title="Rail" note={d.slim ? "De rail zit uit het zicht in een houten koof." : s.mount === "op" ? "Een slanke rail boven de opening, in de beslagkleur." : "De deur loopt in een sparing in de wand; de rail zit verborgen."} />
          )}
          {s.exec === "roomdivider" && <Group title="Profielen" note={d.slim ? "Geen zichtbare profielen: de panelen staan met stelpennen vast in vloer en plafond." : "Vloer- en plafondprofiel en de stijlen tussen de panelen in de beslagkleur."} />}
        </>
      );
    case "overzicht":
      return (
        <>
          {head("Overzicht", `Jouw ${d.name}`, "Klopt alles? Vraag een voorstel aan. We nemen contact met je op om je deur samen verder uit te werken.")}
          <dl className="mb-6 border-t">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[minmax(0,10em)_minmax(0,1fr)] gap-3 border-b py-2.5 text-[0.9375rem]">
                <dt className="text-muted-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <details className="mb-7 border-b pb-3">
            <summary className="cursor-pointer text-sm font-medium">Nog te bevestigen in deze eerste versie</summary>
            <ul className="mt-2.5 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {OPEN_QUESTIONS.map((q) => <li key={q}>{q}</li>)}
            </ul>
          </details>
          <RequestForm s={s} onSent={onSent} />
        </>
      );
  }
}

const field = "w-full rounded-sm border border-input bg-card px-3 py-3 text-base outline-none transition-colors focus:border-foreground";
const lab = "flex flex-col gap-1.5 text-sm font-medium";

function RequestForm({ s, onSent }: { s: ConfigState; onSent: () => void }) {
  const [type, setType] = useState<"particulier" | "zakelijk">("particulier");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const missing = [
      v("naam").length < 2 && "je naam",
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("email")) && "een geldig e-mailadres",
      !f.get("akkoord") && "je akkoord met de privacyverklaring",
    ].filter(Boolean);
    if (missing.length) return setError(`Vul nog in: ${missing.join(", ")}.`);
    const code = configCode(s);
    const link = `${window.location.origin}/configurator?c=${encodeState(s)}`;
    const bericht = [
      `Aanvraag via de configurator (${code})`,
      "",
      ...summaryRows(s).map(([k, val]) => `${k}: ${val}`),
      `Getoond in de ruimte: ${getPhotoRoom(s.room)?.name ?? nameOf(ROOMS, s.room)} (alleen sfeer)`,
      "",
      `Configuratie openen: ${link}`,
      ...(v("opmerking") ? ["", `Opmerking: ${v("opmerking")}`] : []),
    ].join("\n");
    const payload = new FormData();
    payload.set("data", JSON.stringify({
      type, reden: "voorstel", producten: [s.exec], naam: v("naam"), bedrijf: v("bedrijf"), email: v("email"),
      telefoon: v("telefoon"), plaats: v("plaats"), bericht: bericht.slice(0, 3000), privacyAkkoord: true, website: v("website"),
    }));
    setBusy(true);
    setError(null);
    const res = await submitAanvraag(payload).catch(() => ({ ok: false as const, error: "Versturen is niet gelukt. Probeer het later opnieuw." }));
    setBusy(false);
    if (res.ok) {
      track("generate_lead", { form: "aanvraag", wens: type, location: "configurator" });
      onSent();
    } else setError(res.error);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-3.5 min-[421px]:grid-cols-2"
      onInput={() => { if (!started.current) { started.current = true; track("form_start", { form: "aanvraag", location: "configurator" }); } }}>
      <div className="col-span-full grid grid-cols-2 gap-2" role="radiogroup" aria-label="Ik ben">
        {(["particulier", "zakelijk"] as const).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)} className={optCls(type === t)}>
            <b className="text-[0.9375rem] font-medium">{t === "particulier" ? "Particulier" : "Zakelijk"}</b>
          </button>
        ))}
      </div>
      <label className={lab}>Naam<input name="naam" autoComplete="name" className={field} /></label>
      <label className={lab}>Telefoon<input name="telefoon" type="tel" autoComplete="tel" className={field} /></label>
      <label className={cn(lab, "col-span-full")}>E-mailadres<input name="email" type="email" autoComplete="email" className={field} /></label>
      {type === "zakelijk" && <label className={cn(lab, "col-span-full")}>Bedrijf<input name="bedrijf" autoComplete="organization" className={field} /></label>}
      <label className={cn(lab, "col-span-full")}>Plaats<input name="plaats" autoComplete="address-level2" className={field} /></label>
      <label className={cn(lab, "col-span-full")}>
        <span>Opmerking <span className="font-normal text-muted-foreground">(optioneel)</span></span>
        <textarea name="opmerking" rows={3} placeholder="Wanneer wil je de deur, en is er al een bouwtekening?" className={field} />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute left-[-9999px] h-0 w-0 opacity-0" />
      <label className="col-span-full flex items-start gap-2.5 text-sm text-muted-foreground">
        <input name="akkoord" type="checkbox" className="mt-0.5 size-[18px] accent-[var(--color-primary)]" />
        <span>
          Ik ga akkoord met de <Link href="/privacy" className="link-line text-foreground">privacyverklaring</Link>.
        </span>
      </label>
      {error && <p className="col-span-full text-sm text-destructive" role="alert">{error}</p>}
      <button type="submit" disabled={busy} className={cn(button({ size: "lg" }), "col-span-full")}>
        {busy ? "Bezig met versturen…" : "Vraag een voorstel"}
        <Arrow diagonal={false} />
      </button>
    </form>
  );
}

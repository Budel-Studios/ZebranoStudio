"use client";

import { Fragment, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Columns2, Merge, Minus, Plus, Redo2, Rows2, Undo2 } from "lucide-react";
import {
  atelierRegions, ATELIER_RULES, ATELIER_T, BAR_WIDTHS, barsOf, canSplit, clearRect, encodeAtelier, fillRegions, gridPanes, hasDepth, hasDirection, isDeep, letter,
  mergePanes, moveBar, parseAtelier, PRESETS, sorted, splitPanes, tooSmall, UNIT, WOOD_FILLS,
  type Atelier, type Bar, type FillId, type PartId,
} from "@/data/atelier";
import { fillName, GLASS, movesTo, partSize, woodName, type ConfigState, type GrainId, type Region } from "@/data/configurator";
import { woodCanvas } from "@/components/configurator/textures";
import { cn } from "@/lib/utils";

/**
 * The drawing board of /atelier: tap a pane, divide it, join panes, slide the
 * bars and choose what is in each pane. All rules are in data/atelier.ts; the
 * layout is one string in the configuration (`panes`), which makes undo,
 * sharing and the 3D view simple.
 */

const noop = () => () => {};
/** False on the server and during hydration: the wood is drawn on a canvas. */
const useBrowser = () => useSyncExternalStore(noop, () => true, () => false);

const woodUrls = new Map<string, string>();
function woodUrl(species: ConfigState["species"], finish: ConfigState["finish"]) {
  const k = `${species}${finish}`;
  if (!woodUrls.has(k)) {
    const c = woodCanvas(512, 0.6, { species, finish, pattern: "recht", grain: "v" }), x = c.getContext("2d")!;
    // As light as the same wood looks in the 3D view.
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = "color-dodge";
    x.fillStyle = "rgb(64,64,64)";
    x.fillRect(0, 0, c.width, c.height);
    woodUrls.set(k, c.toDataURL("image/jpeg", 0.85));
  }
  return woodUrls.get(k)!;
}

const GRAINS_DRAWN = [0, 90, 45, -45];
/** Patterns the drawings refer to: wood per direction of the grain, and the glass. Once per page. */
function Patterns({ id, s }: { id: string; s: ConfigState }) {
  if (!useBrowser()) return null;
  const warm = s.finish === "naturel" || s.finish === "wit" ? "gerookt" : s.finish;
  return (
    <svg className="absolute size-0" aria-hidden>
      <defs>
        {[["", s.finish], ["w", warm]].flatMap(([k, finish]) => GRAINS_DRAWN.map((turn) => (
          <pattern key={k + turn} id={`${id}wood${k}${turn}`} patternUnits="userSpaceOnUse" width={0.6} height={0.6} patternTransform={`rotate(${turn})`}>
            <image href={woodUrl(s.species, finish as ConfigState["finish"])} width={0.6} height={0.6} preserveAspectRatio="none" />
          </pattern>
        )))}
        {[["v", 0], ["h", 90]].map(([k, turn]) => (
          <Fragment key={k}>
            <linearGradient id={`${id}rib${k}`} x1={0} x2={1}>
              <stop offset="0" stopColor="#fff" stopOpacity={0.65} /><stop offset="0.55" stopColor="#5d6b66" stopOpacity={0.5} /><stop offset="1" stopColor="#fff" stopOpacity={0.2} />
            </linearGradient>
            <pattern id={`${id}ribbel${k}`} patternUnits="userSpaceOnUse" width={0.014} height={0.014} patternTransform={`rotate(${turn})`}>
              <rect width={0.014} height={0.014} fill={`url(#${id}rib${k})`} />
            </pattern>
          </Fragment>
        ))}
        <pattern id={`${id}blokjes`} patternUnits="userSpaceOnUse" width={0.022} height={0.022}>
          <rect width={0.022} height={0.022} fill="#5d6b66" fillOpacity={0.45} /><rect x={0.003} y={0.003} width={0.016} height={0.016} fill="#fff" fillOpacity={0.55} />
        </pattern>
        {[[0, 0, 1, 0], [0, 0, 0, 1], [1, 0, 0, 0], [0, 1, 0, 0]].map(([x1, y1, x2, y2], i) => (
          <linearGradient key={i} id={`${id}tilt${i}`} x1={x1} y1={y1} x2={x2} y2={y2}>
            <stop offset="0" stopColor="#fff" stopOpacity={0.22} /><stop offset="1" stopColor="#000" stopOpacity={0.42} />
          </linearGradient>
        ))}
      </defs>
    </svg>
  );
}

/** The parts of a leaf or a sample, y upwards: textured wood, darker where it lies deeper, and the glass types. */
function Art({ id, regions, T }: { id: string; regions: Region[]; T: number }) {
  return regions.map((r, i) => {
    const box = { x: r.x, y: r.y, width: r.w, height: r.h }, d = r.path && `M${r.path.map((p) => p.join(" ")).join("L")}Z`;
    if (r.k === "glass") {
      const g = GLASS.find((x) => x.id === r.glass) ?? GLASS[0], over = g.bump === "glas" ? `ribbel${r.across ? "h" : "v"}` : g.bump;
      return (
        <g key={i}>
          <rect {...box} fill={g.id === "helder" ? "#d5e3de" : g.c} fillOpacity={g.id === "satijn" ? 1 : 0.86} />
          {over ? <rect {...box} fill={`url(#${id}${over})`} /> : g.id !== "satijn" && <path d={`M${r.x} ${r.y + r.h * 0.55}L${r.x + r.w * 0.6} ${r.y + r.h}H${r.x + r.w * 0.85}L${r.x} ${r.y + r.h * 0.32}Z`} fill="#fff" fillOpacity={0.16} />}
        </g>
      );
    }
    const paint = r.tone === "slot" ? "#171412" : `url(#${id}wood${r.tone === "warm" ? "w" : ""}${r.path ? Math.round(((((r.turn ?? 0) + 270) % 180) - 90)) : r.rail ? 90 : 0})`;
    const deep = r.tone === "slot" ? 0 : Math.min(r.tone === "shade" ? 0.42 : 0.14, (T - (r.t ?? T)) * 12), edge = { stroke: "#000", strokeOpacity: 0.28, strokeWidth: 0.0014 };
    return (
      <g key={i}>
        {d ? <path d={d} fill={paint} /> : <rect {...box} fill={paint} />}
        {r.k === "block" ? <rect {...box} fill={`url(#${id}tilt${r.tilt ?? 0})`} {...edge} /> : d ? <path d={d} fill="#000" fillOpacity={deep} {...edge} /> : <rect {...box} fill="#000" fillOpacity={deep} {...edge} />}
      </g>
    );
  });
}

/** A sample of one fill, about 26 × 18 cm. */
function Sample({ id, fill, dir, T }: { id: string; fill: FillId; dir: GrainId; T: number }) {
  const w = 0.27, h = 0.18;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" className="block aspect-[3/2] w-full bg-sand" aria-hidden>
      <g transform={`translate(0 ${h}) scale(1 -1)`}><Art id={id} T={T} regions={fillRegions(fill, dir, w, h, T)} /></g>
    </svg>
  );
}

const PART_NAMES: Record<PartId, string> = { deur: "Deur", zij: "Zijlicht", boven: "Bovenlicht" };
const ink = "var(--color-foreground)", copper = "var(--color-copper)";

/** Front view of one part: panes to tap and bars to slide. */
function Board({ id, s, part, a, sel, onTap, onMove, onDrop }: {
  id: string; s: ConfigState; part: PartId; a: Atelier; sel: number[]; onTap: (i: number, more: boolean) => void; onMove: (list: Atelier[PartId]) => void; onDrop: (list: Atelier[PartId] | null) => void;
}) {
  const q = partSize(s, part)!, T = hasDepth(a) ? ATELIER_T.diep : ATELIER_T.vlak, list = a[part], bars = barsOf(list), inset = useRef<SVGGElement>(null);
  const [held, setHeld] = useState<{ bar: Bar; list: typeof list; grip: number; next: typeof list | null } | null>(null);
  const pad = 0.02, f = Math.max(0.045, Math.min(0.075, q.h * 0.032));
  const frame: Region[] = [
    { k: "wood", x: 0, y: 0, w: q.x, h: q.h }, { k: "wood", x: q.w - q.x, y: 0, w: q.x, h: q.h },
    { k: "wood", x: q.x, y: 0, w: q.clear.w, h: q.y, rail: true }, { k: "wood", x: q.x, y: q.y + q.clear.h, w: q.clear.w, h: q.h - q.y - q.clear.h, rail: true },
  ];
  const at = (e: PointerEvent, dir: GrainId) => {
    const m = inset.current!.getScreenCTM()!.inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return Math.round(dir === "v" ? (p.x / q.clear.w) * UNIT : (p.y / q.clear.h) * UNIT);
  };
  /** Is `y` the bar being held, at the place it has been moved to? */
  const same = (x: Bar, y: Bar, moved: typeof list | null) => {
    const i = held!.list.findIndex((p) => (x.dir === "v" ? p.r === x.at && p.b === x.from : p.t === x.at && p.l === x.from)), p = (moved ?? held!.list)[i];
    return x.dir === y.dir && x.from === y.from && !!p && y.at === (x.dir === "v" ? p.r : p.t);
  };
  /** In steps of 5 mm. */
  const slide = (from: typeof list, bar: Bar, to: number) => {
    const mm = UNIT / ((bar.dir === "v" ? q.clear.w : q.clear.h) * 200);
    return moveBar(from, bar, Math.round(to / mm) * mm, q.clear, a.bar);
  };
  const keys = (e: KeyboardEvent, bar: Bar) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    onDrop(slide(list, bar, bar.at + (step * 0.01 * UNIT) / (bar.dir === "v" ? q.clear.w : q.clear.h)));
  };
  return (
    <svg viewBox={`${-pad} ${-pad} ${q.w + 2 * pad} ${q.h + 2 * pad}`} className="h-full max-h-full w-full select-none" role="group" aria-label={`Indeling van ${PART_NAMES[part].toLowerCase()}`}>
      <g transform={`translate(0 ${q.h}) scale(1 -1)`}>
        <Art id={id} T={T} regions={[...frame, ...atelierRegions(list, q.x, q.y, q.clear, a.bar, T)]} />
        {part === "deur" && s.exec !== "roomdivider" && (
          <rect x={movesTo(s) === "rechts" ? 0.017 : q.w - 0.051} y={0.88} width={0.034} height={0.36} fill={`url(#${id}wood0)`} stroke="#000" strokeOpacity={0.45} strokeWidth={0.003} />
        )}
        <path d={`M0 0H${q.w}V${q.h}H0Z`} fill="none" stroke={ink} strokeWidth={0.006} />
        <g ref={inset} transform={`translate(${q.x} ${q.y})`}>
          {list.map((p, i) => {
            const c = clearRect(p, q.clear, a.bar), on = sel.includes(i), bad = tooSmall(p, q.clear, a.bar), r = Math.min(f * 0.85, c.w * 0.42, c.h * 0.42);
            return (
              <g key={i} role="button" tabIndex={0} aria-pressed={on} aria-label={`Vak ${letter(i)}: ${fillName(p)}, ${Math.round(c.w * 1000)} bij ${Math.round(c.h * 1000)} mm`}
                className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-copper"
                onClick={(e) => onTap(i, e.shiftKey || e.ctrlKey || e.metaKey)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(i, e.shiftKey); } }}>
                <rect x={c.x} y={c.y} width={c.w} height={c.h} fill={on ? copper : "transparent"} fillOpacity={0.16} stroke={bad ? "var(--color-destructive)" : on ? copper : "transparent"} strokeWidth={0.012} />
                <circle cx={c.x + c.w / 2} cy={c.y + c.h / 2} r={r} fill={on ? copper : "var(--color-background)"} fillOpacity={on ? 1 : 0.88} />
                <text transform={`translate(${c.x + c.w / 2} ${c.y + c.h / 2 - r * 0.36}) scale(1 -1)`} textAnchor="middle" fontSize={r * 1.05} fontWeight={500} fill={on ? "#fff" : ink}>{letter(i)}</text>
              </g>
            );
          })}
          {bars.map((b, i) => {
            const v = b.dir === "v", wide = Math.max(0.055, a.bar / 1000), size = v ? q.clear.w : q.clear.h, len = v ? q.clear.h : q.clear.w;
            const pos = (b.at / UNIT) * size, from = (b.from / UNIT) * len, to = (b.to / UNIT) * len, mid = (from + to) / 2, on = !!held && same(held.bar, b, held.next);
            return (
              <g key={i} role="slider" tabIndex={0} aria-orientation={v ? "horizontal" : "vertical"} aria-valuemin={0} aria-valuemax={Math.round(size * 1000)} aria-valuenow={Math.round(pos * 1000)}
                aria-label={v ? "Staande roede verschuiven" : "Liggende roede verschuiven"}
                className={cn("touch-none outline-none [&:focus-visible>rect:last-child]:fill-copper", v ? "cursor-ew-resize" : "cursor-ns-resize")}
                onKeyDown={(e) => keys(e, b)}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setHeld({ bar: b, list, grip: at(e, b.dir) - b.at, next: null }); }}
                onPointerMove={(e) => {
                  if (!held) return;
                  const next = slide(held.list, held.bar, at(e, b.dir) - held.grip);
                  setHeld({ ...held, next });
                  onMove(next);
                }}
                onPointerUp={() => { onDrop(held?.next ?? null); setHeld(null); }} onPointerCancel={() => { onDrop(null); setHeld(null); }}>
                <rect x={v ? pos - wide / 2 : from} y={v ? from : pos - wide / 2} width={v ? wide : to - from} height={v ? to - from : wide} fill={on ? copper : "transparent"} fillOpacity={0.25} />
                <rect x={v ? pos - 0.005 : mid - 0.035} y={v ? mid - 0.035 : pos - 0.005} width={v ? 0.01 : 0.07} height={v ? 0.07 : 0.01} rx={0.005} fill={on ? copper : "var(--color-background)"} stroke={ink} strokeOpacity={0.35} strokeWidth={0.002} />
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

const tool = "flex min-h-11 items-center gap-2.5 rounded-sm border bg-card px-3 text-left text-[0.8125rem] leading-tight transition-colors hover:border-foreground/45 disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

function Title({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return <h3 className="mb-2.5 flex justify-between gap-3 font-sans text-sm font-semibold tracking-normal">{children}{aside && <span className="font-normal text-muted-foreground">{aside}</span>}</h3>;
}

function Stepper({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-[0.8125rem] text-muted-foreground">{label}</p>
      <div className="flex w-max items-center rounded-sm border bg-card">
        <button type="button" className="grid size-11 place-items-center disabled:opacity-35" disabled={value <= 1} aria-label={`${label}: één minder`} onClick={() => onChange(value - 1)}><Minus className="size-4" strokeWidth={1.25} /></button>
        <output className="min-w-7 text-center tabular-nums">{value}</output>
        <button type="button" className="grid size-11 place-items-center disabled:opacity-35" disabled={value >= max} aria-label={`${label}: één meer`} onClick={() => onChange(value + 1)}><Plus className="size-4" strokeWidth={1.25} /></button>
      </div>
    </div>
  );
}

/** The selected panes; also set by a tap on the 3D view. */
export type PaneSelection = { part: PartId; panes: number[] };

export function PaneEditor({ s, set, selection, onSelect }: {
  s: ConfigState; set: (p: Partial<ConfigState>) => void; selection: PaneSelection; onSelect: (v: PaneSelection) => void;
}) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const [draft, setDraft] = useState<Atelier | null>(null);
  const [past, setPast] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const [many, setMany] = useState(false);
  const [grid, setGrid] = useState<[number, number]>([2, 4]);
  const a = draft ?? parseAtelier(s.panes);
  const parts = (["deur", "zij", "boven"] as PartId[]).filter((p) => partSize(s, p));
  const part = parts.includes(selection.part) ? selection.part : "deur", list = a[part], q = partSize(s, part)!;
  const sel = (part === selection.part ? selection.panes : []).filter((i) => i < list.length);
  const max = ATELIER_RULES.maxPanes[part];

  const select = (panes: number[], p = part) => onSelect({ part: p, panes });
  const save = (next: Atelier) => {
    const code = encodeAtelier(next);
    setDraft(null);
    if (code === s.panes) return;
    setPast((h) => [...h.slice(-49), s.panes]);
    setFuture([]);
    set({ panes: code });
  };
  const change = (panes: typeof list, picked: number[]) => { save({ ...a, [part]: panes }); select(picked); };
  const step = (from: string[], to: string[], setFrom: typeof setPast, setTo: typeof setPast) => {
    const code = from.at(-1);
    if (code === undefined) return;
    setFrom(from.slice(0, -1));
    setTo([...to, s.panes]);
    set({ panes: code });
    select([]);
  };
  const tap = (i: number, more: boolean) => select(many || more ? (sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i]) : sel.length === 1 && sel[0] === i ? [] : [i]);
  const split = (dir: GrainId) => {
    const next = splitPanes(list, sel, dir, q.clear, a.bar), first = list[Math.min(...sel)];
    // Keep hold of the first new pane, so dividing on goes quickly.
    change(next, sel.length === 1 ? [next.findIndex((p) => p.l === first.l && p.t === first.t)] : next.flatMap((p, i) => (sel.some((x) => list[x].l <= p.l && list[x].r >= p.r && list[x].b <= p.b && list[x].t >= p.t) ? [i] : [])));
  };
  const merged = mergePanes(list, sel);
  const paint = (p: Partial<{ fill: FillId; dir: GrainId }>) => change(list.map((x, i) => (sel.includes(i) ? { ...x, ...p } : x)), sel);
  const picked = sel.map((i) => list[i]), fill = picked.length && picked.every((p) => p.fill === picked[0].fill) ? picked[0].fill : null;
  const dir = picked.length && picked.every((p) => p.dir === picked[0].dir) ? picked[0].dir : null;
  const size = sel.length === 1 ? clearRect(list[sel[0]], q.clear, a.bar) : null, narrow = list.flatMap((p, i) => (tooSmall(p, q.clear, a.bar) ? [letter(i)] : []));

  const swatch = (f: FillId, name: string, sub?: string) => (
    <button key={f} type="button" aria-pressed={fill === f} disabled={!sel.length} onClick={() => paint({ fill: f })}
      className={cn("overflow-hidden rounded-sm border bg-card text-left transition-[border-color,box-shadow] duration-300 ease-door hover:border-foreground/45 disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        fill === f && "border-foreground shadow-[inset_0_0_0_1px_var(--color-foreground)]")}>
      <Sample id={id} fill={f} dir={fill === f && dir ? dir : "v"} T={isDeep(f) ? ATELIER_T.diep : ATELIER_T.vlak} />
      <span className="flex flex-col border-t px-2.5 py-2">
        <b className="text-[0.8125rem] font-medium leading-tight">{name}</b>
        {sub && <small className="mt-0.5 text-xs leading-snug text-muted-foreground">{sub}</small>}
      </span>
    </button>
  );

  return (
    <>
      <Patterns id={id} s={s} />
      <div className="mb-5">
        <Title aside="Daarna pas je alles aan">Begin met</Title>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto p-1">
          {PRESETS.map((x) => {
            const p = x.make(), thick = hasDepth(p) ? ATELIER_T.diep : ATELIER_T.vlak, d = partSize(s, "deur")!;
            return (
              <button key={x.id} type="button" onClick={() => { save(p); onSelect({ part: "deur", panes: [] }); }}
                className="min-w-[4.25rem] flex-1 shrink-0 rounded-sm border bg-card p-2 text-center text-xs transition-colors hover:border-foreground/45 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                <svg viewBox={`0 0 ${d.w} ${d.h}`} className="mx-auto mb-1.5 h-14 w-full" aria-hidden>
                  <g transform={`translate(0 ${d.h}) scale(1 -1)`}>
                    <rect width={d.w} height={d.h} fill={`url(#${id}wood0)`} />
                    <Art id={id} T={thick} regions={atelierRegions(p.deur, d.x, d.y, d.clear, p.bar, thick)} />
                  </g>
                </svg>
                {x.name}
              </button>
            );
          })}
        </div>
      </div>

      {parts.length > 1 && (
        <div className="mb-3 flex gap-1.5" role="group" aria-label="Welk deel deel je in?">
          {parts.map((p) => (
            <button key={p} type="button" aria-pressed={p === part} onClick={() => select([], p)}
              className={cn("h-10 rounded-sm border px-3.5 text-[0.8125rem]", p === part ? "border-foreground bg-foreground text-background" : "bg-card hover:border-foreground/45")}>
              {PART_NAMES[p]}
            </button>
          ))}
        </div>
      )}

      <div className="mb-7 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 min-[421px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] sm:gap-4">
        <div className="h-[25rem] rounded-sm border bg-card p-2 sm:h-[29rem] lg:h-[clamp(23.5rem,calc(100svh-33.5rem),36rem)]">
          <Board key={part} id={id} s={s} part={part} a={a} sel={sel} onTap={tap}
            onMove={(next) => setDraft({ ...a, [part]: next })} onDrop={(next) => {
              setDraft(null);
              if (!next) return;
              // Sliding can change the order of the letters: keep the same panes selected.
              const kept = sel.map((i) => next[i]), order = sorted(next);
              change(order, kept.map((p) => order.indexOf(p)));
            }} />
        </div>
        <div className="flex flex-col gap-2">
          <div className="mb-1 min-h-[4.25rem]" aria-live="polite">
            <p className="font-display text-2xl font-light leading-tight">
              {!sel.length ? "Tik een vak aan" : sel.length === 1 ? `Vak ${letter(sel[0])}` : `${sel.length} vakken`}
            </p>
            <p className="mt-1 text-[0.8125rem] leading-snug text-muted-foreground">
              {size ? <>{fillName(list[sel[0]])}<br />{Math.round(size.w * 1000)} × {Math.round(size.h * 1000)} mm</> : sel.length ? `Vak ${[...sel].sort((x, y) => x - y).map(letter).join(", ")}` : "Hier of in het beeld van je deur. Of schuif een roede."}
            </p>
          </div>
          <button type="button" className={tool} disabled={!canSplit(list, sel, "v", q.clear, a.bar, max)} onClick={() => split("v")}><Columns2 className="size-5 shrink-0" strokeWidth={1.25} />Staande roede erin</button>
          <button type="button" className={tool} disabled={!canSplit(list, sel, "h", q.clear, a.bar, max)} onClick={() => split("h")}><Rows2 className="size-5 shrink-0" strokeWidth={1.25} />Liggende roede erin</button>
          <label className={cn(tool, "cursor-pointer", many && "border-foreground")}>
            <input type="checkbox" checked={many} onChange={(e) => { setMany(e.target.checked); if (!e.target.checked) select(sel.slice(0, 1)); }} className="size-[18px] shrink-0 accent-[var(--color-primary)]" />
            Meer vakken aanvinken
          </label>
          <button type="button" className={tool} disabled={!merged} onClick={() => { if (merged) change(merged, [merged.findIndex((p) => !list.some((x) => x.l === p.l && x.r === p.r && x.b === p.b && x.t === p.t))]); }}><Merge className="size-5 shrink-0" strokeWidth={1.25} />Voeg samen tot één vak</button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={cn(tool, "justify-center")} disabled={!past.length} aria-label="Ongedaan maken" title="Ongedaan maken" onClick={() => step(past, future, setPast, setFuture)}><Undo2 className="size-5" strokeWidth={1.25} /></button>
            <button type="button" className={cn(tool, "justify-center")} disabled={!future.length} aria-label="Opnieuw" title="Opnieuw" onClick={() => step(future, past, setFuture, setPast)}><Redo2 className="size-5" strokeWidth={1.25} /></button>
          </div>
          <p className="text-xs leading-snug text-muted-foreground">
            {sel.length > 1 && !merged ? "Samenvoegen kan als de vakken samen een rechthoek vormen." : list.length >= max ? `Meer dan ${max} vakken kan hier niet.` : `${list.length} ${list.length === 1 ? "vak" : "vakken"}`}
          </p>
        </div>
      </div>
      {narrow.length > 0 && <p className="-mt-3 mb-7 text-sm text-destructive" role="alert">Vak {narrow.join(", ")} is smaller dan {ATELIER_RULES.minPane} mm. Schuif een roede op of voeg vakken samen.</p>}

      <div className="mb-7">
        <Title aside={sel.length ? `Voor vak ${[...sel].sort((x, y) => x - y).map(letter).join(", ")}` : "Tik eerst een vak aan"}>Glas</Title>
        <div className="grid grid-cols-3 gap-2 min-[421px]:grid-cols-4">{GLASS.filter((g) => g.id !== "mix").map((g) => swatch(g.id as FillId, g.name))}</div>
      </div>
      <div className="mb-7">
        <Title aside={woodName(s)}>Hout</Title>
        <div className="grid grid-cols-2 gap-2 min-[421px]:grid-cols-3">{WOOD_FILLS.filter((f) => !f.deep).map((f) => swatch(f.id, f.name, f.sub))}</div>
      </div>
      <div className="mb-7">
        <Title aside={`Deur wordt ${ATELIER_T.diep * 1000} mm dik`}>3D-structuur</Title>
        <div className="grid grid-cols-2 gap-2 min-[421px]:grid-cols-3">{WOOD_FILLS.filter((f) => f.deep).map((f) => swatch(f.id, f.name, f.sub))}</div>
        <p className="mt-2 text-[0.8125rem] text-muted-foreground">{hasDepth(a) ? `Je deur is nu ${ATELIER_T.diep * 1000} mm dik, omdat er een 3D-structuur in zit.` : `Je deur is nu ${ATELIER_T.vlak * 1000} mm dik.`}</p>
      </div>
      {picked.some((p) => hasDirection(p.fill)) && (
        <div className="mb-7">
          <Title>Richting</Title>
          <div className="grid grid-cols-2 gap-2">
            {([["v", "Staand"], ["h", "Liggend"]] as const).map(([k, name]) => (
              <button key={k} type="button" aria-pressed={dir === k} onClick={() => paint({ dir: k })} className={cn(tool, dir === k && "border-foreground shadow-[inset_0_0_0_1px_var(--color-foreground)]")}>
                {k === "v" ? <Columns2 className="size-5" strokeWidth={1.25} /> : <Rows2 className="size-5" strokeWidth={1.25} />}{name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mb-7">
        <Title>Breedte van de roeden</Title>
        <div className="grid grid-cols-3 gap-2">
          {BAR_WIDTHS.map((b) => (
            <button key={b.id} type="button" aria-pressed={a.bar === Number(b.id)} onClick={() => save({ ...a, bar: Number(b.id) })} className={cn(tool, "flex-col items-start gap-0 py-2", a.bar === Number(b.id) && "border-foreground shadow-[inset_0_0_0_1px_var(--color-foreground)]")}>
              <b className="font-medium">{b.name}</b><small className="text-xs text-muted-foreground">{b.sub}</small>
            </button>
          ))}
        </div>
      </div>
      <div>
        <Title>Liever vanuit een raster?</Title>
        <p className="mb-3 text-[0.8125rem] text-muted-foreground">Maak gelijke vakken, vink aan wat bij elkaar hoort en voeg dat samen. Een raster vervangt de huidige indeling van {part === "deur" ? "de deur" : `het ${PART_NAMES[part].toLowerCase()}`}.</p>
        <div className="flex flex-wrap items-end gap-3">
          <Stepper label="Kolommen" value={grid[0]} max={Math.min(5, Math.floor(max / grid[1]))} onChange={(v) => setGrid([v, grid[1]])} />
          <Stepper label="Rijen" value={grid[1]} max={Math.min(8, Math.floor(max / grid[0]))} onChange={(v) => setGrid([grid[0], v])} />
          <button type="button" className={cn(tool, "px-4")} onClick={() => { const next = gridPanes(grid[0], grid[1], picked[0]?.fill ?? list[0].fill, picked[0]?.dir ?? list[0].dir); setMany(true); change(next, []); }}>Maak raster</button>
        </div>
      </div>
    </>
  );
}

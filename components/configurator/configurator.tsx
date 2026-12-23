"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { submitAanvraag } from "@/app/contact/actions";
import { InfoPanel } from "@/components/configurator/info-panel";
import { Arrow } from "@/components/ui/arrow";
import { button } from "@/components/ui/button";
import {
  configCode, defaultSize, designDefaults, DESIGNS, drawnLight, EXECS, execsFor, encodeState, fitPhoto, fitPlates, framesFor, freeSide, getDesign, getPhotoRoom, GLASS,
  glassFor, GRAINS, handlesFor, layout, lightRegions, limits, materialOf, panelRange, METALS, nameOf,
  isArched, normalize, OPEN_QUESTIONS, PATTERNS, photoRoomsFor, RELIEFS, ROOMS, RULES, SHEENS, showsMetal, speciesFor, summaryRows, visibleSteps, woodName,
  type ConfigState, type Design, type Option, type PhotoRoom, type Region,
} from "@/data/configurator";
import { FINISH_CATEGORIES, finishesFor, finishOn, finishRecord, getFinish } from "@/data/finishes";
import { FinishPicker, FinishSwatch } from "@/components/configurator/finish-picker";
import { finishFlat } from "@/components/configurator/finish-textures";
import { woodBase, woodCanvas, type WoodOpts } from "@/components/configurator/textures";
import type { ConfiguratorScene } from "@/components/configurator/scene";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";

/**
 * The door configurator: 3D view (left / top on mobile) and a step-by-step
 * panel, together exactly one screen: only the choices in the panel scroll, the
 * page has no footer (components/footer-gate.tsx) and the explanation is in
 * info-panel.tsx. All choices and rules live in data/configurator.ts; the 3D view in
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
    "relative flex min-h-12 flex-col items-start gap-0.5 rounded-sm border bg-card p-3.5 text-left transition-[border-color,box-shadow] duration-300 ease-door hover:border-foreground/45 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-2",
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
}: { k: K; list: Array<Option & { off?: boolean }>; s: ConfigState; set: (p: Partial<ConfigState>) => void; cols?: 1 | 2 | 3 }) {
  return (
    <div className={cn("grid gap-2", cols === 1 ? "grid-cols-1" : cols === 3 ? "grid-cols-2 min-[421px]:grid-cols-3" : "grid-cols-2")}>
      {list.map((o) => (
        <button key={o.id} type="button" aria-pressed={String(s[k]) === o.id} disabled={o.off} onClick={() => set({ [k]: (typeof s[k] === "number" ? Number(o.id) : o.id) } as Partial<ConfigState>)} className={optCls(String(s[k]) === o.id)}>
          <b className="pr-4 text-[0.9375rem] font-medium">{o.name}</b>
          {o.sub && <small className="text-[0.8125rem] leading-snug text-muted-foreground">{o.sub}</small>}
        </button>
      ))}
    </div>
  );
}

const partFill = (d: Design, s: ConfigState) => {
  const species = d.slim && !d.slim.species.includes(s.species) ? d.slim.species[0] : s.species;
  const c = `rgb(${woodBase(species, finishOn(species, s.finish)).join(",")})`, coat = getFinish(s.finish);
  return (r: Region) => ({ fill: r.k === "wood" || r.k === "rod" ? c : r.k === "glass" ? "#cfdcd8" : r.k === "metal" && coat.kind === "steel" ? finishFlat(coat) : "var(--color-foreground)", fillOpacity: r.k === "glass" ? 0.75 : 1 });
};

const outline = (p: Array<[number, number]>) => `M${p.map((q) => q.join(" ")).join("L")}Z`;
/** Outline of a leaf with a round top, y upwards. */
const archPath = (w: number, h: number) => `M0 0H${w}V${h - w / 2}A${w / 2} ${w / 2} 0 0 1 0 ${h - w / 2}Z`;
/** The parts of a leaf, y upwards. */
const drawParts = (regions: Region[], fill: ReturnType<typeof partFill>) =>
  regions.map((p, i) => (p.path ? <path key={i} d={outline(p.path)} {...fill(p)} /> : <rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} {...fill(p)} />));

function DesignDrawing({ d, s }: { d: Design; s: ConfigState }) {
  const w = 0.9, h = 2.3, fill = partFill(d, s);
  return (
    <svg viewBox={`-0.05 -0.05 ${w + 0.1} ${h + 0.1}`} className="h-[150px] w-[76px]" aria-hidden>
      <g transform={`translate(0 ${h}) scale(1 -1)`}>
        {drawParts(d.regions(w, h, undefined, d.arched), fill)}
        <path d={d.arched ? archPath(w, h) : `M0 0H${w}V${h}H0Z`} fill="none" stroke="var(--color-foreground)" strokeWidth={0.008} />
      </g>
    </svg>
  );
}

/** Front view of the opening with its sizes: which part is the door, which part is side light or top light. */
function OpeningDrawing({ s }: { s: ConfigState }) {
  const d = getDesign(s.design), q = layout(s), fill = partFill(d, s), W = s.width / 1000, H = s.height / 1000;
  const lw = q.leafW / 1000, lh = q.leafH / 1000, l = q.left / 1000, r = q.right / 1000, up = q.top / 1000;
  const arched = isArched(s), x0 = (W - lw - l - r) / 2, f = Math.max(W, H) * 0.045, y1 = H + f * 1.5, ink = "var(--color-foreground)";
  const part = (key: string, x: number, y: number, w: number, h: number, regions: Region[], flip = false, arched = false) => (
    <g key={key} transform={`translate(${flip ? x + w : x} ${H - y}) scale(${flip ? -1 : 1} -1)`}>
      {drawParts(regions, fill)}
      <path d={arched ? archPath(w, h) : `M0 0H${w}V${h}H0Z`} fill="none" stroke={ink} strokeWidth={f * 0.1} />
    </g>
  );
  const moves = s.exec === "draaideur" ? s.hinge : s.exec === "taatsdeur" ? s.pivot : s.slide;
  const line = (x1: number, ya: number, x2: number, yb: number) => <line x1={x1} y1={ya} x2={x2} y2={yb} stroke={ink} strokeWidth={f * 0.08} />;
  const size = (a: number, b: number, y: number, v: number) => (
    <g key={`${a}-${y}`}>
      {line(a, y, b, y)}{line(a, y - f * 0.4, a, y + f * 0.4)}{line(b, y - f * 0.4, b, y + f * 0.4)}
      <text x={(a + b) / 2} y={y + f * 1.35} textAnchor="middle" fontSize={f} fill={ink}>{Math.round(v)}</text>
    </g>
  );
  const upright = (a: number, b: number, x: number, v: number) => (
    <g key={`v${a}-${x}`}>
      {line(x, H - a, x, H - b)}{line(x - f * 0.4, H - a, x + f * 0.4, H - a)}{line(x - f * 0.4, H - b, x + f * 0.4, H - b)}
      <text transform={`translate(${x - f * 0.5} ${H - (a + b) / 2}) rotate(-90)`} textAnchor="middle" fontSize={f} fill={ink}>{Math.round(v)}</text>
    </g>
  );
  const extra = [q.left && "links een zijlicht", q.right && "rechts een zijlicht", q.top && "boven een bovenlicht"].filter(Boolean).join(", ");
  return (
    <svg viewBox={`${-f * 4.6} ${-f} ${W + f * 5.6} ${H + f * 7.4}`} className="mb-7 h-[270px] w-full rounded-sm border bg-card p-3" role="img"
      aria-label={`Opening van ${s.width} bij ${s.height} mm, deurblad ${Math.round(q.leafW)} bij ${Math.round(q.leafH)} mm${extra ? `, ${extra}` : ""}.`}>
      {arched ? <path d={archPath(W, H)} transform={`translate(0 ${H}) scale(1 -1)`} fill="var(--color-sand)" /> : <rect x={0} y={0} width={W} height={H} fill="var(--color-sand)" />}
      {l > 0 && part("l", x0, 0, l, lh, lightRegions(d, "zij", l, lh, s.exec), true)}
      {r > 0 && part("r", x0 + l + lw, 0, r, lh, lightRegions(d, "zij", r, lh, s.exec))}
      {up > 0 && part("t", x0, lh, l + lw + r, up, lightRegions(d, "boven", l + lw + r, up, s.exec))}
      {part("d", x0 + l, 0, lw, lh, d.regions(lw, lh, s.exec, arched), moves === "rechts", arched)}
      <path d={arched ? `M0 ${H}V${W / 2}A${W / 2} ${W / 2} 0 0 1 ${W} ${W / 2}V${H}` : `M0 ${H}V0H${W}V${H}`} fill="none" stroke={ink} strokeWidth={f * 0.22} />
      {(l > 0 || r > 0) && (
        <>
          {l > 0 && size(x0, x0 + l, y1, q.left)}
          {size(x0 + l, x0 + l + lw, y1, q.leafW)}
          {r > 0 && size(x0 + l + lw, x0 + l + lw + r, y1, q.right)}
        </>
      )}
      {size(0, W, y1 + f * 2.3, s.width)}
      {up > 0 && upright(0, lh, -f * 1.2, q.leafH)}
      {up > 0 && upright(lh, lh + up, -f * 1.2, q.top)}
      {upright(0, H, up > 0 ? -f * 3 : -f * 1.2, s.height)}
    </svg>
  );
}

function Range({ k, label, lim: exact, s, set, value }: {
  k: "width" | "height" | "leafW" | "leafH"; label: string; lim: [number, number]; s: ConfigState; set: (p: Partial<ConfigState>) => void; value?: number;
}) {
  const lim = exact.map(Math.round), now = Math.round(value ?? s[k]);
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Group title={label} aside={`${lim[0]}–${lim[1]} mm`}>
      <div className="grid grid-cols-[minmax(0,1fr)_124px] items-center gap-3.5">
        <input type="range" min={lim[0]} max={lim[1]} step={value === undefined ? 10 : 1} value={now} aria-label={label}
          onChange={(e) => set({ [k]: Number(e.target.value) })} className="cfg-range" />
        <label className="flex h-12 items-center rounded-sm border bg-card px-3">
          <input type="number" inputMode="numeric" min={lim[0]} max={lim[1]} value={draft ?? now} aria-label={`${label} in millimeters`}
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

/**
 * A round opening in the photo: fill the two corners next to the arch with the
 * colour of the wall beside and above them, so no edge of the old opening shows.
 */
function fillCorners(ctx: CanvasRenderingContext2D, fit: PhotoRoom) {
  const edge = 6, n = 5, x0 = Math.round(fit.x0) - edge, y0 = Math.round(fit.y0) - edge, w = Math.round(fit.x1) + edge - x0, half = (fit.x1 - fit.x0) / 2, h = Math.ceil(half) + edge;
  const r = half - (0.01 * (fit.y1 - fit.y0)) / fit.openH, cx = (fit.x0 + fit.x1) / 2, cy = fit.y0 + half;
  const area = ctx.getImageData(x0 - n, y0 - n, w + 2 * n, h + n), px = area.data, W = area.width;
  /** Mean colour of a small block of wall; read before anything is filled in. */
  const mean = (x: number, y: number, bw: number, bh: number) => {
    const c = [0, 0, 0];
    let t = 0;
    for (let v = Math.max(0, y); v < Math.min(area.height, y + bh); v++)
      for (let u = Math.max(0, x); u < Math.min(W, x + bw); u++, t++) for (let q = 0; q < 3; q++) c[q] += px[(v * W + u) * 4 + q];
    return c.map((q) => q / t);
  };
  const left = Array.from({ length: h }, (_, y) => mean(0, y + n - 6, n, 13)), right = Array.from({ length: h }, (_, y) => mean(W - n, y + n - 6, n, 13));
  const above = Array.from({ length: w }, (_, x) => mean(x + n - 6, 0, 13, n));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const out = Math.hypot(x0 + x + 0.5 - cx, y0 + y + 0.5 - cy) - r;
      if (out <= 0 || y0 + y > cy) continue;
      const near = Math.min(x, w - 1 - x) + 1, side = (y + 1) / (near + y + 1), beside = x < w / 2 ? left[y] : right[y], at = ((y + n) * W + x + n) * 4;
      // A little grain, like the plaster around it.
      const grain = (((x * 7919 + y * 104729) % 97) / 97 - 0.5) * 3;
      for (let q = 0; q < 3; q++) px[at + q] = beside[q] * side + above[x][q] * (1 - side) + grain;
    }
  ctx.putImageData(area, x0 - n, y0 - n);
}

/** The photo with its opening at the visitor's width (see fitPhoto): walls keep their size, the view through the opening scales. */
function PhotoBackdrop({ base, fit, arched }: { base: PhotoRoom; fit: PhotoRoom; arched: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.onload = () => {
      const c = ref.current, ctx = c?.getContext("2d");
      if (!alive || !c || !ctx) return;
      c.width = fit.w;
      c.height = fit.h;
      const { x0, x1, w, h } = base;
      ctx.drawImage(img, 0, 0, x0, h, 0, 0, x0, h);
      ctx.drawImage(img, x0, 0, x1 - x0, h, x0, 0, fit.x1 - x0, h);
      ctx.drawImage(img, x1, 0, w - x1, h, fit.x1, 0, w - x1, h);
      if (arched) fillCorners(ctx, fit);
    };
    img.src = base.src;
    return () => {
      alive = false;
    };
  }, [base, fit, arched]);
  return <canvas ref={ref} role="img" aria-label={`Ruimte: ${base.sub.toLowerCase()}`} className="absolute inset-0 size-full select-none" />;
}

/** Pixels of the backdrop per pixel of the layers, for sharp screens. */
const PLATE_RES = 1.4;

/** A room in layers (see fitPlates): the room behind, the sides of the opening, and in front the wall with the opening cut out. */
function drawPlates(ctx: CanvasRenderingContext2D, wall: HTMLImageElement, back: HTMLImageElement, fit: PhotoRoom, arched: boolean) {
  const p = fit.plates!, play = fit.play ?? 0, x0 = fit.x0 + play, x1 = fit.x1 - play, y0 = fit.y0 + play, y1 = fit.y1, r = (x1 - x0) / 2;
  const k = fit.openH / (fit.y1 - fit.y0), dist = (fit.h / 2 / Math.tan((fit.fov * Math.PI) / 360)) * k;
  /** From the front of the wall to its back, seen in perspective. */
  const deep = dist / (dist + p.thick), at = (x: number, y: number): [number, number] => [fit.vx + (x - fit.vx) * deep, fit.vy + (y - fit.vy) * deep];
  const poly = (c: CanvasRenderingContext2D, pts: Array<[number, number]>) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  };
  ctx.setTransform(PLATE_RES, 0, 0, PLATE_RES, 0, 0);
  const b = fit.backScale ?? 1;
  const top = fit.vy - p.backVy * b;
  if (top > 0) {
    // Above the picture of the room (a very high opening) its ceiling runs on, mirrored so it joins without a seam.
    ctx.save();
    ctx.translate(0, top + 1);
    ctx.scale(1, -1);
    ctx.drawImage(back, 0, 0, p.backW, p.backCeiling, fit.vx - p.backVx * b, 0, p.backW * b, Math.max(top, p.backCeiling * b));
    ctx.restore();
  }
  ctx.drawImage(back, fit.vx - p.backVx * b, top, p.backW * b, p.backH * b);

  // The wall on its own canvas, so the opening can be cut out of it.
  const layer = document.createElement("canvas");
  layer.width = ctx.canvas.width;
  layer.height = ctx.canvas.height;
  const w = layer.getContext("2d", { willReadFrequently: true })!;
  w.scale(PLATE_RES, PLATE_RES);
  w.drawImage(wall, 0, 0, fit.w, fit.h);
  /** Colour of the wall beside a point, a bit lighter or darker. */
  const tone = (x: number, y: number, f: number) => {
    const d = w.getImageData(Math.round(x * PLATE_RES), Math.round(y * PLATE_RES), 12, 12).data, c = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let q = 0; q < 3; q++) c[q] += d[i + q] / (d.length / 4);
    return `rgb(${c.map((v) => Math.min(255, Math.round(v * f))).join(",")})`;
  };
  const side = (x: number, from: number, to: number) => {
    const g = ctx.createLinearGradient(x, 0, at(x, 0)[0], 0);
    g.addColorStop(0, tone(x < fit.vx ? x - 24 : x + 12, (y0 + y1) / 2, from));
    g.addColorStop(1, tone(x < fit.vx ? x - 24 : x + 12, (y0 + y1) / 2, to));
    return g;
  };
  if (arched) {
    const ring = (f: number) => {
      const [cx, cy] = [fit.vx + ((x0 + x1) / 2 - fit.vx) * f, fit.vy + (y0 + r - fit.vy) * f], base = fit.vy + (y1 - fit.vy) * f;
      ctx.moveTo(cx - r * f, base);
      ctx.lineTo(cx - r * f, cy);
      ctx.arc(cx, cy, r * f, Math.PI, 0);
      ctx.lineTo(cx + r * f, base);
      ctx.closePath();
    };
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    [[0, 1.05], [0.3, 0.9], [0.7, 0.86], [1, 0.95]].forEach(([o, f]) => g.addColorStop(o, tone(o < 0.5 ? x0 - 24 : x1 + 12, (y0 + y1) / 2, f)));
    ctx.beginPath();
    ring(1);
    ring(deep);
    ctx.fillStyle = g;
    ctx.fill("evenodd");
  } else {
    const quads: Array<[Array<[number, number]>, string | CanvasGradient]> = [
      [[[x0, y0], [x1, y0], at(x1, y0), at(x0, y0)], tone((x0 + x1) / 2, y0 - 20, 0.87)],
      [[[x0, y0], at(x0, y0), at(x0, y1), [x0, y1]], side(x0, 1.04, 1.1)],
      [[[x1, y0], at(x1, y0), at(x1, y1), [x1, y1]], side(x1, 0.93, 1)],
    ];
    for (const [pts, fill] of quads) {
      poly(ctx, pts);
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }

  // Cut the opening, and let the floor behind run on into the floor in front.
  w.globalCompositeOperation = "destination-out";
  w.beginPath();
  w.moveTo(x0, y1);
  if (arched) w.arc((x0 + x1) / 2, y0 + r, r, Math.PI, 0);
  else {
    w.lineTo(x0, y0);
    w.lineTo(x1, y0);
  }
  w.lineTo(x1, y1);
  w.closePath();
  w.fill();
  const run = Math.min(100, fit.vy + (p.backH - p.backVy) * b - y1);
  for (let y = 0; y < run; y += 1 / PLATE_RES) {
    const spread = 1 + (y + 1) / (y1 - fit.vy), l = fit.vx + (x0 - fit.vx) * spread, e = fit.vx + (x1 - fit.vx) * spread, soft = Math.min((e - l) / 2, 2 + y * 0.9);
    const a = (0.5 + 0.5 * Math.cos((Math.PI * y) / run)).toFixed(3), g = w.createLinearGradient(l, 0, e, 0), s = soft / (e - l);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(s, `rgba(0,0,0,${a})`);
    g.addColorStop(1 - s, `rgba(0,0,0,${a})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    w.fillStyle = g;
    w.fillRect(l, y1 + y, e - l, 1 / PLATE_RES);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = src;
  });

function PlatesBackdrop({ fit, arched }: { fit: PhotoRoom; arched: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), [img, setImg] = useState<HTMLImageElement[] | null>(null);
  const wall = fit.src, back = fit.plates!.back;
  useEffect(() => {
    let alive = true;
    Promise.all([loadImage(wall), loadImage(back)]).then((i) => alive && setImg(i)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [wall, back]);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx && img) drawPlates(ctx, img[0], img[1], fit, arched);
  }, [img, fit, arched]);
  return <canvas ref={ref} width={Math.round(fit.w * PLATE_RES)} height={Math.round(fit.h * PLATE_RES)} role="img" aria-label={`Ruimte: ${fit.sub.toLowerCase()}`} className="absolute inset-0 size-full select-none" />;
}

export function Configurator({ initial }: { initial: Partial<ConfigState> | null }) {
  const router = useRouter();
  const [s, setS] = useState<ConfigState>(() => normalize(initial ?? {}));
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState(false);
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
        // Coming from a design with only one uitvoering: back to the pivot door every design starts with.
        if ((getDesign(prev.design).execs || getDesign(prev.design).start) && !p.exec) next.exec = "taatsdeur";
        // Merle is drawn as a hinged door with a round top.
        if (getDesign(p.design).start && !p.exec) next.exec = getDesign(p.design).start!;
      }
      // Next to the current rules, e.g. a design that only exists as a room divider.
      const exec = normalize(next).exec, was = prev.exec === "roomdivider", is = exec === "roomdivider";
      if (next.design !== prev.design || exec !== prev.exec) {
        // The opening in the wall stays the visitor's own; an untouched size follows the drawn one.
        const [w, h] = defaultSize(prev.design, prev.exec), [nw, nh] = defaultSize(next.design, exec);
        if (was !== is || (prev.width === w && prev.height === h)) Object.assign(next, { width: nw, height: nh }, drawnLight({ ...next, exec }));
      }
      // Another opening: let layout() choose the leaf again.
      if (p.width && p.width !== prev.width) next.leafW = 0;
      // A side light or top light that was only there because the opening needed it goes again when it no longer does.
      if ((p.width || p.height) && !is) {
        const before = layout(prev), after = layout(normalize({ ...next, side: "geen", top: "geen" }));
        if (p.width && before.needSide && !after.needSide) next.side = "geen";
        else if (p.width && before.needBoth && !after.needBoth) next.side = freeSide(next);
        if (p.height && before.needTop && !after.needTop) next.top = "geen";
      }
      return normalize(next);
    });
  };

  const go = (id: ConfigState["step"]) => {
    setS((prev) => ({ ...prev, step: id }));
    bodyRef.current?.scrollTo({ top: 0 });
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

  const room = getPhotoRoom(s.room);
  const photo = useMemo(() => (!room || room.cam ? room : room.plates ? fitPlates(room, { exec: s.exec, frame: s.frame, width: s.width, height: s.height }) : fitPhoto(room, s.width, s.height)), [room, s.exec, s.frame, s.width, s.height]);
  const frameStyle = useMemo(() => {
    if (!photo || !stage.w) return undefined;
    // Cover the stage where possible, but never crop the opening (with room for a sliding door's run).
    const runW = (photo.x1 - photo.x0) * (s.exec === "schuifdeur" ? 2.6 : photo.cam ? 1 : 1.2);
    // Keep the opening between the room buttons (top) and the summary (bottom).
    const padTop = 56, padBottom = 70, band = Math.max(120, stage.h - padTop - padBottom);
    const cover = Math.max(stage.w / photo.w, stage.h / photo.h), openH = photo.y1 - photo.y0;
    // A room in layers has wall to spare: come closer until the opening fills the view, but never show the edge of the picture.
    const scale = photo.plates ? Math.max(cover, Math.min((band * 0.68) / openH, stage.w / runW)) : Math.min(cover, band / openH, stage.w / runW);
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

  const rows = summaryRows(s), finish = getFinish(s.finish);
  const sumParts = [
    nameOf(EXECS, s.exec) + (s.exec === "roomdivider" ? (d.slim?.screen ? "" : `, ${s.panels} panelen`) : ""),
    `${s.exec === "roomdivider" ? "" : "opening "}${s.width} × ${s.height} mm`,
    ...(s.side !== "geen" ? [s.side === "beide" ? "twee zijlichten" : "zijlicht"] : []),
    ...(s.top !== "geen" ? ["bovenlicht"] : []),
    ...(d.hasWood ? [`${woodName(s)}, ${finish.kind === "tint" ? finish.name.toLowerCase() : finish.onRequest ? "afwerking op aanvraag" : `olie ${finish.name}`}`] : [`staal, ${finish.onRequest ? "afwerking op aanvraag" : finish.name}`]),
    ...(d.hasGlass ? [nameOf(GLASS, s.glass).toLowerCase() + (d.hasWood && !/glas$/i.test(nameOf(GLASS, s.glass)) ? " glas" : "")] : []),
    ...(d.slim || !d.hasWood ? [] : [`${nameOf(METALS, s.metal).toLowerCase()} beslag`]),
  ];

  return (
    <section data-fixed-screen className="relative h-screen overflow-hidden supports-[height:100dvh]:h-dvh px-3 pb-3 pt-[76px] sm:px-4 sm:pb-4 sm:pt-[84px]">
      <h1 className="sr-only">Stel je deur samen in 3D</h1>
      <div className="mx-auto grid h-full max-w-[1600px] grid-rows-[minmax(0,42fr)_minmax(0,58fr)] gap-3 max-lg:landscape:grid-cols-2 max-lg:landscape:grid-rows-1 lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)] lg:grid-rows-1">
        {/* 3D view */}
        <div ref={hostRef} className="relative min-w-0 overflow-hidden rounded-sm bg-sand">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo.src} alt="" aria-hidden className="absolute inset-0 size-full scale-110 object-cover opacity-70 blur-2xl" />
          )}
          <div ref={frameRef} className="absolute inset-0" style={frameStyle}>
            {photo && (photo.plates ? <PlatesBackdrop fit={photo} arched={isArched(s)} /> : <PhotoBackdrop base={room!} fit={photo} arched={isArched(s)} />)}
            <canvas ref={canvasRef} className={cn("absolute inset-0 size-full", room3d && "cursor-grab touch-none active:cursor-grabbing")}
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
                {[...photoRoomsFor(s).map((r) => ({ id: r.id as ConfigState["room"], name: r.name, sub: r.sub, on: s.room === r.id })),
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
              <button type="button" onClick={() => setInfo(true)} aria-haspopup="dialog" aria-label="Uitleg over de configurator" className="h-9 rounded-sm border border-foreground/15 bg-background/80 px-3 text-[0.8125rem] backdrop-blur-md hover:border-foreground flex items-center gap-1.5 max-sm:px-2.5">
                <Info className="size-4" strokeWidth={1.5} /><span className="max-sm:hidden">Uitleg</span>
              </button>
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-4 bottom-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 sm:inset-x-6 sm:bottom-5">
            <p className="font-display text-2xl font-light leading-none sm:text-4xl">
              {d.name}<span className="text-copper">.</span>
            </p>
            <p className="max-w-full rounded-sm bg-background/70 px-1.5 max-lg:truncate text-[0.8125rem] text-foreground/80 backdrop-blur-sm sm:text-sm">{sumParts.join(" · ")}</p>
            {!finish.verified && (
              <p className="rounded-sm bg-background/70 px-1.5 text-xs text-foreground/80 backdrop-blur-sm" title="De kleur op het scherm is nog niet vergeleken met een fysiek staal.">
                Voorlopige weergave
              </p>
            )}
          </div>
        </div>

        {/* Panel */}
        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-sm border bg-background">
          <div className="border-b px-5 pb-2 pt-2 sm:px-7 lg:pb-3 lg:pt-4">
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

          <div ref={bodyRef} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-5 sm:px-7 lg:pt-7">
            <StepBody s={s} set={set} d={d} rows={rows} onSent={() => router.push("/bedankt")} />
          </div>

          <div className="flex gap-2.5 border-t px-5 py-2.5 sm:px-7 lg:py-4">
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
      <InfoPanel open={info} onClose={() => setInfo(false)} />
    </section>
  );
}

function StepBody({ s, set, d, rows, onSent }: { s: ConfigState; set: (p: Partial<ConfigState>) => void; d: Design; rows: Array<[string, string]>; onSent: () => void }) {
  const head = (eyebrow: string, title: string, lead: ReactNode) => (
    <>
      <p className="eyebrow max-lg:hidden">{eyebrow}</p>
      <h2 className="text-2xl leading-[1.08] lg:mt-4 lg:text-[2.375rem]">{title}</h2>
      <p className="mb-5 mt-2 max-w-[42ch] text-muted-foreground max-lg:text-sm lg:mb-7 lg:mt-3">{lead}</p>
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
          {head("Uitvoering", d.execs?.[0] === "roomdivider" ? "Vast in de ruimte" : "Hoe gaat hij open?", d.execs ? `${d.name} is getekend als ${nameOf(EXECS, d.execs[0]).toLowerCase()}.` : d.execNote ?? "Elk ontwerp is een enkele deur en staat standaard op taats. Je kunt hem ook als draaideur, schuifdeur of roomdivider kiezen.")}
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
          {s.exec === "draaideur" && (
            <Group title="Draairichting" note="Gezien vanaf de kant waar de deur naartoe opendraait.">
              <Options k="hinge" s={s} set={set} list={[{ id: "links", name: "Scharnieren links" }, { id: "rechts", name: "Scharnieren rechts" }]} />
            </Group>
          )}
          {s.exec === "taatsdeur" && (
            <Group title="Taatspunt" note="Het draaipunt ligt een stukje uit de rand; de precieze plek bepalen we samen.">
              <Options k="pivot" s={s} set={set} list={[{ id: "links", name: "Aan de linkerkant" }, { id: "rechts", name: "Aan de rechterkant" }]} />
            </Group>
          )}
          {s.exec === "schuifdeur" && (
            <>
              <Group title="Schuifrichting"><Options k="slide" s={s} set={set} list={[{ id: "links", name: "Opent naar links" }, { id: "rechts", name: "Opent naar rechts" }]} /></Group>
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
              {d.slim ? <Group title="Opstelling" note={d.slim.screen ? "Eén doorlopend scherm dat vrij in de ruimte staat, vanaf de wand en vast tussen vloer en plafond." : "Losse, vaste panelen die vrij in de ruimte staan, vanaf de wand en tussen vloer en plafond, met 220 mm ruimte ertussen."} /> : <Group title="Deurdeel"><Options k="dDoor" s={s} set={set} list={[{ id: "geen", name: "Alleen vaste panelen" }, { id: "taats", name: "Met een taatsdeur" }]} /></Group>}
              {s.dDoor !== "geen" && (
                <Group title="Plek van de deur"><Options k="dPos" s={s} set={set} cols={3} list={[{ id: "links", name: "Links" }, { id: "midden", name: "Midden" }, { id: "rechts", name: "Rechts" }]} /></Group>
              )}
            </>
          )}
        </>
      );
    }
    case "maten": {
      const L = limits(s);
      const chips = (list: number[][]) => (
        <Group title="Veelgekozen">
          <div className="flex flex-wrap gap-2">
            {list.map(([w, h]) => (
              <button key={`${w}x${h}`} type="button" onClick={() => set({ width: w, height: h })} className="h-9 rounded-sm border px-3 text-[0.8125rem] hover:border-foreground">
                {w} × {h}
              </button>
            ))}
          </div>
        </Group>
      );
      if (s.exec === "roomdivider")
        return (
          <>
            {head("Maatvoering", "Hoe groot wordt hij?", "Geef de totale breedte, vanaf de wand gemeten, en de hoogte van vloer tot plafond. De definitieve maat stemmen we later samen af.")}
            <Range k="width" label="Totale breedte" lim={L.w} s={s} set={set} />
            <Range k="height" label="Hoogte" lim={L.h} s={s} set={set} />
            {chips([[2400, 2600], [3600, 2700], [4800, 2800]])}
            <p className="text-[0.8125rem] text-muted-foreground">De grenzen zijn voorbeeldwaarden en worden nog bevestigd.</p>
          </>
        );
      const q = layout(s), max = RULES[s.exec].w[1], wall = s.exec === "schuifdeur" && s.mount === "in", free = freeSide(s);
      const sides = [
        { id: "geen", name: "Geen", off: q.needSide },
        { id: "links", name: "Links", off: !q.canSide || q.needBoth || (wall && free !== "links") },
        { id: "rechts", name: "Rechts", off: !q.canSide || q.needBoth || (wall && free !== "rechts") },
        { id: "beide", name: "Beide kanten", off: !q.canBoth },
      ];
      const tops = [{ id: "geen", name: "Geen", off: q.needTop }, { id: "boven", name: "Met bovenlicht", off: !q.canTop }];
      const sideNote = q.needBoth ? "Deze opening is zo breed dat er aan beide kanten een zijlicht nodig is."
        : q.needSide ? `Een deurblad is maximaal ${max} mm breed. De rest van je opening vullen we met een zijlicht in dezelfde stijl.`
        : !q.canSide ? "Voor een zijlicht is deze opening te smal."
        : wall ? "Aan de kant waar de deur in de wand schuift, kan geen zijlicht." : "Een vast deel naast de deur, in dezelfde stijl.";
      const topNote = q.needTop ? "Deze opening is hoger dan een deurblad kan worden. Het bovenlicht vult de rest."
        : !q.canTop ? "Voor een bovenlicht is deze opening te laag." : "Een vast deel boven de deur, over de volle breedte.";
      return (
        <>
          {head("Opening", "Hoe groot is je opening?", "Geef de breedte en hoogte van de opening in de muur. Wij verdelen die in deur, zijlicht en bovenlicht.")}
          <OpeningDrawing s={s} />
          <Range k="width" label="Breedte opening" lim={L.w} s={s} set={set} />
          <Range k="height" label="Hoogte opening" lim={L.h} s={s} set={set} />
          {chips([[940, 2330], [1300, 2400], [1800, 2600]])}
          <Group title="Zijlicht" note={sideNote}><Options k="side" s={s} set={set} list={sides} /></Group>
          {s.side !== "geen" && q.rangeW[1] - q.rangeW[0] >= 10 && <Range k="leafW" label="Breedte deurblad" lim={q.rangeW} s={s} set={set} value={q.leafW} />}
          <Group title="Bovenlicht" note={topNote}><Options k="top" s={s} set={set} list={tops} /></Group>
          {s.top !== "geen" && q.rangeH[1] - q.rangeH[0] >= 10 && <Range k="leafH" label="Hoogte deurblad" lim={q.rangeH} s={s} set={set} value={q.leafH} />}
          <p className="text-[0.8125rem] text-muted-foreground">
            Een deurblad is maximaal {max} mm breed. De andere grenzen zijn voorbeeldwaarden.{s.exec === "schuifdeur" && s.mount === "op" ? " Het blad van een schuifdeur valt een paar centimeter over de opening heen." : ""} De definitieve maat stemmen we later samen af.
          </p>
        </>
      );
    }
    case "materiaal": {
      const material = materialOf(s), chosen = getFinish(s.finish);
      const provisional = "De kleuren op het scherm zijn voorlopig: ze zijn nog niet vergeleken met fysieke stalen. De echte stalen zie je bij de afspraak.";
      if (!d.hasWood)
        return (
          <>
            {head("Materiaal", "Staal in jouw kleur", `${d.name} heeft een profiel van staal met een poedercoating. Het beslag krijgt dezelfde afwerking.`)}
            <FinishPicker material={material} value={s.finish} onPick={(id) => set({ finish: id })} />
            <p className="text-[0.8125rem] text-muted-foreground">{provisional}</p>
          </>
        );
      const base: WoodOpts = { species: s.species, finish: s.finish, pattern: s.pattern, grain: s.grain };
      /** Real walnut and oak in the oil "Walnut" are easily mixed up, so each species says what it is. */
      const about: Record<string, string> = { eik: "Geolied, in tien kleuren", noten: "Echt notenhout", wenge: "Echt wengé, van nature donker" };
      const sample = (k: "species" | "finish" | "pattern", id: string) => {
        const species = k === "species" ? (id as ConfigState["species"]) : s.species, f = getFinish(k === "finish" ? id : finishOn(species, s.finish));
        const cls = "aspect-[4/3] border-b";
        if (f.kind === "oak") return <FinishSwatch finish={f} pattern={k === "pattern" ? (id as ConfigState["pattern"]) : undefined} className={cls} />;
        return <span className={cn("block w-full bg-cover bg-center", cls)} style={{ backgroundImage: `url(${woodSwatch({ ...base, species, finish: f.id, ...(k === "pattern" ? { pattern: id as ConfigState["pattern"] } : {}) })})` }} />;
      };
      const sw = (k: "species" | "finish" | "pattern", list: Option[]) => (
        <div className="grid grid-cols-2 gap-2">
          {list.map((o) => (
            <button key={o.id} type="button" aria-pressed={s[k] === o.id} onClick={() => set({ [k]: o.id } as Partial<ConfigState>)}
              className={cn(optCls(s[k] === o.id), "gap-0 overflow-hidden p-0 after:bottom-4 after:top-auto")}>
              {sample(k, o.id)}
              <span className="flex flex-col px-3 pb-3 pt-2.5">
                <b className="text-[0.9375rem] font-medium">{o.name}</b>
                {(o.sub ?? (k === "species" && about[o.id])) && <small className="text-[0.8125rem] leading-snug text-muted-foreground">{o.sub ?? about[o.id]}</small>}
              </span>
            </button>
          ))}
        </div>
      );
      const colours = material === "eik" ? (
        <>
          <p className="mb-6 text-[0.9375rem] text-muted-foreground">
            {FINISH_CATEGORIES["oak-oil"].text}{chosen.id === "oak-walnut" && " Walnut is een kleur op eiken, geen notenhout."}
          </p>
          <FinishPicker material={material} value={s.finish} onPick={(id) => set({ finish: id })} />
        </>
      ) : (
        <>
          <Group title="Kleur en afwerking">{sw("finish", finishesFor(material))}</Group>
          <Group title="Glans"><Options k="sheen" s={s} set={set} list={SHEENS} /></Group>
        </>
      );
      if (d.slim)
        return (
          <>
            {head("Materiaal", "Massief hout", `${d.name} maken we van ${woodName(s).toLowerCase()}, zonder fineer. ${material === "eik" ? "Je kiest de kleur van de olie." : "Je kiest de kleur en de glans."}`)}
            {d.slim.species.length > 1 && <Group title="Houtsoort">{sw("species", speciesFor(d))}</Group>}
            {colours}
            <p className="text-[0.8125rem] text-muted-foreground">{provisional}</p>
          </>
        );
      const parket = s.pattern === "parket";
      return (
        <>
          {head("Materiaal", "Hout en afwerking", "Houtsoort, kleur, patroon en reliëf kies je los van elkaar.")}
          <Group title="Houtsoort">{sw("species", speciesFor(d))}</Group>
          {colours}
          <Group title="Patroon">{sw("pattern", PATTERNS)}</Group>
          <Group title={parket ? "Richting van het patroon" : "Nerfrichting"}><Options k="grain" s={s} set={set} list={GRAINS} /></Group>
          {parket && !RULES.reliefMetParket ? (
            <Group title="Reliëf" note="Reliëf combineren we (nog) niet met het parketpatroon." />
          ) : (
            <Group title="Reliëf of 3D-bewerking" note="Het reliëf volgt de nerfrichting."><Options k="relief" s={s} set={set} list={RELIEFS} /></Group>
          )}
          <p className="text-[0.8125rem] text-muted-foreground">{provisional}</p>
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
          {!showsMetal(s) ? null : d.hasWood ? <Group title={d.slim ? "Kleur van de scharnieren" : "Beslagkleur"}>{metalOpts}</Group> : <Group title="Beslagkleur" note={`Volgt de afwerking van het profiel: ${getFinish(s.finish).name}.`} />}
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
      "",
      ...finishRecord(getFinish(s.finish)).map(([k, val]) => `${k}: ${val}`),
      "",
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
        <span>Opmerking <span className="font-normal text-muted-foreground">{getFinish(s.finish).onRequest ? "(noem hier de afwerking die je zoekt)" : "(optioneel)"}</span></span>
        <textarea name="opmerking" rows={3} placeholder={getFinish(s.finish).onRequest ? "Welke afwerking zoek je? En wanneer wil je de deur?" : "Wanneer wil je de deur, en is er al een bouwtekening?"} className={field} />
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

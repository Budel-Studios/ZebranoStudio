import { byId, FINISHES, SPECIES, type FinishId, type GrainId, type PatternId, type SpeciesId } from "@/data/configurator";

/**
 * Procedural canvas textures for the configurator: wood veneer (straight,
 * book-matched, chevron parquet), relief bump maps and the room surfaces
 * (plaster, concrete, floorboards, tiles, rug). Everything is drawn in metres
 * (ctx.scale) so a texture of 1 m maps 1:1 onto geometry with metre UVs.
 * Indicative only: real samples are shown at the appointment.
 */

export type RGB = [number, number, number];
type Ctx = CanvasRenderingContext2D;

export const rng = (seed: number) => {
  let s = seed % 2147483647 || 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
export const mix = (a: RGB, b: readonly number[], t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const rgb = (a: RGB) => `rgb(${a[0]},${a[1]},${a[2]})`;
const rgba = (a: RGB, o: number) => `rgba(${a[0]},${a[1]},${a[2]},${o})`;

export function woodBase(species: SpeciesId, finish: FinishId): RGB {
  const s = byId(SPECIES, species);
  const f = byId(FINISHES, finish);
  return f.tint ? mix(s.rgb, f.tint, f.tint[3]) : s.rgb;
}

function canvas(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function wavy(ctx: Ctx, r: () => number, x: number, len: number, amp: number) {
  const f = 2 + r() * 6, ph = r() * 6;
  ctx.beginPath();
  ctx.moveTo(x, -len);
  for (let y = -len; y <= len; y += 0.04) ctx.lineTo(x + Math.sin(y * f + ph) * amp + Math.sin(y * f * 3.7) * amp * 0.3, y);
  ctx.stroke();
}

/** Vertical grain around the current origin, covering [-len, len]. */
function grain(ctx: Ctx, r: () => number, base: RGB, stripe: boolean, len: number, shade = 0) {
  const b = shade ? mix(base, shade > 0 ? [255, 250, 240] : [0, 0, 0], Math.abs(shade)) : base;
  ctx.fillStyle = rgb(b);
  ctx.fillRect(-len, -len, len * 2, len * 2);
  const dark = mix(b, [30, 18, 10], 0.45), lite = mix(b, [255, 246, 230], 0.25);
  for (let x = -len; x < len; x += 0.012 + r() * 0.02) {
    ctx.fillStyle = rgba(r() < 0.5 ? dark : lite, 0.05 + r() * 0.07);
    ctx.fillRect(x, -len, 0.004 + r() * 0.016, len * 2);
  }
  if (stripe) {
    for (let x = -len; x < len; x += 0.016 + r() * 0.03) {
      ctx.strokeStyle = rgba(mix(b, [40, 26, 16], 0.75), 0.55 + r() * 0.3);
      ctx.lineWidth = 0.003 + r() * 0.009;
      wavy(ctx, r, x, len, 0.004);
    }
  }
  const n = Math.round((len * 2) / 0.0045);
  for (let i = 0; i < n; i++) {
    const x = -len + r() * len * 2;
    ctx.strokeStyle = rgba(r() < 0.75 ? dark : lite, 0.12 + r() * 0.3);
    ctx.lineWidth = 0.0004 + r() * 0.0016;
    wavy(ctx, r, x, len, 0.0015 + r() * 0.004);
  }
}

function rot90(c: HTMLCanvasElement) {
  const o = canvas(c.height, c.width);
  const x = o.getContext("2d")!;
  x.translate(o.width, 0);
  x.rotate(Math.PI / 2);
  x.drawImage(c, 0, 0);
  return o;
}

/** Chevron (Hongaarse punt) of planks: 4 columns per tile, so the tile repeats. */
function chevron(ctx: Ctx, r: () => number, base: RGB, stripe: boolean, meters: number, cols = 4, joint = 0.35) {
  const cw = meters / cols, ph = cw / 2;
  for (let ci = 0; ci < cols; ci++) {
    const d = ci % 2 ? -1 : 1, x0 = ci * cw;
    for (let y0 = -cw * 2; y0 < meters + cw * 2; y0 += ph) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + cw, y0 - d * cw);
      ctx.lineTo(x0 + cw, y0 - d * cw + ph);
      ctx.lineTo(x0, y0 + ph);
      ctx.closePath();
      ctx.clip();
      ctx.translate(x0 + cw / 2, y0 - (d * cw) / 2 + ph / 2);
      ctx.rotate((d * Math.PI) / 4);
      grain(ctx, r, base, stripe, cw * 1.2, (r() - 0.5) * 0.14);
      ctx.restore();
      ctx.strokeStyle = rgba(mix(base, [0, 0, 0], 0.6), joint);
      ctx.lineWidth = 0.0012 * (meters > 1.5 ? 2 : 1);
      ctx.beginPath();
      ctx.moveTo(x0, y0 + ph);
      ctx.lineTo(x0 + cw, y0 - d * cw + ph);
      ctx.stroke();
    }
  }
}

export type WoodOpts = { species: SpeciesId; finish: FinishId; pattern: PatternId; grain: GrainId };

/** Door veneer: a square canvas of `px` pixels covering `meters`. */
export function woodCanvas(px: number, meters: number, o: WoodOpts) {
  const c = canvas(px);
  const ctx = c.getContext("2d")!;
  const r = rng(97 + o.species.length * 31);
  const base = woodBase(o.species, o.finish);
  const stripe = byId(SPECIES, o.species).stripe;
  ctx.save();
  ctx.scale(px / meters, px / meters);
  if (o.pattern === "parket") chevron(ctx, r, base, stripe, meters);
  else {
    ctx.translate(meters / 2, meters / 2);
    grain(ctx, r, base, stripe, meters * 0.75);
  }
  ctx.restore();
  if (o.pattern === "spiegel") {
    ctx.save();
    ctx.setTransform(-1, 0, 0, 1, px, 0);
    ctx.drawImage(c, 0, 0, px / 2, px, 0, 0, px / 2, px);
    ctx.restore();
  }
  return o.grain === "h" ? rot90(c) : c;
}

/** Bump map for block-patterned glass: small raised squares of 20 mm. 1 canvas = 1 m. */
function blocksCanvas() {
  const n = 50, q = 24, px = n * q, c = canvas(px), x = c.getContext("2d")!;
  x.fillStyle = "#303030";
  x.fillRect(0, 0, px, px);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const gr = x.createLinearGradient(i * q, j * q, (i + 1) * q, (j + 1) * q);
      gr.addColorStop(0, "#fff");
      gr.addColorStop(1, "#808080");
      x.fillStyle = gr;
      x.fillRect(i * q + 2, j * q + 2, q - 4, q - 4);
    }
  return c;
}

/** Grey bump map with grooves; null for a smooth surface. 1 canvas = 1 m. */
export function reliefCanvas(kind: string, dir: GrainId) {
  if (kind === "blokjes") return blocksCanvas();
  const step = ({ lamellen: 0.04, ribbel: 0.015, diagonaal: 0.05, glas: 0.012 } as Record<string, number>)[kind];
  if (!step) return null;
  const px = 512, c = canvas(px), x = c.getContext("2d")!;
  x.fillStyle = "#808080";
  x.fillRect(0, 0, px, px);
  const n = Math.round(1 / step), sp = px / n;
  const g = (x0: number, w: number) => {
    const gr = x.createLinearGradient(x0, 0, x0 + w, 0);
    gr.addColorStop(0, "#fff");
    gr.addColorStop(0.5, "#202020");
    gr.addColorStop(1, "#808080");
    return gr;
  };
  if (kind === "diagonaal") {
    const q = sp * Math.SQRT1_2;
    x.save();
    x.translate(px / 2, px / 2);
    x.rotate(Math.PI / 4);
    for (let i = -n * 2; i < n * 2; i++) {
      x.fillStyle = g(i * q, q * 0.45);
      x.fillRect(i * q, -px, q * 0.45, px * 2);
    }
    x.restore();
  } else {
    const w = sp * (kind === "glas" ? 0.9 : 0.45);
    for (let i = 0; i < n; i++) {
      x.fillStyle = g(i * sp, w);
      x.fillRect(i * sp, 0, w, px);
    }
  }
  return dir === "h" ? rot90(c) : c;
}

/** Light and dark of patterned glass, for where the bump alone shows too little. 1 canvas = 1 m, same pitch as reliefCanvas(). */
export function glassCanvas(kind: "glas" | "blokjes", dir: GrainId) {
  const n = kind === "glas" ? 83 : 50, q = kind === "glas" ? 12 : 20, px = n * q, c = canvas(px), x = c.getContext("2d")!;
  if (kind === "glas") {
    for (let i = 0; i < n; i++) {
      const gr = x.createLinearGradient(i * q, 0, (i + 1) * q, 0);
      [[0, "#f4f8f5"], [0.35, "#d3dcd7"], [0.8, "#87958f"], [1, "#e6ede9"]].forEach(([at, col]) => gr.addColorStop(at as number, col as string));
      x.fillStyle = gr;
      x.fillRect(i * q, 0, q, px);
    }
  } else {
    x.fillStyle = "#8b9993";
    x.fillRect(0, 0, px, px);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const gr = x.createLinearGradient(i * q, j * q, (i + 1) * q, (j + 1) * q);
        gr.addColorStop(0, "#f6faf7");
        gr.addColorStop(1, "#bcc8c2");
        x.fillStyle = gr;
        x.fillRect(i * q + 3, j * q + 3, q - 6, q - 6);
      }
  }
  return dir === "h" ? rot90(c) : c;
}

/** Soft mottled noise — plaster, concrete, rug. 1 canvas = `meters`. */
export function mottled(px: number, meters: number, base: RGB, opts: { blot: number; speck: number; seed: number; pores?: boolean; lines?: number }) {
  const c = canvas(px), x = c.getContext("2d")!, r = rng(opts.seed), S = px / meters;
  x.fillStyle = rgb(base);
  x.fillRect(0, 0, px, px);
  for (let i = 0; i < 260; i++) {
    const cx = r() * px, cy = r() * px, rad = (0.05 + r() * 0.35) * S;
    const tone = r() < 0.5 ? mix(base, [255, 255, 255], 0.5) : mix(base, [0, 0, 0], 0.5);
    for (const [ox, oy] of [[0, 0], [px, 0], [-px, 0], [0, px], [0, -px]]) {
      const gr = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, rad);
      gr.addColorStop(0, rgba(tone, opts.blot));
      gr.addColorStop(1, rgba(tone, 0));
      x.fillStyle = gr;
      x.fillRect(cx + ox - rad, cy + oy - rad, rad * 2, rad * 2);
    }
  }
  const img = x.getImageData(0, 0, px, px), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (r() - 0.5) * 255 * opts.speck;
    d[i] += v; d[i + 1] += v; d[i + 2] += v;
  }
  x.putImageData(img, 0, 0);
  if (opts.pores) {
    for (let i = 0; i < 900; i++) {
      x.fillStyle = rgba(mix(base, [0, 0, 0], 0.55), 0.35 + r() * 0.3);
      x.beginPath();
      x.arc(r() * px, r() * px, (0.0008 + r() * 0.0022) * S, 0, Math.PI * 2);
      x.fill();
    }
  }
  if (opts.lines) {
    // formwork joints, e.g. concrete panels
    x.strokeStyle = rgba(mix(base, [0, 0, 0], 0.4), 0.35);
    x.lineWidth = 0.004 * S;
    for (let y = 0; y <= px; y += opts.lines * S) { x.beginPath(); x.moveTo(0, y); x.lineTo(px, y); x.stroke(); }
  }
  return c;
}

/** Floorboards: 18 cm wide planks of random length, grain along the plank. 1 canvas = 2 m. */
export function planksCanvas(base: RGB, seed = 11) {
  const px = 2048, m = 2, S = px / m, c = canvas(px), x = c.getContext("2d")!, r = rng(seed);
  const pw = 0.18, rows = Math.round(m / pw), ph = m / rows;
  for (let row = 0; row < rows; row++) {
    let pos = -r() * 1.2;
    while (pos < m) {
      const len = 0.9 + r() * 1.1, y0 = row * ph;
      for (const off of [0, m]) {
        x.save();
        x.scale(S, S);
        x.beginPath();
        x.rect(pos - off, y0, len, ph);
        x.clip();
        x.translate(pos - off + len / 2, y0 + ph / 2);
        x.rotate(Math.PI / 2);
        grain(x, r, base, false, Math.max(len, ph), (r() - 0.5) * 0.12);
        x.restore();
      }
      x.fillStyle = rgba(mix(base, [0, 0, 0], 0.7), 0.5);
      x.fillRect(((pos + len) % m) * S - 1, y0 * S, 2, ph * S);
      pos += len;
    }
    x.fillStyle = rgba(mix(base, [0, 0, 0], 0.7), 0.45);
    x.fillRect(0, row * ph * S - 1, px, 2);
  }
  return c;
}

/** Herringbone-like chevron parquet for the floor. 1 canvas = 2 m. */
export function parquetCanvas(base: RGB, seed = 5) {
  const px = 2048, m = 2, c = canvas(px), x = c.getContext("2d")!;
  x.save();
  x.scale(px / m, px / m);
  chevron(x, rng(seed), base, false, m, 8, 0.55);
  x.restore();
  return c;
}

/** Stone tiles 60 × 60 cm with grout. 1 canvas = 2.4 m. */
export function tilesCanvas(base: RGB, seed = 3) {
  const px = 2048, m = 2.4, S = px / m, c = mottled(px, m, base, { blot: 0.07, speck: 0.05, seed, pores: true });
  const x = c.getContext("2d")!, r = rng(seed + 9), t = 0.6;
  for (let i = 0; i < m / t; i++)
    for (let j = 0; j < m / t; j++) {
      x.fillStyle = rgba(r() < 0.5 ? [255, 255, 255] : [0, 0, 0], 0.03 + r() * 0.04);
      x.fillRect(i * t * S, j * t * S, t * S, t * S);
    }
  x.fillStyle = rgba(mix(base, [60, 55, 50], 0.6), 0.9);
  for (let k = 0; k <= m / t; k++) {
    x.fillRect(k * t * S - 2, 0, 4, px);
    x.fillRect(0, k * t * S - 2, px, 4);
  }
  return c;
}

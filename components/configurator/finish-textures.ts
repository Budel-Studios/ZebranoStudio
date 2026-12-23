import type { OakFinish, RGB, SteelFinish } from "@/data/finishes";
import type { PatternId } from "@/data/configurator";

/**
 * Drawn surfaces for the finish catalogue (data/finishes.ts).
 *
 * Oak is drawn once as a structure without colour: how light each point is
 * (red channel, spread evenly from 0 to 1) and how high it lies (green, the
 * open pores are low). A finish turns that into colour with its own five
 * tones, so all oils show the same grain. The normal and roughness maps come
 * from the height, so relief and colour always line up.
 *
 * The grain runs along the canvas' y axis. `size` is what a canvas covers in
 * metres; every canvas repeats without a visible seam.
 */

export type Surface = { canvas: HTMLCanvasElement; size: [number, number] };

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
const context = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!;
const random = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

/** Smooth noise from -1 to 1 that repeats after nx by ny cells; x and y run from 0 to 1. */
function noise(nx: number, ny: number, seed: number) {
  const r = random(seed * 7919 + 13), v = Float32Array.from({ length: nx * ny }, () => r() * 2 - 1);
  return (x: number, y: number) => {
    const fx = (((x % 1) + 1) % 1) * nx, fy = (((y % 1) + 1) % 1) * ny, ix = Math.floor(fx) % nx, iy = Math.floor(fy) % ny;
    let a = fx - Math.floor(fx), b = fy - Math.floor(fy);
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    const jx = (ix + 1) % nx, jy = ((iy + 1) % ny) * nx, i = iy * nx;
    return (v[i + ix] * (1 - a) + v[i + jx] * a) * (1 - b) + (v[jy + ix] * (1 - a) + v[jy + jx] * a) * b;
  };
}

/** Straight-grained oak, 1 x 2 m: growth rings with a band of open pores, fine fibres and slow changes in tone. */
function drawOak(): Surface {
  // Along the grain little changes, so fewer pixels are enough there.
  const w = 2048, h = 1024, n = w * h, rings = 150;
  const bend = noise(7, 3, 1), sway = noise(34, 9, 2), pitch = noise(16, 2, 3), board = noise(9, 2, 4), streak = noise(48, 3, 5);
  const pore = noise(Math.round(w / 1.3), 90, 6), fibre = noise(Math.round(w / 2), 18, 7), edge = noise(420, 60, 8), ray = noise(260, 620, 9);
  const tone = new Float32Array(n), height = new Float32Array(n);
  for (let j = 0, i = 0; j < h; j++) {
    const y = j / h;
    for (let k = 0; k < w; k++, i++) {
      const x = k / w, x1 = x + 0.011 * bend(x, y) + 0.0016 * sway(x, y);
      const ring = x1 * rings + 1.5 * pitch(x1, y) + 0.16 * edge(x, y), at = ring - Math.floor(ring);
      // Each ring starts with coarse pores and ends in dense, smooth wood.
      const early = at < 0.12 ? at / 0.12 : Math.max(0, 1 - (at - 0.12) / 0.5), open = Math.max(0, pore(x1, y) * 1.5 - 0.15) * (0.25 + 0.75 * early);
      tone[i] = 0.36 * board(x1, y) + 0.52 * streak(x1, y) + 0.42 * fibre(x1, y) - 0.5 * early - 0.75 * open + 0.1 * Math.max(0, ray(x, y));
      height[i] = 1 - Math.min(1, 0.16 * early + 0.95 * open) + 0.05 * fibre(x1, y);
    }
  }
  // Spread the tones evenly over 0–1, so the tones of a finish keep the share they have on the sample.
  let lo = Infinity, hi = -Infinity;
  for (const v of tone) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const bins = new Uint32Array(4096), bin = (v: number) => Math.min(4095, Math.floor(((v - lo) / (hi - lo)) * 4096));
  for (const v of tone) bins[bin(v)]++;
  const rank = new Float32Array(4096);
  for (let b = 0, sum = 0; b < 4096; b++) rank[b] = (sum += bins[b]) / n;
  const canvas = makeCanvas(w, h), ctx = context(canvas), img = ctx.createImageData(w, h), d = img.data;
  for (let i = 0; i < n; i++) {
    d[i * 4] = rank[bin(tone[i])] * 255;
    d[i * 4 + 1] = Math.max(0, Math.min(1, height[i])) * 255;
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, size: [1, 2] };
}

/** Book-matched: the left half mirrored to the right. */
function mirrored({ canvas, size }: Surface): Surface {
  const { width: w, height: h } = canvas, out = makeCanvas(w, h), x = context(out);
  x.drawImage(canvas, 0, 0);
  x.setTransform(-1, 0, 0, 1, w, 0);
  x.drawImage(canvas, 0, 0, w / 2, h, 0, 0, w / 2, h);
  return { canvas: out, size };
}

/** Hongaarse punt: planks at 45° in four columns, each cut from another place in the wood. */
function parquet({ canvas }: Surface): Surface {
  const px = 1024, out = makeCanvas(px, px), x = context(out), r = random(41), cw = 0.25, ph = cw / 2, len = cw * 2.5;
  x.scale(px, px);
  for (let col = 0; col < 4; col++) {
    const d = col % 2 ? -1 : 1, x0 = col * cw, cut: Array<[number, number, number]> = [];
    for (let row = -4, y0 = -cw * 2; y0 < 1 + cw * 2; y0 += ph, row++) {
      // The same plank returns after one metre, so the pattern repeats.
      const [u, v, shade] = (cut[(row + 8) % 8] ??= [r() * 0.37, r() * 0.68, r() - 0.5]);
      x.save();
      x.beginPath();
      x.moveTo(x0, y0);
      x.lineTo(x0 + cw, y0 - d * cw);
      x.lineTo(x0 + cw, y0 - d * cw + ph);
      x.lineTo(x0, y0 + ph);
      x.closePath();
      x.clip();
      x.translate(x0 + cw / 2, y0 - (d * cw) / 2 + ph / 2);
      x.rotate((d * Math.PI) / 4);
      x.drawImage(canvas, u * canvas.width, v * canvas.height, len * canvas.width, (len / 2) * canvas.height, -len / 2, -len / 2, len, len);
      // Lighter and darker planks: only the tone changes, not the height.
      x.globalCompositeOperation = shade > 0 ? "lighter" : "multiply";
      x.fillStyle = shade > 0 ? `rgb(${Math.round(shade * 90)},0,0)` : `rgb(${Math.round(255 * (1 + shade * 0.6))},255,255)`;
      x.fillRect(-len, -len, 2 * len, 2 * len);
      x.restore();
      x.strokeStyle = "#000";
      x.lineWidth = 0.0012;
      x.beginPath();
      x.moveTo(x0, y0 + ph);
      x.lineTo(x0 + cw, y0 - d * cw + ph);
      x.stroke();
    }
  }
  return { canvas: out, size: [1, 1] };
}

const structures = new Map<PatternId, Surface>();
/** The oak structure in a pattern; drawn once per visit. */
export function oakStructure(pattern: PatternId = "recht"): Surface {
  if (!structures.has(pattern)) structures.set(pattern, pattern === "recht" ? drawOak() : (pattern === "spiegel" ? mirrored : parquet)(oakStructure()));
  return structures.get(pattern)!;
}

/** Where the five tones of a finish sit, as a share of the surface. */
const STOPS = [0.04, 0.27, 0.5, 0.77, 0.96];
function toneTable(tones: RGB[]) {
  const out = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    // The outer stretches run on past the first and last tone, for the darkest pores and the lightest fibres.
    const t = i / 255, k = Math.min(3, Math.max(0, STOPS.findIndex((s) => t < s) - 1 + (t >= STOPS[4] ? 5 : 0))), q = (t - STOPS[k]) / (STOPS[k + 1] - STOPS[k]);
    for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.max(0, Math.min(255, Math.round(tones[k][c] + (tones[k + 1][c] - tones[k][c]) * q)));
  }
  return out;
}

/** The structure in the colour of a finish; `part` limits it to a piece in pixels, for a swatch. */
export function oakColor(f: OakFinish, s: Surface, part?: [number, number, number, number]): HTMLCanvasElement {
  const [x, y, w, h] = part ?? [0, 0, s.canvas.width, s.canvas.height], img = context(s.canvas).getImageData(x, y, w, h), d = img.data, table = toneTable(f.tones);
  for (let i = 0; i < d.length; i += 4) {
    const t = d[i] * 3;
    d[i] = table[t];
    d[i + 1] = table[t + 1];
    d[i + 2] = table[t + 2];
  }
  const out = makeCanvas(w, h);
  context(out).putImageData(img, 0, 0);
  return out;
}

/** Normal map and roughness map (rough pores, smoother wood in between) from the green channel; `depth` in metres. */
function reliefMaps({ canvas, size }: Surface, depth: number, soft: number): { normal: HTMLCanvasElement; rough: HTMLCanvasElement } {
  const { width: w, height: h } = canvas, src = context(canvas).getImageData(0, 0, w, h).data, normal = makeCanvas(w, h), rough = makeCanvas(w, h);
  const nctx = context(normal), rctx = context(rough), a = nctx.createImageData(w, h), b = rctx.createImageData(w, h);
  const at = (x: number, y: number) => src[(((y + h) % h) * w + ((x + w) % w)) * 4 + 1] / 255;
  const kx = (depth * w) / size[0] / 2, ky = (depth * h) / size[1] / 2;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * kx, ny = (at(x, y + 1) - at(x, y - 1)) * ky, l = Math.hypot(nx, ny, 1), v = 255 * (1 - soft * src[i + 1] / 255);
      a.data[i] = (nx / l + 1) * 127.5;
      a.data[i + 1] = (ny / l + 1) * 127.5;
      a.data[i + 2] = (1 / l + 1) * 127.5;
      b.data[i] = b.data[i + 1] = b.data[i + 2] = v;
      a.data[i + 3] = b.data[i + 3] = 255;
    }
  nctx.putImageData(a, 0, 0);
  rctx.putImageData(b, 0, 0);
  return { normal, rough };
}
/** Pores about 0.2 mm deep. */
export const oakRelief = (s: Surface) => reliefMaps(s, 0.0004, 0.16);

/** The skin of a powder coating: small soft bumps of `grain` mm. */
export function coatingRelief(grain: number): ReturnType<typeof reliefMaps> & { size: [number, number] } {
  const px = 256, cells = 64, canvas = makeCanvas(px, px), ctx = context(canvas), img = ctx.createImageData(px, px), a = noise(cells, cells, 21), b = noise(cells * 2, cells * 2, 22);
  for (let y = 0, i = 0; y < px; y++)
    for (let x = 0; x < px; x++, i += 4) {
      img.data[i + 1] = 127.5 + 85 * a(x / px, y / px) + 42 * b(x / px, y / px);
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const size: [number, number] = [(grain * cells) / 1000, (grain * cells) / 1000];
  return { ...reliefMaps({ canvas, size }, 0.0004, 0.12), size };
}

/** Flat colour for the small line drawings. */
export const finishFlat = (f: OakFinish | SteelFinish) => (f.kind === "oak" ? `rgb(${f.tones[2].join(",")})` : f.color);

/** Sample of a finish, as an image for a swatch of 4 : 3. */
export function drawSwatch(f: OakFinish | SteelFinish, pattern: PatternId = "recht"): string {
  const w = 480, h = 360, out = makeCanvas(w, h), x = context(out);
  if (f.kind === "oak") {
    // A piece of 180 x 135 mm; a pattern needs more to be recognised.
    const s = oakStructure(pattern), { width, height } = s.canvas, across = { recht: 0.18, spiegel: 0.3, parket: 0.6 }[pattern];
    const pw = Math.round(width * across), ph = Math.round((height * across * 0.75) / s.size[1]), from = pattern === "recht" ? 0.3 : (1 - across) / 2;
    x.drawImage(oakColor(f, s, [Math.round(width * from), Math.round(height * 0.2), pw, ph]), 0, 0, w, h);
    return out.toDataURL("image/jpeg", 0.88);
  }
  x.fillStyle = f.color;
  x.fillRect(0, 0, w, h);
  // Light from the upper left: a wide, faint glow on a matt coating, a clearer band on a metallic one.
  const metallic = f.metalness > 0, g = x.createLinearGradient(0, 0, w, h);
  for (const [at, v] of metallic ? [[0, 0.02], [0.28, 0.2], [0.42, 0.24], [0.62, 0.03], [1, -0.2]] : [[0, 0.09], [0.45, 0.02], [1, -0.12]])
    g.addColorStop(at, v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`);
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  const img = x.getImageData(0, 0, w, h), d = img.data, r = random(77), fine = noise(metallic ? 300 : 260, metallic ? 225 : 195, 23), force = metallic ? 4 : 8;
  for (let j = 0, i = 0; j < h; j++)
    for (let k = 0; k < w; k++, i += 4) {
      // The slope of the bumps catches the light.
      const v = (fine(k / w, j / h) - fine((k + 1.5) / w, (j + 1.5) / h)) * force + (r() - 0.5) * (metallic ? 7 : 3);
      d[i] += v;
      d[i + 1] += v;
      d[i + 2] += v;
    }
  x.putImageData(img, 0, 0);
  return out.toDataURL("image/jpeg", 0.9);
}

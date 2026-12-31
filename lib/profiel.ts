/**
 * Moulded edge of the wood around the glass of the slim solid-wood doors
 * (Robbert, 31-12-2026): a slanted reveal on every glass door, a pillow shape
 * on Guus. Shared by the 3D configurator and the drawings on /admin.
 *
 * A profile is a list of points (t, y) in mm: t = distance from the edge of
 * the wood at the glass, y = depth below the face of the leaf. On the back the
 * same shape runs over the glazing bead. Everything deeper than 3 mm stays
 * within 13 mm of the glass, clear of the hidden steel.
 */
export type ProfileId = "dagkant" | "kussen";
type P = [number, number];

const pillow = (depth: number, width: number): P[] => Array.from({ length: 17 }, (_, i): P => [(width * i) / 16, depth * (1 - i / 16) ** 2.2]);
export const PROFILES: Record<ProfileId, { name: string; text: string; size: string; width: number; depth: number; front: P[]; back: P[]; round: boolean }> = {
  dagkant: {
    name: "Schuine dagkant", text: "Het hout loopt rondom schuin af naar het glas.", size: "10 mm breed, 12 mm diep",
    width: 10, depth: 12, front: [[0, 12], [10, 0]], back: [[0, 12], [10, 0]], round: false,
  },
  // The bead of Guus is only 8 mm deep, so on the back the shape is smaller and stays on the bead.
  kussen: {
    name: "Kussenprofiel", text: "Het hout loopt met een zachte bolling af naar het glas.", size: "26 mm breed, 9 mm diep, achter 12 x 4 mm",
    width: 26, depth: 9, front: pillow(9, 26), back: [...pillow(4, 12), [26, 0]], round: true,
  },
};

/** x0, z0, x1, z1 */
type Box = [number, number, number, number];
/** Opening in the frame of a leaf; `arch` = with a half round top. */
export type Hole = { r: Box; arch?: boolean };

const EPS = 1e-6;
/** The openings between full-depth parts of a leaf: every closed area they leave free. */
export function holesBetween(parts: Box[]): Hole[] {
  const line = (a: number, b: number) => [...new Set(parts.flatMap((p) => [p[a], p[b]]))].sort((x, y) => x - y).filter((v, i, l) => !i || v - l[i - 1] > EPS);
  const xs = line(0, 2), zs = line(1, 3), nx = xs.length - 1, nz = zs.length - 1, seen = new Set<number>(), out: Hole[] = [];
  const free = (i: number, k: number) => {
    const x = (xs[i] + xs[i + 1]) / 2, z = (zs[k] + zs[k + 1]) / 2;
    return !parts.some((p) => p[0] < x && x < p[2] && p[1] < z && z < p[3]);
  };
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      if (seen.has(i * nz + k) || !free(i, k)) continue;
      const todo: P[] = [[i, k]], r: Box = [Infinity, Infinity, -Infinity, -Infinity];
      seen.add(i * nz + k);
      while (todo.length) {
        const [a, b] = todo.pop()!;
        r[0] = Math.min(r[0], xs[a]); r[1] = Math.min(r[1], zs[b]); r[2] = Math.max(r[2], xs[a + 1]); r[3] = Math.max(r[3], zs[b + 1]);
        for (const [c, e] of [[a - 1, b], [a + 1, b], [a, b - 1], [a, b + 1]])
          if (c >= 0 && e >= 0 && c < nx && e < nz && !seen.has(c * nz + e) && free(c, e)) { seen.add(c * nz + e); todo.push([c, e]); }
      }
      out.push({ r });
    }
  return out;
}

/** Outline of an opening, counter-clockwise from the bottom left, moved `t` outwards with mitred corners. */
export function holeOutline({ r: [a, b, c, d], arch }: Hole, t = 0, n = 48): P[] {
  if (!arch) return [[a - t, b - t], [c + t, b - t], [c + t, d + t], [a - t, d + t]];
  const cx = (a + c) / 2, q = (c - a) / 2, cz = d - q;
  return [[a - t, b - t], [c + t, b - t], ...Array.from({ length: n + 1 }, (_, i): P => { const w = (Math.PI * i) / n; return [cx + (q + t) * Math.cos(w), cz + (q + t) * Math.sin(w)]; })];
}

/** Left and right edge (or, `flat`, lower and upper edge) of the opening on one line, moved `t` outwards. */
function spanOf(h: Hole, at: number, t: number, flat: boolean): P | null {
  const [a, b, c, d] = h.r, q = (c - a) / 2, cx = (a + c) / 2, cz = d - q;
  if (!flat) {
    if (at < b - t - EPS || at > d + t + EPS) return null;
    const w = !h.arch || at <= cz ? q + t : Math.sqrt(Math.max(0, (q + t) ** 2 - (at - cz) ** 2));
    return [cx - w, cx + w];
  }
  if (at < a - t - EPS || at > c + t + EPS) return null;
  return [b - t, h.arch ? cz + Math.sqrt(Math.max(0, (q + t) ** 2 - (at - cx) ** 2)) : d + t];
}

/** What is left of the face of a straight part when the moulding of width `t` is taken off along the openings beside it; between `other.z` it is `other.w` wide instead. */
export function faceOf(part: Box, dir: "v" | "h", holes: Hole[], t: number, other?: { z: P; w: number }): P[] {
  const flat = dir === "h", [p0, p1, l0, l1] = flat ? [part[1], part[3], part[0], part[2]] : [part[0], part[2], part[1], part[3]];
  const near = holes.filter(({ r }) => (flat ? r[1] < p1 + t && r[3] > p0 - t : r[0] < p1 + t && r[2] > p0 - t));
  const at = new Set([l0, l1]);
  for (const h of near) {
    const [a, b] = flat ? [h.r[0], h.r[2]] : [h.r[1], h.r[3]];
    for (const e of [a - t, b + t]) for (const v of [e - 2 * EPS, e + 2 * EPS]) if (v > l0 && v < l1) at.add(v);
    if (h.arch) for (let i = 0; i <= 64; i++) { const v = a - t + ((b - a + 2 * t) * i) / 64; if (v > l0 && v < l1) at.add(v); }
  }
  if (other) for (const e of other.z) at.add(e - 2 * EPS).add(e + 2 * EPS);
  const mid = (p0 + p1) / 2, low: P[] = [], high: P[] = [];
  for (const v of [...at].sort((a, b) => a - b)) {
    let u0 = p0, u1 = p1;
    for (const h of near) {
      const s = spanOf(h, v, other && v > other.z[0] && v < other.z[1] ? other.w : t, flat);
      if (!s) continue;
      if (s[0] + s[1] < 2 * mid) u0 = Math.max(u0, s[1]);
      else u1 = Math.min(u1, s[0]);
    }
    low.push(flat ? [v, u0] : [u0, v]);
    high.push(flat ? [v, u1] : [u1, v]);
  }
  const loop = flat ? [...low, ...high.reverse()] : [...high, ...low.reverse()];
  return loop.filter((p, i) => {
    const a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length];
    return !((Math.abs(a[0] - p[0]) < EPS && Math.abs(b[0] - p[0]) < EPS) || (Math.abs(a[1] - p[1]) < EPS && Math.abs(b[1] - p[1]) < EPS));
  });
}

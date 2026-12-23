import * as THREE from "three";
import type { GrainId, PatternId } from "@/data/configurator";
import type { FinishMaps, OakFinish, SteelFinish } from "@/data/finishes";
import { coatingRelief, oakColor, oakRelief, oakStructure } from "@/components/configurator/finish-textures";

/**
 * Physically based materials for the finish catalogue (data/finishes.ts).
 * Texture coordinates of the door are in metres, with v along the height.
 */

type Maps = { map: THREE.Texture | null; normalMap: THREE.Texture | null; roughnessMap: THREE.Texture | null };
/** The materials of one finish, with the textures only that finish uses. */
type Entry = { materials: Map<string, THREE.MeshStandardMaterial>; own: Maps | null };
/** Colours kept ready; older ones are released, so trying every finish does not fill up the graphics memory. */
const KEEP = 4;

export class FinishMaterials {
  /** Relief of the oak patterns and the coatings, the same for every colour. */
  private relief = new Map<string, Maps>();
  private made = new Map<string, Entry>();
  private lying = new Map<THREE.Texture, THREE.Texture>();

  /** See expose(). */
  private level = 1;

  /** `loaded` is called when an image from the catalogue has arrived. */
  constructor(private anisotropy: number, private loaded: () => void) {}

  /**
   * The light in a room makes everything brighter than it was measured. With
   * the right level for that light, a door shows the colour of its sample.
   */
  expose(level: number) {
    this.level = level;
    this.made.forEach((e) => e.materials.forEach((m) => this.lit(m)));
  }
  private lit(m: THREE.MeshStandardMaterial) {
    m.color.set(m.userData.color).multiplyScalar(this.level);
    return m;
  }

  private setup(t: THREE.Texture, size: [number, number], color = false) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = this.anisotropy;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(1 / size[0], 1 / size[1]);
    return t;
  }

  /** The same picture with the grain along x instead of along y. */
  private turned(t: THREE.Texture | null) {
    if (!t) return null;
    if (this.lying.has(t)) return this.lying.get(t)!;
    const c = t.clone(), [w, h] = [1 / t.repeat.x, 1 / t.repeat.y];
    c.matrixAutoUpdate = false;
    c.matrix.set(0, -1 / w, 0, 1 / h, 0, 0, 0, 0, 1);
    this.lying.set(t, c);
    return c;
  }

  private files(m: FinishMaps): Maps {
    const arrived = (t: THREE.Texture) => {
      const c = this.lying.get(t);
      if (c) c.needsUpdate = true;
      this.loaded();
    };
    const load = (src?: string, color = false) => (src ? this.setup(new THREE.TextureLoader().load(src, arrived), m.size, color) : null);
    return { map: load(m.color, true), normalMap: load(m.normal), roughnessMap: load(m.roughness) };
  }

  private shared(key: string, make: () => { normal: HTMLCanvasElement; rough: HTMLCanvasElement; size: [number, number] }): Maps {
    if (!this.relief.has(key)) {
      const { normal, rough, size } = make(), one = (c: HTMLCanvasElement) => this.setup(new THREE.CanvasTexture(c), size);
      this.relief.set(key, { map: null, normalMap: one(normal), roughnessMap: one(rough) });
    }
    return this.relief.get(key)!;
  }

  /** Materials of one finish; the longest unused finish makes room for a new one. */
  private entry(key: string) {
    const e: Entry = this.made.get(key) ?? { materials: new Map(), own: null };
    this.made.delete(key);
    this.made.set(key, e);
    for (const [k, old] of this.made) {
      if (this.made.size <= KEEP) break;
      this.release(old);
      this.made.delete(k);
    }
    return e;
  }
  private release(e: Entry) {
    e.materials.forEach((m) => m.dispose());
    if (e.own) this.drop(e.own);
  }
  private drop(maps: Maps) {
    for (const t of Object.values(maps)) {
      if (!t) continue;
      this.lying.get(t)?.dispose();
      this.lying.delete(t);
      t.dispose();
    }
  }

  /** `bump`: grooves milled into the door (Reliëf); they replace the relief of the pores. */
  oak(f: OakFinish, o: { pattern: PatternId; grain: GrainId; bump: THREE.Texture | null }): THREE.MeshStandardMaterial {
    const e = this.entry(`${f.id}/${o.pattern}`), key = `${o.grain}/${o.bump?.uuid ?? ""}`, done = e.materials.get(key);
    if (done) return done;
    const s = oakStructure(f.maps ? "recht" : o.pattern);
    e.own ??= f.maps ? this.files(f.maps) : { map: this.setup(new THREE.CanvasTexture(oakColor(f, s)), s.size, true), normalMap: null, roughnessMap: null };
    const maps = f.maps ? e.own : { ...this.shared(`oak/${o.pattern}`, () => ({ ...oakRelief(s), size: s.size })), map: e.own.map };
    const pick = (t: THREE.Texture | null) => (o.grain === "h" ? this.turned(t) : t);
    const m = new THREE.MeshStandardMaterial({
      map: pick(maps.map), normalMap: o.bump ? null : pick(maps.normalMap), roughnessMap: pick(maps.roughnessMap),
      normalScale: new THREE.Vector2(f.relief, f.relief), bumpMap: o.bump, bumpScale: o.bump ? 3 : 0, roughness: f.roughness, metalness: 0, envMapIntensity: 0.6,
    });
    m.userData.color = "#ffffff";
    e.materials.set(key, m);
    return this.lit(m);
  }

  steel(f: SteelFinish): THREE.MeshStandardMaterial {
    const e = this.entry(f.id), done = e.materials.get("");
    if (done) return done;
    if (f.maps) e.own = this.files(f.maps);
    const maps = e.own ?? this.shared(`coating/${f.grain}`, () => coatingRelief(f.grain));
    const m = new THREE.MeshStandardMaterial({
      ...maps, normalScale: new THREE.Vector2(f.relief, f.relief), metalness: f.metalness, roughness: f.roughness,
    });
    m.userData.color = f.maps ? "#ffffff" : f.color;
    e.materials.set("", m);
    return this.lit(m);
  }

  dispose() {
    this.made.forEach((e) => this.release(e));
    this.relief.forEach((r) => this.drop(r));
  }
}

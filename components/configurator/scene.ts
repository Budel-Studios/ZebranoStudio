import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  archRing, byId, fitPhoto, getDesign, getPhotoRoom, GLASS, isArched, isStandardGrip, layout, lightRegions, METALS, ROOMS, RULES, SHEENS, SLIM_DIVIDER,
  type ConfigState, type GlassId, type PhotoRoom, type Region, type Room,
} from "@/data/configurator";
import {
  mottled, parquetCanvas, planksCanvas, reliefCanvas, tilesCanvas, woodCanvas, type RGB,
} from "@/components/configurator/textures";
import { FinishMaterials } from "@/components/configurator/finish-materials";
import { getFinish } from "@/data/finishes";
import { faceOf, type Hole, holeOutline, holesBetween, type ProfileId, PROFILES } from "@/lib/profiel";
import { BAR, barPins, leafGrip, VLEUGEL, VLEUGEL_ANGLE, VOUW, VOUW_GROOVE } from "@/lib/tekening/handles";

/**
 * The 3D view of the configurator (three.js). Framework-free: the React
 * component creates one ConfiguratorScene, calls update(state) on every change
 * and setOpen() for the open/close animation. Renders on demand only.
 *
 * Units are metres. The door wall is the plane z = 0, the visitor's room is
 * z > 0 (camera side), the room behind the door z < 0.
 */

const toRgb = (h: string): RGB => {
  const c = new THREE.Color(h);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
};

type Anim = (t: number) => void;

export class ConfiguratorScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.05, 80);
  private doorGroup = new THREE.Group();
  private roomGroup = new THREE.Group();
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private lamp: THREE.PointLight;
  private anim: Anim[] = [];
  private openT = 0;
  private openTarget = 0;
  private dirty = true;
  private raf = 0;
  private last = 0;
  private geoms: THREE.BufferGeometry[] = [];
  private tex = new Map<string, THREE.Texture>();
  private mats = new Map<string, THREE.Material>();
  /** Oak oils and powder coatings, see data/finishes.ts. */
  private finishes: FinishMaterials;
  private ro: ResizeObserver;
  private reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  private s: ConfigState | null = null;
  private bounds = { half: 3, wallH: 2.8, depth: 6 };
  private view = { az: 0.4, pol: 0.09, dist: 5, tx: 0.35, ty: 1.2, zoom: 1 };
  private drag: { x: number; y: number } | null = null;
  /** Set when the door is shown in a photo: fixed camera, transparent background. */
  private photo: PhotoRoom | null = null;
  private catcher: THREE.Mesh;
  private catcherIn: THREE.Mesh;

  constructor(private host: HTMLElement, private canvas: HTMLCanvasElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setClearColor(0xf2f0ea);

    this.finishes = new FinishMaterials(r.capabilities.getMaxAnisotropy(), () => (this.dirty = true));

    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();

    this.hemi = new THREE.HemisphereLight(0xfff7ec, 0x8c7a66, 1.2);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -4, near: 0.5, far: 24 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 4;
    this.lamp = new THREE.PointLight(0xffcf96, 0, 0, 2);
    // Shadow catcher for photo mode: only the door's shadow is drawn on the photo's floor.
    // Two planes: the floor in front of the wall, and the floor seen through the opening (scaled per photo).
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.2 });
    this.catcher = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), shadowMat);
    this.catcher.rotation.x = -Math.PI / 2;
    this.catcher.position.set(0, 0.001, 2);
    this.catcherIn = new THREE.Mesh(new THREE.PlaneGeometry(1, 3), shadowMat);
    this.catcherIn.rotation.x = -Math.PI / 2;
    this.catcherIn.position.set(0, 0.001, -1.5);
    for (const c of [this.catcher, this.catcherIn]) {
      c.receiveShadow = true;
      c.visible = false;
    }
    this.scene.add(this.hemi, this.sun, this.sun.target, this.lamp, this.roomGroup, this.doorGroup, this.catcher, this.catcherIn);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.bindOrbit();
    this.raf = requestAnimationFrame(this.loop);
  }

  /* ---------------- public API ---------------- */

  update(s: ConfigState) {
    const prev = this.s;
    this.s = s;
    const p = getPhotoRoom(s.room);
    this.photo = p && !p.cam ? fitPhoto(p, s.width, s.height) : p;
    this.build();
    // Re-frame only when the size of the scene changed, so a material change keeps the view.
    if (!prev || prev.width !== s.width || prev.height !== s.height || prev.exec !== s.exec || prev.mount !== s.mount || prev.room !== s.room) this.frame();
    this.dirty = true;
  }

  setOpen(open: boolean) {
    this.openTarget = open ? 1 : 0;
  }

  resetView() {
    Object.assign(this.view, { az: 0.4, pol: 0.09, zoom: 1 });
    this.dirty = true;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.clear();
    this.tex.forEach((t) => t.dispose());
    this.mats.forEach((m) => m.dispose());
    this.finishes.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }

  /* ---------------- render loop & camera ---------------- */

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    if (!this.photo) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    this.frame();
    this.dirty = true;
  }

  private frame() {
    if (!this.s) return;
    const W = this.s.width / 1000, H = this.s.height / 1000;
    const fitW = this.s.exec === "schuifdeur" ? W + layout(this.s).leafW / 1000 : W;
    // A divider stands against the left wall, see build().
    this.view.tx = this.s.exec === "roomdivider" ? this.dividerX(W) : 0.35;
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const a = this.camera.aspect;
    const byH = (Math.min(H, 2.8) * 1.85) / (2 * tan);
    const byW = (fitW * 1.9) / (2 * tan * a);
    this.view.ty = Math.min(H, 2.6) * 0.47;
    this.view.dist = Math.max(byH, byW, 2.6) + 0.2;
  }

  private roomHalf(reach: number) {
    return Math.max(3.6, reach + 2.5);
  }
  /** Centre of a free-standing divider that starts at the left wall. */
  private dividerX(W: number) {
    return -this.roomHalf(W / 2 + 0.25) + W / 2;
  }

  private loop = (ts: number) => {
    const dt = Math.min(0.05, (ts - this.last) / 1000 || 0);
    this.last = ts;
    if (this.openT !== this.openTarget) {
      this.openT = this.reduce ? this.openTarget : this.openT + (this.openTarget - this.openT) * Math.min(1, dt * 3.2);
      if (Math.abs(this.openT - this.openTarget) < 0.002) this.openT = this.openTarget;
      this.anim.forEach((f) => f(this.openT));
      this.dirty = true;
    }
    if (this.dirty && this.photo) {
      this.photoCamera(this.photo);
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
    } else if (this.dirty) {
      const v = this.view, b = this.bounds;
      const r = v.dist * v.zoom;
      const az = (room: number) => Math.asin(Math.max(0, Math.min(0.95, room / r)));
      v.az = Math.max(-az(b.half - 0.35 + v.tx), Math.min(az(b.half - 0.35 - v.tx), v.az));
      const maxPol = Math.asin(Math.min(0.9, Math.max(0.02, (b.wallH - 0.2 - v.ty) / r)));
      v.pol = Math.max(-0.04, Math.min(maxPol, v.pol));
      this.camera.position.set(v.tx + Math.sin(v.az) * Math.cos(v.pol) * r, v.ty + Math.sin(v.pol) * r, Math.cos(v.az) * Math.cos(v.pol) * r);
      this.camera.lookAt(v.tx, v.ty, 0);
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private bindOrbit() {
    const c = this.canvas;
    c.addEventListener("pointerdown", (e) => {
      this.drag = { x: e.clientX, y: e.clientY };
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener("pointermove", (e) => {
      if (!this.drag || this.photo) return;
      this.view.az -= (e.clientX - this.drag.x) * 0.005;
      if (e.pointerType === "mouse") this.view.pol += (e.clientY - this.drag.y) * 0.004;
      this.drag = { x: e.clientX, y: e.clientY };
      this.dirty = true;
    });
    const end = () => (this.drag = null);
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.addEventListener(
      "wheel",
      (e) => {
        if (this.photo) return;
        e.preventDefault();
        this.view.zoom = Math.max(0.45, Math.min(1.15, this.view.zoom * (1 + e.deltaY * 0.001)));
        this.dirty = true;
      },
      { passive: false },
    );
  }

  /* ---------------- photo mode ---------------- */

  /** Metres per image pixel on the wall plane (z = 0). */
  private photoScale(p: PhotoRoom) {
    return p.openH / (p.y1 - p.y0);
  }

  /**
   * Camera that sees the wall plane exactly as the photo does: looking straight
   * at the wall, principal point on the photo's vanishing point (view offset),
   * opening centred on x = 0 with its bottom on the floor (y = 0).
   */
  private photoCamera(p: PhotoRoom) {
    if (p.cam) {
      this.camera.clearViewOffset();
      this.camera.aspect = p.w / p.h;
      this.camera.fov = p.cam.fov;
      this.camera.position.set(...p.cam.pos);
      this.camera.lookAt(...p.cam.look);
      this.camera.updateProjectionMatrix();
      return;
    }
    const k = this.photoScale(p);
    const fpx = p.h / 2 / Math.tan((p.fov * Math.PI) / 360);
    const cx = -((p.x0 + p.x1) / 2 - p.vx) * k, cy = (p.y1 - p.vy) * k;
    const cam = this.camera;
    cam.position.set(cx, cy, fpx * k);
    cam.lookAt(cx, cy, 0);
    const fullW = 2 * Math.max(p.vx, p.w - p.vx), fullH = 2 * Math.max(p.vy, p.h - p.vy);
    cam.fov = (2 * Math.atan(fullH / 2 / fpx) * 180) / Math.PI;
    cam.setViewOffset(fullW, fullH, fullW / 2 - p.vx, fullH / 2 - p.vy, p.w, p.h);
    cam.updateProjectionMatrix();
  }

  private buildPhoto(p: PhotoRoom) {
    const s = this.s!;
    this.renderer.setClearColor(0x000000, 0);
    this.finishes.expose(0.5);
    this.catcher.visible = this.catcherIn.visible = true;
    const W = s.width / 1000, H = s.height / 1000;
    this.doorGroup.position.x = 0;
    this.catcherIn.scale.x = p.cam ? 10 : W;
    // In the wall: the leaf disappears where the opening ends.
    this.renderer.clippingPlanes =
      s.exec === "schuifdeur" && s.mount === "in"
        ? [new THREE.Plane(new THREE.Vector3(1, 0, 0), W / 2), new THREE.Plane(new THREE.Vector3(-1, 0, 0), W / 2)]
        : [];
    if (p.cam) {
      // The render has a ceiling at a fixed height; the divider always reaches it, in its own proportions.
      this.buildDoor(() => {}, (W * p.openH) / H, p.openH, true);
      this.doorGroup.position.x = (W * p.openH) / H / 2;
    } else this.buildDoor(() => {}, W, H, true);
    const back = p.light === "tegenlicht";
    this.hemi.color.set(0xfffaf2);
    this.hemi.groundColor.set(0xb8ab98);
    this.hemi.intensity = 1.5;
    this.sun.color.set(0xfff4e6);
    // High and from the front: short shadows that fall into the opening, not across the photo's walls.
    this.sun.intensity = back ? 1.7 : 2.1;
    this.sun.position.set(back ? -0.8 : -1.6, 5, 3.2);
    this.sun.target.position.set(0, 0, 0.5);
    this.lamp.intensity = 0;
    this.scene.environmentIntensity = 0.7;
    this.anim.forEach((f) => f(this.openT));
  }

  /* ---------------- materials ---------------- */

  private texture(key: string, make: () => HTMLCanvasElement | null, repeat = 1, color = true) {
    if (!this.tex.has(key)) {
      const c = make();
      if (!c) return null;
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      t.repeat.set(repeat, repeat);
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      this.tex.set(key, t);
    }
    return this.tex.get(key)!;
  }

  private mat<T extends THREE.Material>(key: string, make: () => T): T {
    if (!this.mats.has(key)) this.mats.set(key, make());
    return this.mats.get(key) as T;
  }

  private wood(rail = false) {
    const s = this.s!;
    const o = { species: s.species, finish: s.finish, pattern: s.pattern, grain: rail ? ("h" as const) : s.grain };
    const f = getFinish(s.finish);
    if (f.kind === "oak") return this.finishes.oak(f, { pattern: s.pattern, grain: o.grain, bump: this.groove() });
    const k = JSON.stringify(o);
    return this.mat(`wood${k}${s.relief}${s.sheen}`, () => {
      const bump = this.groove();
      return new THREE.MeshStandardMaterial({
        map: this.texture(`wood${k}`, () => woodCanvas(1024, 1, o)),
        bumpMap: bump,
        bumpScale: bump ? 1.2 : 0,
        roughness: byId(SHEENS, s.sheen).rough,
        envMapIntensity: 0.6,
      });
    });
  }

  /** Milled grooves (Reliëf), if chosen. */
  private groove() {
    const { relief, grain } = this.s!;
    return relief !== "geen" ? this.texture(`relief${relief}${grain}`, () => reliefCanvas(relief, grain), 1, false) : null;
  }

  /** The steel of a steel design in its coating; in a wooden door the fittings. */
  private metal() {
    const f = getFinish(this.s!.finish);
    if (f.kind === "steel") return this.finishes.steel(f);
    const m = byId(METALS, this.s!.metal);
    return this.mat(`metal${m.id}`, () => new THREE.MeshStandardMaterial({ color: m.c, metalness: m.m, roughness: m.r }));
  }

  private glass(id: GlassId = this.s!.glass, across = false) {
    const g = byId(GLASS, id), dir = across ? "h" : "v";
    return this.mat(`glass${g.id}${dir}`, () => {
      const bump = g.bump ? this.texture(`relief${g.bump}${dir}`, () => reliefCanvas(g.bump!, dir), 1, false) : null;
      return new THREE.MeshPhysicalMaterial({
        color: g.c, transparent: true, opacity: g.o, roughness: g.r, metalness: 0, ior: 1.5, clearcoat: 0.4,
        depthWrite: false, bumpMap: bump, bumpScale: bump ? 2 : 0, envMapIntensity: 1.4,
      });
    });
  }

  private plain(color: string, rough = 0.9, metal = 0) {
    return this.mat(`plain${color}${rough}${metal}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  }

  private slot() {
    return this.plain("#151311", 0.9);
  }

  /* ---------------- geometry helpers ---------------- */

  private track<G extends THREE.BufferGeometry>(g: G): G {
    this.geoms.push(g);
    return g;
  }

  /** Box with UVs in metres (optionally offset), so tiling textures keep their real scale. */
  private box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, offset: [number, number] | null = [0, 0]) {
    const uv = offset ?? [0, 0];
    const g = this.track(new THREE.BoxGeometry(w, h, d));
    const a = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const f = Math.floor(i / 4);
      const sx = f < 2 ? d : w, sy = f === 2 || f === 3 ? d : h;
      a.setXY(i, (a.getX(i) - 0.5) * sx + 0.5 + uv[0], (a.getY(i) - 0.5) * sy + 0.5 + uv[1]);
    }
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  /** Shaped part from its outline (metres), with the grain turned by `turn` degrees from vertical. */
  private extrude(path: Array<[number, number]>, d: number, m: THREE.Material, z: number, turn = 0) {
    const g = this.track(new THREE.ExtrudeGeometry(new THREE.Shape(path.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false }));
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv as THREE.BufferAttribute, a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * c + p.getY(i) * s, v = p.getY(i) * c - p.getX(i) * s;
      uv.setXY(i, Math.abs(n.getZ(i)) > 0.5 ? u : p.getZ(i), v);
    }
    const mesh = new THREE.Mesh(g, m);
    mesh.position.z = z - d / 2;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  private cyl(rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 32) {
    const g = this.track(new THREE.CylinderGeometry(rt, rb, h, seg));
    if (getFinish(this.s!.finish).kind !== "tint") {
      // The finishes of the catalogue have their real scale here as well.
      const uv = g.attributes.uv as THREE.BufferAttribute, round = 2 * Math.PI * rt;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * round, uv.getY(i) * h);
    }
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  private clear() {
    for (const g of [this.doorGroup, this.roomGroup]) while (g.children.length) g.remove(g.children[0]);
    this.geoms.splice(0).forEach((g) => g.dispose());
    if (this.mats.size > 60) {
      this.mats.forEach((m) => m.dispose());
      this.mats.clear();
    }
  }

  /* ---------------- door ---------------- */

  /** One leaf: x 0..w, y 0..h, centred on z = 0, handle on the right. */
  private leaf(w: number, h: number, opts: { uo?: number; handle?: boolean; regions?: Region[] } = {}) {
    const d = getDesign(this.s!.design), T = d.leafT, g = new THREE.Group();
    const all = opts.regions ?? d.regions(w, h, this.s!.exec, isArched(this.s!)), moulded = d.slim?.profile ? this.moulding(g, all, w, h, d.slim.profile, opts.handle !== false, opts.uo ?? 0) : null;
    for (const r of all) {
      if (moulded?.has(r)) continue;
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      if (r.k === "wood" && r.path) g.add(this.extrude(r.path, r.t ?? T, this.wood(), 0, r.turn));
      else if (r.k === "wood") g.add(this.box(r.w, r.h, r.t ?? T, this.wood(r.rail), cx, cy, 0, [cx - w / 2 + (opts.uo ?? 0), cy - h / 2]));
      else if (r.k === "metal") g.add(this.box(r.w, r.h, T, this.metal(), cx, cy, 0, null));
      else if (r.k === "inlay") g.add(this.box(r.w, r.h, T + 0.002, this.metal(), cx, cy, 0, null));
      else if (r.k === "rod") g.add(this.cyl(r.w / 2, r.w / 2, r.h + (d.slim?.profile ? 0.02 : 0), this.wood(), cx, cy, T / 2 - 0.003 - r.w / 2, 24)); // the ends follow the moulding
      else {
        const own = !d.slim?.mixed || this.s!.glass === "mix";
        const gm = this.glass(own ? r.glass : undefined, own && r.across), z = d.slim ? T / 2 - d.slim.glassY : 0;
        const m = r.path ? this.extrude(r.path, 0.01, gm, z) : this.box(r.w, r.h, 0.01, gm, cx, cy, z, [0, 0]);
        m.castShadow = false;
        m.renderOrder = 2;
        g.add(m);
        if (d.hasWood && !d.slim) {
          const b = 0.012;
          for (const [x, y, bw, bh] of [[r.x, r.y, r.w, b], [r.x, r.y + r.h - b, r.w, b], [r.x, r.y, b, r.h], [r.x + r.w - b, r.y, b, r.h]])
            g.add(this.box(bw, bh, 0.02, this.metal(), x + bw / 2, y + bh / 2, 0, null));
        }
      }
    }
    if (opts.handle !== false) this.handle(g, w, h, T);
    return g;
  }

  /**
   * The frame of a leaf with its moulded edge around the glass (lib/profiel.ts):
   * flat faces that stop at the moulding, and the moulding itself, mitred in the
   * corners. Returns the regions it has drawn.
   */
  private moulding(g: THREE.Group, regions: Region[], w: number, h: number, id: ProfileId, handled: boolean, uo: number): Set<Region> {
    const s = this.s!, T = 0.054, prof = PROFILES[id], t = prof.width;
    const frame = regions.filter((r) => r.k === "wood" && !r.t && !r.loose), round = frame.some((r) => r.path);
    const mm = (r: Region): [number, number, number, number] => [r.x * 1000, r.y * 1000, (r.x + r.w) * 1000, (r.y + r.h) * 1000];
    const glass = regions.find((r) => r.k === "glass" && r.path);
    const holes: Hole[] = round && glass ? [{ r: mm(glass), arch: true }] : holesBetween(frame.map(mm));
    // Where the Vouw sits, its finger groove replaces the moulding of the closing stile.
    const edge = w * 1000, side = edge - 42, span = handled && s.handle === "vouw" && isStandardGrip(s) ? leafGrip(h * 1000, s.gripSize, s.gripPos) : null;
    const flat: [number, number] | null = span && [Math.max(VOUW_GROOVE.end, span[0] + VOUW_GROOVE.inset), Math.min(h * 1000 - VOUW_GROOVE.end, span[1] - VOUW_GROOVE.inset)];
    for (const r of frame) {
      if (r.path) {
        // Curved pieces: every point on the inner arc moves outwards with the moulding.
        const { r: [a, , c, e] } = holes[0], q = (c - a) / 2, cx = (a + c) / 2, cy = e - q;
        const path = r.path.map(([x, y]): [number, number] => {
          const dx = x * 1000 - cx, dy = y * 1000 - cy, l = Math.hypot(dx, dy);
          return Math.abs(l - q) < 0.5 ? [(cx + (dx * (q + t)) / l) / 1000, (cy + (dy * (q + t)) / l) / 1000] : [x, y];
        });
        g.add(this.extrude(path, T, this.wood(), 0, r.turn));
        continue;
      }
      const stile = Math.abs(r.x + r.w - w) < 1e-6 && !r.rail, face = faceOf(mm(r), r.rail ? "h" : "v", holes, t, stile && flat ? { z: flat, w: 14 } : undefined);
      const m = this.extrude(face.map(([x, y]): [number, number] => [x / 1000, y / 1000]), T, this.wood(r.rail), 0), uv = m.geometry.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + uo);
      g.add(m);
    }
    if (flat) {
      // Bottom of the groove; the back has the same groove on a pivot door only.
      const back = s.exec === "taatsdeur" ? VOUW_GROOVE.depth : 0, deep = 54 - VOUW_GROOVE.depth - back;
      g.add(this.box(0.014, (flat[1] - flat[0]) / 1000, deep / 1000, this.wood(), (side + 7) / 1000, (flat[0] + flat[1]) / 2000, (back - VOUW_GROOVE.depth) / 2000, [uo, 0]));
    }
    // Front, inside and back of the moulding, as (t, depth).
    const line: Array<[number, number]> = [...[...prof.front].reverse(), ...prof.back.map(([q, y]): [number, number] => [q, 54 - y])];
    const pos: number[] = [], uvs: number[] = [], normals: number[] = [];
    const tri = (...p: Array<[THREE.Vector3, THREE.Vector3, number, number]>) => {
      const [a, b, c] = p.map((q) => q[0]);
      if (b.clone().sub(a).cross(c.clone().sub(a)).dot(p[0][1]) < 0) p.reverse();
      for (const [v, n, u, w] of p) { pos.push(v.x, v.y, v.z); normals.push(n.x, n.y, n.z); uvs.push(u, w); }
    };
    for (const hole of holes) {
      const rings = line.map(([q]) => holeOutline(hole, q)), n = rings[0].length;
      let run = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, inner = rings[line.findIndex(([q]) => q === 0)], [ax, ay] = inner[i], [bx, by] = inner[j], len = Math.hypot(bx - ax, by - ay);
        if (len < 0.01) continue;
        const ux = (bx - ax) / len, uy = (by - ay) / len;
        const closing = flat && Math.abs(ax - side) < 0.5 && Math.abs(bx - side) < 0.5;
        // Pieces along this side: whole, or below and above the groove of the Vouw.
        const pieces: Array<[number | null, number | null]> = closing ? [[null, flat![0]], [flat![1], null]] : [[null, null]];
        for (const [from, to] of pieces) {
          const end = (k: number, first: boolean) => { const [x, y] = first ? rings[k][i] : rings[k][j], cut = first ? from : to; return new THREE.Vector3(x / 1000, (cut ?? y) / 1000, (27 - line[k][1]) / 1000); };
          // Normal of each stretch of the profile: out of the wood, towards the glass or the viewer.
          const facet = (k: number) => { const [q0, y0] = line[k], [q1, y1] = line[k + 1], l = Math.hypot(q1 - q0, y1 - y0) || 1, a = (y1 - y0) / l, b = -(q1 - q0) / l; return new THREE.Vector3(-uy * a, ux * a, b); };
          const along = (v: THREE.Vector3) => v.x * ux + v.y * uy + run;
          let across = 0;
          for (let k = 0; k + 1 < line.length; k++) {
            const f = facet(k), smooth = prof.round && k !== prof.front.length - 1;
            const n0 = smooth && k > 0 && k !== prof.front.length ? f.clone().add(facet(k - 1)).normalize() : f, n1 = smooth && k + 2 < line.length && k + 1 !== prof.front.length - 1 ? f.clone().add(facet(k + 1)).normalize() : f;
            const [a, b, c, e] = [end(k, true), end(k, false), end(k + 1, true), end(k + 1, false)], next = across + Math.hypot(line[k + 1][0] - line[k][0], line[k + 1][1] - line[k][1]) / 1000;
            tri([a, n0, across, along(a)], [c, n1, next, along(c)], [b, n0, across, along(b)], [b, n0, across, along(b)], [c, n1, next, along(c)], [e, n1, next, along(e)]);
            across = next;
          }
          for (const first of [true, false]) {
            if ((first ? from : to) === null) continue;
            const c = line.map((_, k) => end(k, first)), up = new THREE.Vector3(0, first ? -uy : uy, 0);
            for (let k = 1; k + 1 < c.length; k++) { const list = [c[0], c[k], c[k + 1]]; tri(...list.map((v): [THREE.Vector3, THREE.Vector3, number, number] => [v, up, v.x, v.z])); }
          }
        }
        run += len / 1000;
      }
    }
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    const mesh = new THREE.Mesh(geo, this.wood());
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return new Set(frame);
  }

  /** Upright bar from its cross-section in metres (x, depth towards the viewer), from y0 to y1. */
  private prism(shape: Array<[number, number]>, y0: number, y1: number, m: THREE.Material) {
    const g = this.track(new THREE.ExtrudeGeometry(new THREE.Shape(shape.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false }));
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + p.getZ(i), p.getY(i));
    const mesh = new THREE.Mesh(g, m);
    mesh.position.y = y0;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  /** The standard wooden grips, with the same shapes as the drawings. A hinged or sliding door has a flat cup behind, so nothing stands out there. */
  private standardGrip(g: THREE.Group, w: number, h: number) {
    const s = this.s!, [a, b] = leafGrip(h * 1000, s.gripSize, s.gripPos).map((v) => v / 1000), wood = this.wood();
    for (const back of s.exec === "taatsdeur" ? [false, true] : [false]) {
      const at = ([x, y]: [number, number]): [number, number] => [w - x / 1000, ((back ? -1 : 1) * (27 - y)) / 1000];
      if (s.handle !== "rondstaaf") {
        if (s.handle === "vleugel") g.add(this.prism(VLEUGEL_ANGLE.map(at), a + 0.01, b - 0.01, this.plain("#3a332c", 0.5, 0.6)));
        g.add(this.prism((s.handle === "vleugel" ? VLEUGEL : VOUW).map(at), a, b, wood));
        continue;
      }
      const [x, z] = at([BAR.x, BAR.y]);
      g.add(this.cyl(BAR.r / 1000, BAR.r / 1000, b - a, wood, x, (a + b) / 2, z, 40));
      for (const q of barPins((b - a) * 1000)) {
        const pin = this.cyl(BAR.spacer / 1000, BAR.spacer / 1000, 0.045, wood, x, a + (q + (back ? 30 : 0)) / 1000, (back ? -1 : 1) * 0.0475, 24);
        pin.rotation.x = Math.PI / 2;
        g.add(pin);
      }
    }
  }

  private handle(g: THREE.Group, w: number, h: number, T: number) {
    const s = this.s!, d = getDesign(s.design), M = this.metal();
    const hy = Math.min(1.05, h * 0.45), hx = w - (d.hasWood ? 0.075 : 0.065);
    if (isStandardGrip(s)) { this.standardGrip(g, w, h); return; }
    if (s.handle === "greepvlak") return; // part of the leaf itself, see regions()
    if (s.handle === "houtgreep") {
      // Solid wood grip on the 42 mm stile, with a finger groove towards the glass.
      const [gy, len] = d.slim?.grip ?? [hy, 0.36], L = d.slim?.longGrip ? len : Math.min(len, h * 0.35), cy = Math.min(gy, h * 0.5);
      for (const side of [1, -1]) {
        g.add(this.box(0.034, L, 0.02, this.wood(), w - 0.034, cy, side * (T / 2 + 0.03)));
        g.add(this.box(0.021, L, 0.02, this.wood(), w - 0.0275, cy, side * (T / 2 + 0.01)));
      }
    } else if (s.handle === "greeplijst") {
      const L = Math.min(0.7, h * 0.3), cy = hy + L * 0.2;
      for (const side of [1, -1]) {
        g.add(this.box(0.018, L, 0.018, M, hx, cy, side * (T / 2 + 0.034), null));
        for (const y of [cy - L / 2 + 0.06, cy + L / 2 - 0.06]) g.add(this.box(0.01, 0.01, 0.034, M, hx, y, side * (T / 2 + 0.017), null));
      }
    } else if (s.handle === "knop") {
      for (const side of [1, -1]) {
        const k = this.cyl(0.027, 0.027, 0.016, M, hx, hy, side * (T / 2 + 0.045), 40);
        k.rotation.x = Math.PI / 2;
        const st = this.cyl(0.008, 0.008, 0.04, M, hx, hy, side * (T / 2 + 0.02), 16);
        st.rotation.x = Math.PI / 2;
        g.add(k, st);
      }
    } else if (s.handle === "ingefreesd") {
      g.add(this.box(0.022, 0.24, T + 0.003, this.slot(), w - 0.05, hy, 0, null));
    } else {
      g.add(this.box(0.036, 0.17, T + 0.003, M, hx, hy, 0, null), this.box(0.024, 0.15, T + 0.005, this.slot(), hx, hy, 0, null));
    }
  }

  /** Visible frame around the opening; nearly nothing for a flush or frameless door. */
  private frameWidth() {
    const s = this.s!;
    if (s.frame === "wandvlak" || s.frame === "geen") return 0.004;
    return getDesign(s.design).slim?.frame ?? 0.04;
  }

  /**
   * W × H is the opening in the wall (for a divider its total size). layout()
   * divides it into the leaf, the side lights and the top light.
   */
  private buildDoor(wall: (openW: number, openH: number, arched?: boolean) => void, W: number, H: number, inPhoto = false) {
    const s = this.s!, d = getDesign(s.design), T = d.leafT, M = this.metal();
    const G = this.doorGroup, R = this.roomGroup;
    const mirror = (o: THREE.Object3D) => (o.scale.x = -1);
    const q = layout(s), lw = q.leafW / 1000, lh = q.leafH / 1000, left = q.left / 1000, right = q.right / 1000, up = q.top / 1000, seam = 0.004;
    /** Side lights from x0 (width across) and the top light over the full width, standing on y0. */
    const lights = (x0: number, y0: number, across: number, h: number, z: number) => {
      const add = (kind: "zij" | "boven", x: number, y: number, w: number, ph: number, flip = false) => {
        const g = this.leaf(w, ph, { handle: false, regions: lightRegions(d, kind, w, ph, s.exec), uo: x });
        g.position.set(flip ? x + w : x, y, z);
        if (flip) mirror(g);
        G.add(g);
        if (kind === "zij" && y > 0.002) G.add(this.box(w, y, T - 0.012, d.hasWood ? this.wood(true) : M, x + w / 2, y / 2, z, [0, 0]));
      };
      if (left) add("zij", x0, y0, left - seam, h, true);
      if (right) add("zij", x0 + across - right + seam, y0, right - seam, h);
      if (up) add("boven", x0, y0 + h + seam, across, up - seam);
    };

    if (s.exec === "draaideur" || s.exec === "taatsdeur") {
      const fw = this.frameWidth(), framed = fw > 0.01, hinged = s.exec === "draaideur", bare = s.frame === "geen";
      // Around a frame there is 10 mm of fitting space, finished off in the wall.
      const play = bare ? 0 : 0.01, oW = W - 2 * play, oH = H - play;
      const arched = isArched(s);
      wall(oW, oH, arched);
      if (framed) {
        const steel = s.frame === "staal" || !d.hasWood, fm = steel ? M : this.wood(), fd = 0.16, uv = steel ? null : ([0, 0] as [number, number]);
        const iw = oW - 2 * fw, ih = oH - fw;
        // A stepped frame: the outer 20 mm stands 8 mm proud of the part next to the door.
        const jamb = (inner: number, width: number, depth: number) => {
          const w2 = iw / 2 + inner, top = ih + inner, rail = steel ? M : this.wood(!!d.slim);
          R.add(
            this.box(width, top + width, depth, fm, -w2 - width / 2, (top + width) / 2, 0, uv),
            this.box(width, top + width, depth, fm, w2 + width / 2, (top + width) / 2, 0, uv),
            this.box(2 * w2, width, depth, rail, 0, top + width / 2, 0, uv),
          );
        };
        // The same frame with a round top, see isArched().
        const round = (inner: number, width: number, depth: number) => {
          const r = iw / 2 + inner, y = oH - oW / 2;
          for (const x of [-r - width / 2, r + width / 2]) R.add(this.box(width, y, depth, fm, x, y / 2, 0, uv));
          for (const q of archRing(0, y, r, r + width)) R.add(this.extrude(q.path!, depth, fm, 0, q.turn));
        };
        const post = arched ? round : jamb;
        const step = (d.slim?.frame ?? 0) > 0.03 ? 0.018 : 0;
        if (step) post(0, step, fd - 0.016);
        post(step, fw - step, fd);
      }
      const across = lw + left + right, x0 = -across / 2, y0 = bare ? 0.011 : 0.008, xl = x0 + left;
      lights(x0, y0, across, lh, 0);
      const onLeft = (hinged ? s.hinge : s.pivot) === "links", piv = new THREE.Group(), leaf = this.leaf(lw, lh);
      leaf.position.y = y0;
      if (!onLeft) mirror(leaf);
      piv.add(leaf);
      if (hinged) {
        piv.position.set(onLeft ? xl : xl + lw, 0, T / 2);
        leaf.position.z = -T / 2;
        if (framed)
          for (const y of arched ? [0.22, (lh - lw / 2) / 2 + 0.1, lh - lw / 2 - 0.08] : [0.22, lh / 2 + 0.2, lh - 0.22]) R.add(this.cyl(0.008, 0.008, 0.11, M, onLeft ? xl - 0.002 : xl + lw + 0.002, y, T / 2 + 0.004, 16));
        this.anim.push((t) => (piv.rotation.y = (onLeft ? -1 : 1) * t * 1.5));
      } else {
        const a = RULES.taatsAs, off = d.slim ? 0.07 : Math.min(a.max, Math.max(a.min, lw * a.fractie));
        piv.position.set(onLeft ? xl + off : xl + lw - off, 0, 0);
        leaf.position.x = onLeft ? -off : off;
        for (const y of [0.003, y0 + lh + 0.002]) R.add(this.box(0.05, 0.006, 0.03, M, piv.position.x, y, 0, null));
        this.anim.push((t) => (piv.rotation.y = (onLeft ? -1 : 1) * t * Math.PI * 0.48));
      }
      G.add(piv);
    } else if (s.exec === "schuifdeur") {
      const inWall = s.mount === "in", front = inPhoto ? 0 : 0.07;
      wall(W, H);
      const z = inWall ? (inPhoto ? -0.07 : 0) : front + 0.03 + T / 2;
      // The part of the opening the leaf closes; in front of the wall it overlaps all round.
      const dw = W - left - right, dh = H - up, ov = (lw - dw) / 2, x0 = -W / 2 + left - ov, dir = s.slide === "links" ? -1 : 1;
      lights(-W / 2, 0, W, dh, inWall ? z : front - T / 2 - 0.004);
      const g = new THREE.Group(), leaf = this.leaf(lw, lh);
      leaf.position.y = 0.008;
      if (dir > 0) {
        mirror(leaf);
        leaf.position.x = lw;
      }
      g.add(leaf);
      g.position.set(x0, 0, z);
      if (!inWall && !d.slim) for (const x of [0.12, lw - 0.12]) g.add(this.box(0.03, 0.05, 0.016, M, x, lh + 0.032, 0, null));
      const dist = dw - 0.06 + (inWall ? 0.02 : 0);
      this.anim.push((t) => (g.position.x = x0 + dir * t * dist));
      G.add(g);
      if (!inWall) {
        const minX = dir < 0 ? x0 - dw : x0, maxX = dir < 0 ? x0 + lw : x0 + lw + dw, top = 0.008 + lh;
        // Slim designs: the rail runs behind a wooden cover of 93 × 88 mm.
        if (d.slim) R.add(this.box(maxX - minX + 0.048, 0.093, 0.088, this.wood(true), (minX + maxX) / 2, top + 0.0365, z + T / 2 + 0.024 - 0.044));
        else R.add(this.box(maxX - minX + 0.04, 0.045, 0.03, M, (minX + maxX) / 2, top + 0.049, z, null));
      }
    } else if (d.slim) {
      // Free-standing panels between floor and ceiling, no visible profiles.
      // In the photo everything scales along to its ceiling.
      const n = d.slim.screen ? 1 : s.panels, gap = SLIM_DIVIDER.gap * (inPhoto ? W / (s.width / 1000) : 1), pw = (W - (n - 1) * gap) / n;
      for (let i = 0; i < n; i++) {
        const leaf = this.leaf(pw, H, { handle: false, uo: i * 0.37 });
        leaf.position.x = -W / 2 + i * (pw + gap);
        if (d.slim.mixed && i % 2) {
          mirror(leaf);
          leaf.position.x += pw;
        }
        G.add(leaf);
      }
    } else {
      const n = s.panels, pw = W / n, pt = 0.035;
      const doorIdx = s.dDoor === "geen" ? -1 : s.dPos === "links" ? 0 : s.dPos === "rechts" ? n - 1 : Math.floor((n - 1) / 2);
      G.add(this.box(W + 0.02, pt, 0.06, M, 0, pt / 2, 0, null), this.box(W + 0.02, pt, 0.06, M, 0, H - pt / 2, 0, null));
      const ph = H - 2 * pt;
      for (let i = 0; i < n; i++) {
        const x0 = -W / 2 + i * pw;
        if (i === doorIdx) {
          const piv = new THREE.Group(), lw = pw - 0.006, off = Math.min(0.3, lw * 0.2);
          const leaf = this.leaf(lw, ph - 0.006, { uo: x0 + lw / 2 });
          piv.position.set(x0 + 0.003 + off, pt + 0.003, 0);
          leaf.position.x = -off;
          piv.add(leaf);
          this.anim.push((t) => (piv.rotation.y = -t * Math.PI * 0.48));
          G.add(piv);
        } else {
          const leaf = this.leaf(pw, ph, { handle: false, uo: x0 + pw / 2 });
          leaf.position.set(x0, pt, 0);
          G.add(leaf);
        }
        if (i > 0) G.add(this.box(0.02, ph, d.leafT + 0.006, M, x0, pt + ph / 2, 0, null));
      }
    }
  }

  /* ---------------- room ---------------- */

  private wallMat(room: Room) {
    return this.mat(`wall${room.id}`, () => {
      const base = toRgb(room.wall);
      const map = this.texture(`wall${room.id}`, () =>
        room.wallTex === "beton"
          ? mottled(1024, 2.4, base, { blot: 0.06, speck: 0.06, seed: 21, pores: true, lines: 1.2 })
          : mottled(1024, 2, base, { blot: 0.022, speck: 0.02, seed: 17 }),
      )!;
      map.repeat.set(room.wallTex === "beton" ? 1 / 2.4 : 0.5, room.wallTex === "beton" ? 1 / 2.4 : 0.5);
      return new THREE.MeshStandardMaterial({ map, roughness: room.wallTex === "beton" ? 0.8 : 0.95, envMapIntensity: 0.3 });
    });
  }

  private floorMat(room: Room) {
    return this.mat(`floor${room.id}`, () => {
      const base = room.floorRgb;
      const [canvasFn, meters] =
        room.floor === "planken" ? [() => planksCanvas(base), 2]
        : room.floor === "visgraat" ? [() => parquetCanvas(base), 2]
        : room.floor === "tegels" ? [() => tilesCanvas(base), 2.4]
        : [() => mottled(1024, 3, base, { blot: 0.1, speck: 0.06, seed: 33, pores: true }), 3];
      const map = this.texture(`floor${room.id}`, canvasFn as () => HTMLCanvasElement)!;
      map.repeat.set(1 / meters, 1 / meters);
      const polished = room.floor === "tegels" || room.floor === "beton";
      return new THREE.MeshStandardMaterial({ map, roughness: polished ? 0.45 : 0.62, envMapIntensity: polished ? 0.6 : 0.4 });
    });
  }

  private plane(w: number, h: number, m: THREE.Material) {
    const g = this.track(new THREE.PlaneGeometry(w, h));
    const a = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * w, a.getY(i) * h);
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    return mesh;
  }

  private build() {
    const s = this.s!;
    this.clear();
    this.anim = [];
    if (this.photo) return this.buildPhoto(this.photo);
    this.camera.clearViewOffset();
    this.camera.fov = 40;
    if (this.host.clientWidth && this.host.clientHeight) this.camera.aspect = this.host.clientWidth / this.host.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setClearColor(0xf2f0ea, 1);
    this.renderer.clippingPlanes = [];
    this.catcher.visible = this.catcherIn.visible = false;
    const room = byId(ROOMS, s.room);
    this.finishes.expose(room.light === "dag" ? 0.7 : 1);
    const W = s.width / 1000, H = s.height / 1000;
    const divider = s.exec === "roomdivider";
    // Free wall space next to the door (sliding leaves need their run) — furniture starts beyond `reach`.
    const reach = W / 2 + (s.exec === "schuifdeur" ? layout(s).leafW / 1000 + 0.1 : 0) + 0.25;
    const half = this.roomHalf(reach);
    this.doorGroup.position.x = divider ? this.dividerX(W) : 0;
    const wallH = divider ? H : Math.max(2.8, H + 0.4);
    const depth = Math.max(6.5, this.view.dist + 1.2), back = divider ? 4.2 : 3.2, wallT = 0.14;
    this.bounds = { half, wallH, depth };
    const R = this.roomGroup, wm = this.wallMat(room);

    // floor and ceiling over both rooms
    const floor = this.plane(half * 2, depth + back, this.floorMat(room));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, (depth - back) / 2);
    R.add(floor);
    const ceil = this.plane(half * 2, depth + back, this.plain("#f4f1ea", 0.95));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, wallH, (depth - back) / 2);
    R.add(ceil);

    // side walls, far wall of the room behind
    R.add(this.box(wallT, wallH, depth + back, wm, -half - wallT / 2, wallH / 2, (depth - back) / 2));
    R.add(this.box(wallT, wallH, depth + back, wm, half + wallT / 2, wallH / 2, (depth - back) / 2));
    R.add(this.box(half * 2, wallH, wallT, wm, 0, wallH / 2, -back - wallT / 2));

    const skirt = this.plain(room.id === "loft" ? "#2c2c2b" : "#f1ede5", 0.6);
    const skirting = (x: number, z: number, len: number, alongX: boolean) =>
      R.add(this.box(alongX ? len : 0.014, 0.075, alongX ? 0.014 : len, skirt, x, 0.0375, z, null));
    skirting(-half + 0.007, depth / 2, depth, false);
    skirting(half - 0.007, depth / 2, depth, false);

    // the door wall with its opening (not for a room divider: that stands free in the room)
    const wall = (openW: number, openH: number, arched = false) => {
      const l = half - openW / 2;
      R.add(this.box(l, wallH, wallT, wm, -openW / 2 - l / 2, wallH / 2, 0), this.box(l, wallH, wallT, wm, openW / 2 + l / 2, wallH / 2, 0));
      if (openH < wallH) R.add(this.box(openW, wallH - openH, wallT, wm, 0, openH + (wallH - openH) / 2, 0));
      if (arched) {
        // The two corners next to a round opening.
        const r = openW / 2, y = openH - r;
        for (const k of [-1, 1]) {
          const arc = Array.from({ length: 33 }, (_, i): [number, number] => { const a = (i * Math.PI) / 64; return [k * r * Math.cos(a), y + r * Math.sin(a)]; });
          R.add(this.extrude([[k * r, openH], ...arc], wallT, wm, 0));
        }
      }
      skirting(-openW / 2 - l / 2, wallT / 2 + 0.007, l, true);
      skirting(openW / 2 + l / 2, wallT / 2 + 0.007, l, true);
      if (room.wainscot) this.wainscot(openW, half);
    };
    if (divider && room.wainscot) this.wainscot(null, half);
    this.buildDoor(wall, W, H);
    this.window(room, half, wallH, depth);
    this.props(room, half, wallH, reach);
    this.light(room, half, wallH);
    this.anim.forEach((f) => f(this.openT));
  }

  /** Panelled lower wall (Landelijk): a rail at 1 m and raised panels below. */
  private wainscot(openW: number | null, half: number) {
    const R = this.roomGroup, m = this.plain("#ece6da", 0.7), z = 0.07;
    const run = (x0: number, x1: number, wall: "front" | "left" | "right") => {
      const L = x1 - x0;
      if (L < 0.4) return;
      const n = Math.max(1, Math.round(L / 0.7)), pw = L / n;
      for (let i = 0; i < n; i++) {
        const c = x0 + pw * (i + 0.5);
        const panel = this.box(pw - 0.12, 0.7, 0.012, m, 0, 0.5, 0, null);
        const pos = (o: THREE.Mesh, along: number, y: number, out: number) => {
          if (wall === "front") o.position.set(along, y, z + out);
          else {
            o.rotation.y = Math.PI / 2;
            o.position.set(wall === "left" ? -half + out : half - out, y, along);
          }
        };
        pos(panel, c, 0.5, 0.006);
        R.add(panel);
      }
      const rail = this.box(L, 0.05, 0.03, m, 0, 0, 0, null);
      if (wall === "front") rail.position.set((x0 + x1) / 2, 0.98, z + 0.015);
      else {
        rail.rotation.y = Math.PI / 2;
        rail.position.set(wall === "left" ? -half + 0.015 : half - 0.015, 0.98, (x0 + x1) / 2);
      }
      R.add(rail);
    };
    if (openW !== null) {
      run(-half, -openW / 2 - 0.15, "front");
      run(openW / 2 + 0.15, half, "front");
    }
    run(0.3, 1.5, "left");
    run(0.3, 5.5, "right");
  }

  private window(room: Room, half: number, wallH: number, depth: number) {
    const R = this.roomGroup, z0 = Math.min(2.2, depth * 0.35), w = 1.9, h = Math.min(2.1, wallH - 0.7), y0 = 0.55;
    const pane = this.plane(w, h, this.mat("windowlight", () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.45) })));
    pane.rotation.y = Math.PI / 2;
    pane.position.set(-half + 0.004, y0 + h / 2, z0 + w / 2);
    pane.receiveShadow = false;
    R.add(pane);
    const fm = room.id === "loft" ? this.plain("#1f1f1f", 0.5, 0.4) : this.plain("#f3efe8", 0.6);
    const bars: Array<[number, number, number, number]> = [
      [z0, y0, 0.06, h], [z0 + w - 0.06, y0, 0.06, h], [z0, y0, w, 0.06], [z0, y0 + h - 0.06, w, 0.06], [z0 + w / 2 - 0.025, y0, 0.05, h],
    ];
    if (room.id === "loft") for (let k = 1; k < 4; k++) bars.push([z0, y0 + (h * k) / 4 - 0.015, w, 0.03]);
    for (const [z, y, bw, bh] of bars) R.add(this.box(0.05, bh, bw, fm, -half + 0.025, y + bh / 2, z + bw / 2, null));
    R.add(this.box(0.18, 0.04, w + 0.1, this.plain("#e9e4da", 0.5), -half + 0.09, y0 - 0.02, z0 + w / 2, null));
  }

  private props(room: Room, half: number, wallH: number, reach: number) {
    const R = this.roomGroup;
    const fabric = (c: RGB, seed: number) =>
      this.mat(`fabric${c.join()}`, () => {
        const map = this.texture(`fabric${c.join()}`, () => mottled(512, 1, c, { blot: 0.06, speck: 0.12, seed }))!;
        return new THREE.MeshStandardMaterial({ map, roughness: 0.98 });
      });
    const oak = this.mat(`propwood${room.id}`, () => {
      const map = this.texture(`propwood${room.id}`, () => woodCanvas(512, 1, { species: room.id === "landelijk" ? "noten" : "eik", finish: "naturel", pattern: "recht", grain: "h" }))!;
      return new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
    });
    const black = this.plain("#1d1d1c", 0.5, 0.5);
    const cx = (reach + half) / 2; // centre of the free wall space right of the door

    for (const p of room.props) {
      if (p === "kleed") {
        const c: RGB = room.id === "loft" ? [92, 88, 82] : room.id === "landelijk" ? [168, 132, 104] : [222, 214, 198];
        R.add(this.box(Math.min(2.6, (half - reach) + 0.4), 0.012, 1.7, fabric(c, 4), cx, 0.006, 1.45, [0, 0]));
      }
      if (p === "bank") {
        const g = new THREE.Group(), lin = fabric([214, 206, 192], 8), L = 2.1;
        g.add(this.box(L, 0.12, 0.92, oak, 0, 0.06, 0, [0, 0]));
        g.add(this.box(L - 0.04, 0.22, 0.86, lin, 0, 0.23, 0.02, [0, 0]));
        for (const x of [-L / 4, L / 4]) g.add(this.box(L / 2 - 0.05, 0.12, 0.72, lin, x, 0.4, 0.08, [0, 0]));
        g.add(this.box(L - 0.04, 0.42, 0.2, lin, 0, 0.55, -0.34, [0, 0]));
        for (const x of [-L / 2 + 0.1, L / 2 - 0.1]) g.add(this.box(0.18, 0.3, 0.84, lin, x, 0.47, 0.02, [0, 0]));
        g.position.set(cx, 0, 0.07 + 0.46);
        R.add(g);
      }
      if (p === "fauteuil") {
        const g = new THREE.Group(), leer = this.plain("#7a4a2a", 0.5);
        g.add(this.box(0.8, 0.14, 0.8, leer, 0, 0.36, 0, null), this.box(0.8, 0.5, 0.14, leer, 0, 0.62, -0.33, null));
        for (const x of [-0.37, 0.37]) g.add(this.box(0.06, 0.24, 0.72, leer, x, 0.52, 0, null));
        for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) g.add(this.cyl(0.012, 0.012, 0.3, black, x, 0.15, z, 12));
        g.rotation.y = -0.45;
        g.position.set(cx - 0.2, 0, 1.0);
        R.add(g);
      }
      if (p === "vloerlamp") {
        const x = cx + 0.75, z = 0.4;
        R.add(this.cyl(0.16, 0.16, 0.02, black, x, 0.01, z), this.cyl(0.01, 0.01, 1.55, black, x, 0.79, z, 12));
        const shade = this.cyl(0.12, 0.2, 0.22, this.plain("#1d1d1c", 0.6), x, 1.62, z);
        R.add(shade);
        this.lampPos = new THREE.Vector3(x, 1.55, z);
      }
      if (p === "plant") {
        const divider = this.s!.exec === "roomdivider", x = -half + (divider ? 0.7 : 0.5), z = divider ? -1.6 : 0.55; // behind a divider
        R.add(this.cyl(0.2, 0.16, 0.42, this.plain(room.id === "loft" ? "#3a3a38" : "#d9d2c6", 0.8), x, 0.21, z));
        R.add(this.cyl(0.018, 0.026, 1.05, this.plain("#5b4632", 0.9), x, 0.85, z, 10));
        const leaf = this.plain("#4c5a3a", 0.75), leaf2 = this.plain("#5f6e45", 0.75);
        const geo = this.track(new THREE.IcosahedronGeometry(0.11, 1));
        let seed = 7;
        const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 46; i++) {
          const a = r() * Math.PI * 2, rad = 0.05 + r() * 0.28, y = 1.15 + r() * 0.6 - rad * 0.4;
          const m = new THREE.Mesh(geo, r() < 0.5 ? leaf : leaf2);
          m.position.set(x + Math.cos(a) * rad, y, z + Math.sin(a) * rad);
          m.scale.set(0.6 + r() * 0.6, 0.35 + r() * 0.3, 0.6 + r() * 0.6);
          m.rotation.set(r(), r() * 3, r());
          m.castShadow = true;
          R.add(m);
        }
      }
      if (p === "hanglamp") {
        const x = cx, z = 1.5, y = Math.min(2.15, wallH - 0.6);
        R.add(this.cyl(0.004, 0.004, wallH - y, black, x, y + (wallH - y) / 2, z, 6));
        const shadeMat = this.mat("lampshade", () => new THREE.MeshStandardMaterial({ color: "#efe6d4", roughness: 0.9, emissive: new THREE.Color("#ffcf96"), emissiveIntensity: 0.35, side: THREE.DoubleSide }));
        const shade = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.22, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.62)), shadeMat);
        shade.position.set(x, y - 0.02, z);
        R.add(shade);
        this.lampPos = new THREE.Vector3(x, y - 0.12, z);
      }
      if (p === "dressoir") {
        const g = new THREE.Group(), L = 1.7;
        g.add(this.box(L, 0.62, 0.46, oak, 0, 0.5, 0, [0, 0]));
        for (const x of [-L / 4, L / 4]) g.add(this.box(0.002, 0.5, 0.002, this.slot(), x, 0.5, 0.231, null));
        for (const [x, z] of [[-L / 2 + 0.06, -0.18], [L / 2 - 0.06, -0.18], [-L / 2 + 0.06, 0.18], [L / 2 - 0.06, 0.18]]) g.add(this.cyl(0.018, 0.012, 0.19, oak, x, 0.095, z, 12));
        g.add(this.cyl(0.07, 0.05, 0.32, this.plain("#c9bba3", 0.4), -0.45, 0.97, 0));
        for (let i = 0; i < 5; i++) {
          const st = this.cyl(0.004, 0.004, 0.6, this.plain("#5b4632", 0.9), -0.45 + (i - 2) * 0.03, 1.35, (i % 2) * 0.03, 5);
          st.rotation.z = (i - 2) * 0.18;
          g.add(st);
        }
        g.add(this.box(0.3, 0.06, 0.22, this.plain("#3d3a36", 0.5), 0.4, 0.84, 0, null));
        g.position.set(cx, 0, 0.07 + 0.23);
        R.add(g);
      }
      if (p === "bankje") {
        const g = new THREE.Group(), L = 1.4;
        for (let i = 0; i < 5; i++) g.add(this.box(L, 0.03, 0.06, oak, 0, 0.44, -0.14 + i * 0.07, [0, i * 0.3]));
        for (const x of [-L / 2 + 0.12, L / 2 - 0.12]) g.add(this.box(0.05, 0.42, 0.34, oak, x, 0.21, 0, [0, 0]));
        g.position.set(cx, 0, 0.07 + 0.2);
        R.add(g);
      }
      if (p === "spiegel") {
        const glassM = this.mat("mirror", () => new THREE.MeshStandardMaterial({ color: "#c9d2d2", metalness: 0.55, roughness: 0.12, envMapIntensity: 1.6 }));
        const round = room.id === "hal";
        const m = round ? this.cyl(0.38, 0.38, 0.015, glassM, 0, 0, 0, 64) : this.box(0.8, 1.0, 0.02, glassM, 0, 0, 0, null);
        const frame = round ? this.cyl(0.4, 0.4, 0.01, this.metal(), 0, 0, 0, 64) : this.box(0.86, 1.06, 0.015, oak, 0, 0, 0, null);
        if (round) m.rotation.x = frame.rotation.x = Math.PI / 2;
        const y = round ? 1.45 : 1.6;
        m.position.set(cx, y, 0.07 + 0.025);
        frame.position.set(cx, y, 0.07 + 0.012);
        R.add(frame, m);
      }
    }
  }

  private lampPos: THREE.Vector3 | null = null;

  private light(room: Room, half: number, wallH: number) {
    const day = room.light === "dag";
    this.hemi.color.set(day ? 0xfff7ec : 0xffe2c4);
    this.hemi.groundColor.set(day ? 0x8c7a66 : 0x4a3a2c);
    this.hemi.intensity = day ? 1.1 : 0.35;
    this.sun.color.set(day ? 0xfff1dc : 0xffc58f);
    this.sun.intensity = day ? 3.2 : 1.1;
    this.sun.position.set(-half - 2.5, wallH + 1.6, 3.4);
    this.sun.target.position.set(0.6, 0, 0.6);
    this.scene.environmentIntensity = day ? 0.45 : 0.22;
    if (this.lampPos) {
      this.lamp.position.copy(this.lampPos);
      this.lamp.intensity = day ? 1.5 : 7;
      this.lampPos = null;
    } else this.lamp.intensity = 0;
  }
}

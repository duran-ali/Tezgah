import {
  ACESFilmicToneMapping, Box3, Color, DirectionalLight, Fog, HalfFloatType, Mesh, MOUSE, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, TOUCH, Vector3,
  Vector2, WebGLRenderer, WebGLRenderTarget, type Object3D, type Texture,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { floatingEnvironment, studioEnvironment } from './environment';

/** The most points the picture may have: beyond that a large, dense screen costs far more than it shows. */
const POINTS = 5e6;
/** Ambient occlusion is soft, so half the points in each direction are enough for it. */
class SoftOcclusion extends GTAOPass { override setSize(w: number, h: number) { super.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); } }

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(24, 1, 8, 1400);
  readonly controls: OrbitControls;
  private composer: EffectComposer;
  private ao: GTAOPass;
  private slow = 0;
  /** The machine can afford ambient occlusion, and this many points per pixel of the page. */
  private rich = true; private sharp = 2;
  private lift = 0;
  private sun = new DirectionalLight(0xfff3e2, 2.6);
  private floor = new Mesh(new PlaneGeometry(900, 900), new ShadowMaterial({ color: 0x0a0c10, opacity: 0.42 }));
  private goal: { pos: Vector3; target: Vector3 } | null = null;

  constructor(readonly host: HTMLElement) {
    const r = (this.renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' }));
    r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 0.92;
    r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap; r.shadowMap.autoUpdate = false; // once a frame, not again for the ambient occlusion
    host.append(r.domElement);
    this.scene.environment = this.studio = studioEnvironment(r);
    this.scene.environmentIntensity = 0.95;

    const s = this.sun;
    s.position.set(-70, 130, -62); s.castShadow = true;
    s.shadow.bias = -0.0004; s.shadow.normalBias = 0.06; s.shadow.radius = 5;
    this.reach(120, 110); this.shadows(4096);
    this.scene.add(s, s.target);

    this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -9; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.poster = false;

    this.camera.position.set(0, 118, 74);
    this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 34, maxDistance: 260, maxPolarAngle: 1.42, zoomToCursor: true, panSpeed: 0.7, rotateSpeed: 0.75 });
    this.controls.addEventListener('start', () => { this.goal = null; });

    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.ao = new SoftOcclusion(this.scene, this.camera, 1, 1);
    this.ao.updateGtaoMaterial({ radius: 2.2, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 12 });
    this.composer.addPass(this.ao);
    this.composer.addPass(new OutputPass());
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
  }

  /** Poster: nothing but the watch and its shadow, on whatever colour the page has behind the canvas. */
  set poster(on: boolean) {
    this.floor.visible = on; if (this.bench) this.bench.visible = !on;
    this.scene.background = on ? null : new Color(0x15110e);
    // Always a fog, far out of sight on the poster: without one every material would have to be compiled again for the workshop.
    this.scene.fog = on ? new Fog(0x15110e, 1e6, 1e7) : new Fog(0x15110e, 330, 900);
    this.renderer.setClearColor(0, 0);
  }
  private readonly studio: Texture;
  private darkroom: Texture | null = null;
  private afloat = false;
  private aside = new Vector2();
  private asideTo = new Vector2();
  private reach(x: number, y: number) { const c = this.sun.shadow.camera; Object.assign(c, { left: -x, right: x, top: y, bottom: -y, near: 20, far: 700 }); c.updateProjectionMatrix(); }
  private shadows(size: number) { const s = this.sun.shadow; s.mapSize.set(size, size); s.map?.dispose(); s.map = null; }
  /** Welcome screen: a watch floating in its own light. The camera follows `shot`. */
  set floating(on: boolean) {
    if (on === this.afloat) return;
    this.afloat = on; this.goal = null; this.aside.set(0, 0); this.asideTo.set(0, 0);
    if (on) { this.poster = true; this.floor.visible = false; this.darkroom ??= floatingEnvironment(this.renderer); }
    this.mood = this.moodTo; this.light();
    if (on) this.sun.position.set(-62, 88, 96).multiplyScalar(1.6); else this.sun.position.set(-70, 130, -62);
    if (on) this.reach(105, 105); else this.reach(120, 110);
    // This watch never rests, so it has to be cheap. Its parts hang too far apart for ambient occlusion to show.
    this.shadows(on ? 2048 : 4096); this.ao.enabled = this.rich && !on;
    this.resize();
  }
  /** 0 is the bright studio, 1 the darker room of the welcome screen, in which steel seen from the side keeps its shape. */
  private mood = 0; private moodTo = 0;
  set dark(on: boolean) { this.moodTo = on ? 1 : 0; }
  private light() {
    const k = this.afloat ? 1 : this.mood, dark = k > 0.5; if (dark) this.darkroom ??= floatingEnvironment(this.renderer);
    // One room fades out before the other fades in.
    this.scene.environment = dark ? this.darkroom : this.studio; this.scene.environmentIntensity = dark ? 2 * k - 1 + 0.5 * (2 - 2 * k) : 0.95 - 0.9 * k; this.sun.intensity = 2.6 - 0.9 * k;
  }
  /** Places the camera of the welcome screen. `aside` moves the picture by a fraction of the frame, to leave room for text. */
  shot(pos: Vector3, target: Vector3, aside: [number, number]) {
    this.camera.position.copy(pos); this.camera.lookAt(target);
    if (aside[0] !== this.aside.x || aside[1] !== this.aside.y) { this.aside.set(...aside); this.offset(); }
  }
  /** Parts standing high above the bench need the lamp further up, or they would throw no shadow. */
  set tall(on: boolean) {
    this.wake();
    this.controls.maxDistance = on ? 620 : 260; if (this.scene.fog instanceof Fog && this.scene.fog.far < 1e6) this.scene.fog.near = on ? 560 : 330;
    this.sun.position.set(-70, 130, -62).multiplyScalar(on ? 2.2 : 1); }
  /** What one finger or the left button does on the bench: slide the picture or go round the watch. */
  set sliding(on: boolean) { this.controls.mouseButtons.LEFT = on ? MOUSE.PAN : MOUSE.ROTATE; this.controls.touches.ONE = on ? TOUCH.PAN : TOUCH.ROTATE; }
  /** The workshop around the watch. */
  bench: Object3D | null = null;

  /** Called after the picture was wiped by a new size. */
  onResize: (() => void) | null = null;
  resize() {
    this.wake(); this.onResize?.();
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.sharp, Math.max(1, Math.sqrt(POINTS / (w * h)))));
    this.renderer.setSize(w, h); this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    // Keep the whole case in view on narrow screens.
    this.camera.fov = w / h < 1 ? Math.min(46, 24 / (w / h)) : 24;
    // Step back when the controls leave too little height: the case needs 0.72 of the usual picture.
    const free = Math.max(0.2, 1 - Math.max(0, 2 * this.lift) / h);
    if (!this.afloat) this.camera.fov = Math.max(this.camera.fov, (Math.atan((Math.tan(Math.PI / 15) * 0.72) / free) * 360) / Math.PI);
    // Raise the picture so the control bars do not cover the watch.
    this.offset();
  }
  private offset() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.camera.setViewOffset(w, h, -this.aside.x * w, this.aside.y * h + (this.afloat ? 0 : this.lift), w, h); this.camera.updateProjectionMatrix();
  }
  /** The view from which an upright column, `high` above the watch, fills a box of the picture given in pixels. It stays inside while the camera goes round it. */
  column(high: number, box: { l: number; r: number; t: number; b: number }) {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight), cam = new PerspectiveCamera(this.camera.fov, w / h, 1, 4000), target = new Vector3(0, high / 2, 0);
    const pts: Vector3[] = [], v = new Vector3(), dir = new Vector3(0.433, 0.5, 0.75), up = (d: number) => target.clone().addScaledVector(dir, d);
    for (const [y, r] of [[-5, 24], [high, 20]] as const) for (let i = 0; i < 16; i++) pts.push(new Vector3(r * Math.cos((i * Math.PI) / 8), y, r * Math.sin((i * Math.PI) / 8)));
    const seen = (d: number) => {
      cam.position.copy(up(d)); cam.lookAt(target); cam.updateMatrixWorld(); const e = { l: 9e9, r: -9e9, t: 9e9, b: -9e9 };
      for (const p of pts) { v.copy(p).project(cam); const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h; e.l = Math.min(e.l, x); e.r = Math.max(e.r, x); e.t = Math.min(e.t, y); e.b = Math.max(e.b, y); }
      return e;
    };
    let lo = 60, hi = 1200;
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2, e = seen(d); if (e.r - e.l > box.r - box.l || e.b - e.t > box.b - box.t) lo = d; else hi = d; }
    const e = seen(hi);
    return { pos: up(hi), target, dist: hi, aside: [(box.l + box.r - e.l - e.r) / 2 / w, ((e.t + e.b - box.t - box.b) / 2 - this.lift) / h] as [number, number] };
  }
  /** Pixels per millimetre at a distance from the camera. */
  scale(distance: number) { return Math.max(1, this.host.clientHeight) / (2 * distance * Math.tan((this.camera.fov * Math.PI) / 360)); }
  /** Pixels at the bottom of the stage taken by controls. */
  set covered(px: number) { if (Math.abs(px / 2 - this.lift) > 1) { this.lift = px / 2; this.resize(); } }
  /** Jump to the current goal without gliding. */
  settle() { if (this.mood !== this.moodTo) { this.mood = this.moodTo; this.light(); } if (this.goal) { this.camera.position.copy(this.goal.pos); this.controls.target.copy(this.goal.target); this.goal = null; } if (!this.afloat) { this.aside.copy(this.asideTo); this.offset(); } }

  /** Glide to a view. */
  look(pos: Vector3, target = new Vector3(), aside: [number, number] = [0, 0]) { this.goal = { pos, target }; this.asideTo.set(...aside); }
  get gliding() { return this.goal !== null; }
  /** How far the camera is, or will be, from what it looks at. */
  get distance() { return this.goal ? this.goal.pos.distanceTo(this.goal.target) : this.camera.position.distanceTo(this.controls.target); }
  /** Goes closer by a factor, or away with less than 1; towards `spot` if there is one. */
  closer(f: number, spot?: Vector3 | null) {
    const { pos, target } = this.goal ?? { pos: this.camera.position, target: this.controls.target }, to = (spot ?? target).clone();
    this.goal = { pos: pos.clone().sub(target).setLength(Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, pos.distanceTo(target) / f))).add(to), target: to };
  }
  /** Goes round the watch by itself, in turns a second. */
  set orbit(turns: number) { this.controls.autoRotate = turns > 0; this.controls.autoRotateSpeed = turns * 60; }

  /** Seconds for which the picture is still drawn although nothing moves. */
  private awake = 1;
  wake() { this.awake = 1; }
  /**
   * Draws the next picture. When nothing `moved`, neither in it nor the camera, the last one stays: a watch at rest on the bench costs no power.
   * `calm`: drawn at half the pace on purpose.
   */
  render(dt: number, moved = true, calm = false) {
    const turned = moved; if (this.goal || this.mood !== this.moodTo) moved = true;
    if (this.goal) {
      const k = 1 - Math.exp(-dt / 0.28);
      this.camera.position.lerp(this.goal.pos, k); this.controls.target.lerp(this.goal.target, k);
      if (this.camera.position.distanceTo(this.goal.pos) < 0.05) this.goal = null;
    }
    if (!this.afloat) {
      if (this.mood !== this.moodTo) { const d = this.moodTo - this.mood; this.mood = Math.abs(d) <= dt / 0.8 ? this.moodTo : this.mood + (Math.sign(d) * dt) / 0.8; this.light(); }
      if (this.aside.distanceToSquared(this.asideTo) > 1e-9) { this.aside.lerp(this.asideTo, 1 - Math.exp(-dt / 0.28)); this.offset(); moved = true; }
      if (this.controls.update(dt)) moved = true;
    }
    this.awake = moved ? Math.max(this.awake, 0.3) : this.awake - dt; if (this.awake <= 0) return;
    // The lamp stands still, so going round a watch at rest leaves its shadows as they are.
    this.renderer.shadowMap.needsUpdate = turned || this.awake > 0.3; this.composer.render(dt);
    // Drop costly effects when the machine cannot keep up. A long gap is not slowness: the page was in the background.
    this.slow = dt > 0.5 ? this.slow : dt > (calm ? 1 / 20 : 1 / 28) ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 2.5) {
      this.slow = 0;
      if (this.ao.enabled) this.ao.enabled = this.rich = false;
      else if (this.renderer.getPixelRatio() > 1) { this.sharp = 1; this.resize(); }
    }
  }

  private readonly table = new Scene();
  private readonly lamp = new DirectionalLight(0xffffff, 1.6);
  /** Lays objects on the empty table under the lamp for as long as `f` takes, then puts them back. */
  private lay<T>(objects: Object3D[], f: (s: Scene) => T): T {
    const s = this.table; if (!s.children.length) { s.add(this.lamp, this.lamp.target); s.environment = this.studio; s.environmentIntensity = 1.05; }
    const was = objects.map((o) => ({ o, parent: o.parent, visible: o.visible }));
    for (const o of objects) { s.add(o); o.visible = true; }
    try { return f(s); } finally { for (const { o, parent, visible } of was) { o.visible = visible; if (parent) parent.add(o); else o.removeFromParent(); } }
  }
  /** Gets the materials ready for `pictures` and for the bench without holding up the page. */
  async prepare(objects: Object3D[]) {
    const { renderer: R } = this, cam = new PerspectiveCamera(), jobs: Promise<unknown>[] = [this.lay(objects, (s) => R.compileAsync(s, cam))];
    if (this.bench) { const on = this.bench.visible; this.bench.visible = true; jobs.push(this.compile(this.bench)); this.bench.visible = on; }
    await Promise.all(jobs);
  }
  /** Has all shaders of an object made at once, side by side. The first picture would ask for them one after the other and wait for each. */
  compile(o: Object3D): Promise<unknown> {
    const { renderer: R } = this, to = R.getRenderTarget(); R.setRenderTarget(this.composer.readBuffer);
    try { return R.compileAsync(o, this.camera, this.scene); } finally { R.setRenderTarget(to); }
  }
  /** Draws objects on a transparent background, all on one sheet, and hands out the sheet with the corner of each picture. */
  pictures(list: { object: Object3D; dir: Vector3 }[], up: Vector3, size: number, out: (i: number, sheet: HTMLCanvasElement, x: number, y: number) => void) {
    const { renderer: R } = this, cols = Math.min(list.length, 8), rows = Math.ceil(list.length / 8), pr = R.getPixelRatio(), cam = new PerspectiveCamera(18, 1, 0.5, 2000);
    R.setPixelRatio(1); R.setSize(cols * size, rows * size, false); R.setClearColor(0, 0); R.setScissorTest(true);
    list.forEach(({ object, dir }, i) => this.lay([object], (s) => {
      const box = new Box3().setFromObject(object), c = box.getCenter(new Vector3()), r = Math.max(0.8, box.getSize(new Vector3()).length() / 2), x = (i % 8) * size, y = (rows - 1 - Math.floor(i / 8)) * size;
      cam.up.copy(up); cam.position.copy(c).addScaledVector(dir.clone().normalize(), (r / Math.sin((9 * Math.PI) / 180)) * 0.92); cam.lookAt(c);
      this.lamp.position.copy(c).addScaledVector(dir, 50).addScaledVector(up, 40); this.lamp.target.position.copy(c);
      R.setViewport(x, y, size, size); R.setScissor(x, y, size, size); R.render(s, cam);
    }));
    // Reading back from the graphics card is slow, so it is done once for the whole sheet.
    const sheet = document.createElement('canvas'); sheet.width = cols * size; sheet.height = rows * size; sheet.getContext('2d')!.drawImage(R.domElement, 0, 0);
    list.forEach((_, i) => out(i, sheet, (i % 8) * size, Math.floor(i / 8) * size));
    R.setScissorTest(false); R.setPixelRatio(pr); R.setSize(this.host.clientWidth, this.host.clientHeight); this.wake();
  }
}

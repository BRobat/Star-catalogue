import * as THREE from 'three';
import type { StarTable } from '../data/types';
import { starName } from '../data/names';
import { apparentMag, SUN_LSR } from '../lib/astro';
import { starColors } from '../lib/colors';
import { SpatialGrid } from '../lib/spatial';
import { brightnessToLimit, TIME_RANGE_MYR } from '../lib/sliders';
import { formatDistance } from '../lib/units';
import { getState, useStore, type AtlasState } from '../state/store';
import { CameraRig } from './CameraRig';
import { createFocusRing, createGrid, RING_RADII } from './Grid';
import { LabelLayer, type Vec3 } from './LabelLayer';
import { LaneLayer } from './LaneLayer';
import { createUniforms } from './materials';
import { StarField } from './StarField';

export type ViewPreset = 'near' | 'all' | 'top' | 'edge';

const PHONE = matchMedia('(max-width: 760px)');
const COARSE = matchMedia('(pointer: coarse)').matches;
const PICK_RADIUS = COARSE ? 26 : 12;
const LABEL_INTERVAL = 150;
const STORE_TIME_INTERVAL = 100;
const MAX_NAMED = 12;
const MAX_NEIGHBOUR_LABELS = 30;

/**
 * Owns the three.js scene and the render loop. React never renders per frame: the engine reads
 * the zustand store, reacts to its changes, and writes back only throttled values (time while
 * playing, neighbour counts, lane stats, picks).
 */
export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  readonly rig: CameraRig;
  private uniforms;
  private stars: StarField;
  private lanes: LaneLayer;
  private grid = createGrid();
  private focusRing = createFocusRing();
  private labels: LabelLayer;
  private table: StarTable | null = null;
  private proper: number[] = [];

  /** Time (Myr) and frame velocity at full frame rate; the store holds a throttled copy. */
  private t = 0;
  private fv: Vec3 = [0, 0, 0];
  private pushedTime = 0;
  private lastTimePush = 0;
  private lastLabels = 0;
  private lastNow = 0;
  private anchorPrev: [number, number, number, number] | null = null;
  private raf = 0;
  private laneTimer = 0;
  private routeStars: number[] | null = null;
  private unsub: () => void;
  private neighbourGrid: { key: string; grid: SpatialGrid } | null = null;
  private down: [number, number, number] | null = null;
  private disposed = false;

  constructor(private canvas: HTMLCanvasElement, labelRoot: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x060912, 1);
    this.uniforms = createUniforms(this.renderer.getPixelRatio());
    this.rig = new CameraRig(canvas);
    this.stars = new StarField(this.uniforms);
    this.lanes = new LaneLayer(this.uniforms);
    this.lanes.onBuilt = (g) => {
      getState().set({
        laneStats: { stars: g.nodes.length, lanes: g.ea.length, clusters: g.clusters, largestShare: g.largest / Math.max(1, g.nodes.length) },
      });
      const r = getState().route;
      if (r) this.routeTo(r.target);
    };
    this.labels = new LabelLayer(labelRoot, this.rig.camera);
    this.scene.add(this.grid, this.focusRing, this.lanes.group, this.stars.group);

    this.unsub = useStore.subscribe((s, prev) => this.onState(s, prev));
    this.onState(getState(), null);

    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.resize);
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.unsub();
    clearTimeout(this.laneTimer);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('resize', this.resize);
    this.labels.clear();
    this.lanes.dispose();
    this.stars.dispose();
    this.rig.controls.dispose();
    this.renderer.dispose();
  }

  // ---------- positions ----------
  /** Position at the current time in the current frame (what is drawn). */
  pos(i: number): Vec3 {
    const t = this.table!, T = this.t;
    return [t.x[i] + (t.vx[i] + this.fv[0]) * T, t.y[i] + (t.vy[i] + this.fv[1]) * T, t.z[i] + (t.vz[i] + this.fv[2]) * T];
  }
  /** Distance from the Sun at the current time (frame independent). */
  distNow(i: number) {
    const t = this.table!, T = this.t;
    return Math.hypot(t.x[i] + t.vx[i] * T, t.y[i] + t.vy[i] * T, t.z[i] + t.vz[i] * T);
  }
  private visible(i: number, limit: number) { return !isFinite(limit) || this.distNow(i) <= limit; }
  private sunPos() { return new THREE.Vector3(this.fv[0] * this.t, this.fv[1] * this.t, this.fv[2] * this.t); }

  // ---------- store → scene ----------
  private onState(s: AtlasState, p: AtlasState | null) {
    const changed = <K extends keyof AtlasState>(k: K) => !p || s[k] !== p[k];
    const u = this.uniforms;
    if (changed('table') && s.table) this.setTable(s.table);
    if ((changed('colorMode') || changed('table')) && this.table) this.stars.setColors(starColors(this.table, s.colorMode));
    if (changed('brightness')) u.uLimit.value = brightnessToLimit(s.brightness);
    if (changed('showFaint')) u.uFloor.value = s.showFaint ? 0.35 : 0.06;
    if (changed('distLimit')) u.uMaxDist.value = isFinite(s.distLimit) ? s.distLimit : 1e9;
    if (changed('rings')) this.grid.visible = s.rings;
    if (changed('autoRotate')) this.rig.controls.autoRotate = s.autoRotate;
    if (changed('selected')) u.uSel.value = s.selected;
    if (changed('hrBox')) {
      if (s.hrBox) u.uBox.value.set(...s.hrBox);
      u.uBoxOn.value = s.hrBox ? 1 : 0;
    }
    if (changed('motion') || changed('trails')) this.stars.trailsVisible = s.motion && s.trails;
    if (changed('speed')) u.uTrail.value = Math.max(0.02, s.speed * 3);
    if (changed('frame')) {
      this.fv = s.frame === 'lsr' ? [...SUN_LSR] : [0, 0, 0];
      u.uFrame.value.set(...this.fv);
      this.anchorPrev = null;
    }
    if (changed('keepCentred')) this.anchorPrev = null;
    if (changed('time') && s.time !== this.pushedTime) {
      this.t = s.time;
      this.pushedTime = s.time;
      u.uT.value = this.t;
    }
    if (changed('motion')) this.anchorPrev = null;

    // lanes
    const laneParamsChanged = changed('laneRadiusPc') || changed('laneJumpPc') || changed('laneLinks');
    if (changed('lanesOn') && p) {
      if (s.lanesOn) {
        this.buildLanes();
        if (this.rig.camera.position.distanceTo(this.rig.controls.target) > 200) {
          const o = this.sunPos();
          this.rig.flyTo(o, o.clone().add(new THREE.Vector3(-18, -28, 16)));
        }
      } else {
        this.lanes.clear();
        this.routeStars = null;
        s.set({ laneStats: null, route: null });
      }
    } else if (s.lanesOn && (laneParamsChanged || (changed('time') && !s.playing) || (changed('playing') && !s.playing))) {
      this.scheduleLanes();
    }
    if (changed('routeOrigin') && p && s.route) this.routeTo(s.route.target);
    if (changed('route') && !s.route) { this.lanes.clearRoute(); this.routeStars = null; }
  }

  private setTable(t: StarTable) {
    this.table = t;
    this.proper = [];
    for (const k in t.names) if (t.names[+k][0]) this.proper.push(+k);
    this.neighbourGrid = null;
    this.anchorPrev = null;
    this.stars.setTable(t, starColors(t, getState().colorMode));
    this.lanes.setTable(t);
    this.routeStars = null;
    if (getState().lanesOn) this.buildLanes();
    if (t.isGaiaUpload) {
      const far = Math.min(4000, t.maxDist * 1.6);
      this.rig.flyTo(new THREE.Vector3(), new THREE.Vector3(-far * 0.6, -far * 0.8, far * 0.5));
    }
  }

  // ---------- lanes ----------
  private scheduleLanes() {
    clearTimeout(this.laneTimer);
    this.laneTimer = window.setTimeout(() => this.buildLanes(), 220);
  }
  private buildLanes() {
    const s = getState();
    if (!this.table || !s.lanesOn) return;
    this.lanes.build({ radius: s.laneRadiusPc, maxJump: s.laneJumpPc, links: s.laneLinks, t: this.t });
  }
  laneLinks(star: number) { return this.lanes.links(star); }
  inLaneRegion(star: number) { return this.lanes.has(star); }
  get laneGraph() { return this.lanes.graph; }

  /** Shortest lane route from the route origin to `target`; result goes to the store. */
  routeTo(target: number) {
    const s = getState();
    const r = this.lanes.route(s.routeOrigin, target);
    this.routeStars = r ? r.stars : null;
    s.set({ route: { target, ok: !!r, hops: r ? r.stars.length - 1 : 0, lengthPc: r ? r.lengthPc : 0 } });
  }

  // ---------- camera commands ----------
  flyToStar(i: number) {
    if (!this.table) return;
    const p = new THREE.Vector3(...this.pos(i));
    const L = Math.pow(10, -0.4 * (this.table.absmag[i] - 4.83));
    const viewD = Math.min(40, Math.max(0.05, 0.6 * Math.sqrt(L)));
    const dir = this.rig.camera.position.clone().sub(this.rig.controls.target).normalize();
    this.rig.flyTo(p, p.clone().add(dir.multiplyScalar(viewD)));
  }
  flyHome() {
    const o = this.sunPos();
    this.rig.flyTo(o, o.clone().add(new THREE.Vector3(-3, -5, 2.4)));
  }
  view(v: ViewPreset) {
    const o = new THREE.Vector3();
    const cam = { near: [-14, -22, 11], all: [-2600, -3600, 2100], top: [0.01, -0.01, 3200], edge: [0, -3400, 40] }[v];
    this.rig.flyTo(o, new THREE.Vector3(...(cam as Vec3)));
  }

  /** Gliese 710 passes about 0.05 pc from the Sun roughly 1.29 Myr from now. */
  gliese710() {
    const s = getState();
    const i = s.names?.byName('Gl 710') ?? -1;
    if (i < 0) return;
    s.set({ motion: true, playing: false, frame: 'sun', speed: 0.001, keepCentred: false, distLimit: Infinity, selected: i, neighbourInfo: null });
    s.setTime(1.21);
    this.rig.flyTo(new THREE.Vector3(), new THREE.Vector3(0.25, -0.45, 0.2), 1600);
    setTimeout(() => { if (!this.disposed && getState().motion) getState().set({ playing: true }); }, 1700);
  }

  // ---------- picking ----------
  private onPointerDown = (e: PointerEvent) => { this.down = [e.clientX, e.clientY, performance.now()]; };
  private onPointerUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d || !this.table) return;
    const still = Math.hypot(e.clientX - d[0], e.clientY - d[1]) < (COARSE ? 10 : 5);
    if (still && performance.now() - d[2] < (COARSE ? 500 : 400)) getState().select(this.pick(e.clientX, e.clientY));
  };

  /** The star nearest the pointer, favouring stars that look brighter. -1 when nothing is close. */
  pick(cx: number, cy: number): number {
    const t = this.table!;
    const s = getState();
    const rect = this.canvas.getBoundingClientRect();
    const cam = this.rig.camera;
    const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
    const W = rect.width, H = rect.height, cp = cam.position, box = s.hrBox;
    const px = cx - rect.left, py = cy - rect.top;
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < t.n; i++) {
      const [x, y, z] = this.pos(i);
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w <= 0) continue;
      const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * W;
      const sy = (1 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5 + 0.5)) * H;
      const dpx = Math.hypot(sx - px, sy - py);
      if (dpx > PICK_RADIUS || !this.visible(i, s.distLimit)) continue;
      const mag = apparentMag(t.absmag[i], Math.hypot(x - cp.x, y - cp.y, z - cp.z));
      const inBox = !box || (t.ci[i] >= box[0] && t.ci[i] <= box[1] && t.absmag[i] >= box[2] && t.absmag[i] <= box[3]);
      const score = dpx * 0.6 + mag * 0.5 + (inBox ? 0 : 50);
      if (score < bestScore) { bestScore = score; best = i; }
    }
    return best;
  }

  // ---------- neighbours ----------
  /** Stars within the neighbour radius of the selected star, as [distance pc, index]. */
  private neighbours(s: AtlasState): [number, number][] | null {
    const t = this.table;
    if (!t || !s.neighboursOn || s.selected < 0) return null;
    const R = s.neighbourPc;
    const cell = Math.pow(2, Math.ceil(Math.log2(Math.max(R, 1))));
    const key = `${this.t}|${cell}|${s.distLimit}`;
    if (this.neighbourGrid?.key !== key) {
      const T = this.t, n = t.n;
      const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n);
      for (let i = 0; i < n; i++) { x[i] = t.x[i] + t.vx[i] * T; y[i] = t.y[i] + t.vy[i] * T; z[i] = t.z[i] + t.vz[i] * T; }
      const lim = s.distLimit;
      const include = isFinite(lim) ? (i: number) => Math.hypot(x[i], y[i], z[i]) <= lim : undefined;
      this.neighbourGrid = { key, grid: new SpatialGrid(x, y, z, cell, include) };
    }
    const sel = s.selected, T = this.t;
    const out: [number, number][] = [];
    this.neighbourGrid.grid.within(t.x[sel] + t.vx[sel] * T, t.y[sel] + t.vy[sel] * T, t.z[sel] + t.vz[sel] * T, R, (i, d) => {
      if (i !== sel) out.push([d, i]);
    });
    return out;
  }

  // ---------- labels ----------
  private chooseLabels() {
    const t = this.table;
    if (!t) return;
    const s = getState();
    const L = this.labels;
    L.topClear = PHONE.matches ? 60 : 0;
    L.begin();
    const cp = this.rig.camera.position;
    const at = (i: number) => () => this.pos(i);
    const fmtD = (pc: number) => formatDistance(pc, s.units);
    const seen = new Set<number>();

    const members = this.neighbours(s);
    const memberDist = new Map<number, number>();
    if (members) for (const [d, i] of members) memberDist.set(i, d);

    if (s.selected >= 0) { L.offer({ key: 's' + s.selected, pos: at(s.selected), text: starName(t, s.selected).name, kind: 'focus' }, true); seen.add(s.selected); }
    if (this.routeStars && this.routeStars.length > 1) {
      const o = this.routeStars[0];
      if (!seen.has(o)) { L.offer({ key: 'o' + o, pos: at(o), text: starName(t, o).name, sub: 'route start', kind: 'focus' }, true); seen.add(o); }
    }
    // the Sun is always labelled on the built-in map, so you can find home from anywhere
    if (!t.isGaiaUpload && !seen.has(0) && this.visible(0, s.distLimit)) {
      const d = memberDist.get(0);
      L.offer({ key: 'sun', pos: at(0), text: 'Sun', sub: d !== undefined ? fmtD(d) : undefined, kind: 'focus' }, true);
      seen.add(0);
    }

    if (s.starNames) {
      const apparent = (i: number) => { const p = this.pos(i); return apparentMag(t.absmag[i], Math.hypot(p[0] - cp.x, p[1] - cp.y, p[2] - cp.z)); };
      if (members) {
        // inside the neighbour sphere: label as many as fit, brightest-looking first, with distance from the selected star
        const cand = members.map(([d, i]) => [apparent(i), i, d] as const).sort((a, b) => a[0] - b[0]);
        let n = 0;
        for (const [, i, d] of cand) {
          if (n >= MAX_NEIGHBOUR_LABELS) break;
          if (seen.has(i)) continue;
          if (L.offer({ key: 'n' + i, pos: at(i), text: starName(t, i).name, sub: fmtD(d), kind: 'neighbour' })) n++;
        }
      } else {
        const limit = this.uniforms.uLimit.value - 3.5;
        const cand: [number, number][] = [];
        for (const i of this.proper) {
          if (seen.has(i) || !this.visible(i, s.distLimit)) continue;
          const m = apparent(i);
          if (m <= limit) cand.push([m, i]);
        }
        cand.sort((a, b) => a[0] - b[0]);
        let n = 0;
        for (const [, i] of cand) {
          if (n >= MAX_NAMED) break;
          if (L.offer({ key: 'p' + i, pos: at(i), text: t.names[i][0], kind: 'star' })) n++;
        }
      }
    }

    if (members) {
      const r = s.neighbourPc, sel = s.selected;
      L.offer({
        key: 'ringtag',
        pos: () => {
          const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.rig.camera.quaternion).multiplyScalar(r);
          const p = this.pos(sel);
          return [p[0] + up.x, p[1] + up.y, p[2] + up.z];
        },
        text: fmtD(r),
        kind: 'guide', center: true, dy: -10,
      }, true);
    }

    if (s.rings) {
      const camR = cp.length();
      L.offer({ key: 'gc', pos: () => [5600, 0, 0], text: 'Toward galactic centre', kind: 'guide' });
      RING_RADII.forEach((r, k) => {
        if (r < camR * 0.03 || r > camR * 8) return;
        L.offer({ key: 'ring' + k, pos: () => [0, -r, 0], text: fmtD(r), kind: 'guide', center: true, opacity: 0.75 });
      });
    }
    L.commit();

    // neighbour summary for the inspector
    let info = null;
    if (members) {
      let near: [number, number] | null = null;
      for (const m of members) if (!near || m[0] < near[0]) near = m;
      info = { count: members.length, nearest: near ? near[1] : -1, nearestPc: near ? near[0] : 0 };
    }
    const cur = s.neighbourInfo;
    if (JSON.stringify(cur) !== JSON.stringify(info)) s.set({ neighbourInfo: info });
  }

  // ---------- loop ----------
  private resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.rig.resize(w, h);
    this.labels.resize(w, h);
  };

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = this.lastNow ? Math.min(0.1, (now - this.lastNow) / 1000) : 0;
    this.lastNow = now;
    const s = getState();
    const t = this.table;

    if (s.playing && s.motion && t) {
      let nt = this.t + s.speed * dt;
      const end = Math.abs(nt) >= TIME_RANGE_MYR;
      if (end) nt = Math.sign(nt) * TIME_RANGE_MYR;
      this.t = nt;
      this.uniforms.uT.value = nt;
      if (end || now - this.lastTimePush > STORE_TIME_INTERVAL) {
        this.lastTimePush = now;
        this.pushedTime = nt;
        s.set(end ? { time: nt, playing: false } : { time: nt });
      }
    }

    // keep the selected star (or the drifting Sun in the galaxy frame) fixed on screen
    const anchor = !t ? -1 : s.keepCentred && s.selected >= 0 ? s.selected : !t.isGaiaUpload && s.frame === 'lsr' ? 0 : -1;
    if (anchor >= 0) {
      const cur = this.pos(anchor);
      const a = this.anchorPrev;
      if (a && a[3] === anchor && !this.rig.flying) this.rig.shift(cur[0] - a[0], cur[1] - a[1], cur[2] - a[2]);
      this.anchorPrev = [cur[0], cur[1], cur[2], anchor];
    } else this.anchorPrev = null;

    this.rig.update(now);
    this.updateFocus(s);
    this.rig.updateViewShift(PHONE.matches);
    this.renderer.render(this.scene, this.rig.camera);
    if (now - this.lastLabels > LABEL_INTERVAL) { this.lastLabels = now; this.chooseLabels(); }
    else this.labels.place();
  };

  private updateFocus(s: AtlasState) {
    const on = !!this.table && s.neighboursOn && s.selected >= 0;
    this.uniforms.uFocusOn.value = on ? 1 : 0;
    this.focusRing.visible = on;
    if (!on) return;
    const p = this.pos(s.selected);
    this.uniforms.uFocus.value.set(...p);
    this.uniforms.uFocusR.value = s.neighbourPc;
    this.focusRing.position.set(...p);
    this.focusRing.quaternion.copy(this.rig.camera.quaternion);
    this.focusRing.scale.setScalar(s.neighbourPc);
  }
}

// One engine per page; UI components call its commands through this reference.
let current: Engine | null = null;
export const setEngine = (e: Engine | null) => { current = e; };
export const engine = () => current;

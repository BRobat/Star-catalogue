import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface Tween {
  t0: number;
  ms: number;
  fromT: THREE.Vector3;
  toT: THREE.Vector3;
  fromDir: THREE.Vector3;
  toDir: THREE.Vector3;
  fromLog: number;
  toLog: number;
}

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/** Camera, orbit controls and animated flights. */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private tween: Tween | null = null;

  constructor(dom: HTMLElement) {
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.005, 1e6);
    this.camera.up.set(0, 0, 1);
    this.camera.position.set(-14, -22, 11);
    this.controls = new OrbitControls(this.camera, dom);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 0.02, maxDistance: 60000, zoomSpeed: 1.4, autoRotateSpeed: 0.35 });
  }

  get flying() { return this.tween !== null; }

  /**
   * Flies so that `target` is the orbit centre and the camera ends at `camPos`. The distance to the
   * target is interpolated in log space, so a flight from kiloparsecs down to a single star slows
   * down smoothly instead of covering the whole path in a few frames.
   */
  flyTo(target: THREE.Vector3, camPos: THREE.Vector3, ms = 1400) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fromOff = this.camera.position.clone().sub(this.controls.target);
    const toOff = camPos.clone().sub(target);
    this.tween = {
      t0: performance.now(),
      ms: reduce ? 1 : ms,
      fromT: this.controls.target.clone(),
      toT: target.clone(),
      fromDir: fromOff.clone().normalize(),
      toDir: toOff.clone().normalize(),
      fromLog: Math.log(Math.max(fromOff.length(), 1e-4)),
      toLog: Math.log(Math.max(toOff.length(), 1e-4)),
    };
  }

  /** Moves the camera and its target together (keeps a drifting star fixed on screen). */
  shift(dx: number, dy: number, dz: number) {
    this.camera.position.x += dx; this.camera.position.y += dy; this.camera.position.z += dz;
    this.controls.target.x += dx; this.controls.target.y += dy; this.controls.target.z += dz;
  }

  update(now: number) {
    const tw = this.tween;
    if (tw) {
      const k = Math.min(1, (now - tw.t0) / tw.ms), e = ease(k);
      this.controls.target.lerpVectors(tw.fromT, tw.toT, e);
      const dir = tw.fromDir.clone().lerp(tw.toDir, e);
      if (dir.lengthSq() < 1e-8) dir.copy(tw.toDir);
      dir.normalize().multiplyScalar(Math.exp(tw.fromLog + (tw.toLog - tw.fromLog) * e));
      this.camera.position.copy(this.controls.target).add(dir);
      if (k >= 1) this.tween = null;
    }
    this.controls.update();
  }

  resize(w: number, h: number) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private viewShift = 0;
  /**
   * On phones, panels cover part of the map. Shift the projection so the orbit centre sits in the
   * middle of the strip that is still visible. Elements marked data-occlude="top" or "bottom" count.
   */
  updateViewShift(enabled: boolean) {
    let want = 0;
    const W = window.innerWidth, H = window.innerHeight;
    if (enabled) {
      let top = 0, bottom = H;
      document.querySelectorAll<HTMLElement>('[data-occlude]').forEach((el) => {
        if (!el.getClientRects().length) return;
        const r = el.getBoundingClientRect();
        if (el.dataset.occlude === 'top') top = Math.max(top, r.bottom);
        else bottom = Math.min(bottom, r.top);
      });
      if (bottom - top > 80) want = (top + bottom) / 2 - H / 2;
    }
    this.viewShift += (want - this.viewShift) * 0.18;
    if (Math.abs(want - this.viewShift) < 0.5) this.viewShift = want;
    if (Math.abs(this.viewShift) < 0.5) { if (this.camera.view?.enabled) this.camera.clearViewOffset(); }
    else this.camera.setViewOffset(W, H, 0, -this.viewShift, W, H);
  }
}

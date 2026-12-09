import * as THREE from 'three';
import type { StarTable } from '../data/types';
import { starMaterial, trailMaterial, type Uniforms } from './materials';

/** The catalogue as GPU points, plus a motion-trail segment per star. */
export class StarField {
  readonly group = new THREE.Group();
  private points: THREE.Points | null = null;
  private trails: THREE.LineSegments | null = null;
  private starMat: THREE.ShaderMaterial;
  private trailMat: THREE.ShaderMaterial;

  constructor(uniforms: Uniforms) {
    this.starMat = starMaterial(uniforms);
    this.trailMat = trailMaterial(uniforms);
  }

  setTable(t: StarTable, colors: Float32Array) {
    this.dispose();
    const n = t.n;
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), idx = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = t.x[i]; pos[i * 3 + 1] = t.y[i]; pos[i * 3 + 2] = t.z[i];
      vel[i * 3] = t.vx[i]; vel[i * 3 + 1] = t.vy[i]; vel[i * 3 + 2] = t.vz[i];
      idx[i] = i;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
    g.setAttribute('aAbs', new THREE.BufferAttribute(t.absmag, 1));
    g.setAttribute('aCi', new THREE.BufferAttribute(t.ci, 1));
    g.setAttribute('aIdx', new THREE.BufferAttribute(idx, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.points = new THREE.Points(g, this.starMat);
    this.points.frustumCulled = false;

    // trails: every star twice, head (aEnd 0) then tail (aEnd 1)
    const dup = (src: Float32Array, k: number) => {
      const o = new Float32Array(src.length * 2);
      for (let i = 0; i < src.length / k; i++) for (let j = 0; j < k; j++) {
        o[i * 2 * k + j] = src[i * k + j];
        o[i * 2 * k + k + j] = src[i * k + j];
      }
      return o;
    };
    const end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) end[i * 2 + 1] = 1;
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(dup(pos, 3), 3));
    tg.setAttribute('aVel', new THREE.BufferAttribute(dup(vel, 3), 3));
    tg.setAttribute('aAbs', new THREE.BufferAttribute(dup(t.absmag, 1), 1));
    tg.setAttribute('aCi', new THREE.BufferAttribute(dup(t.ci, 1), 1));
    tg.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    tg.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    this.trails = new THREE.LineSegments(tg, this.trailMat);
    this.trails.frustumCulled = false;
    this.trails.visible = false;
    this.group.add(this.trails, this.points);
    this.setColors(colors);
  }

  setColors(col: Float32Array) {
    if (!this.points || !this.trails) return;
    const a = this.points.geometry.getAttribute('aColor') as THREE.BufferAttribute;
    (a.array as Float32Array).set(col);
    a.needsUpdate = true;
    const ta = this.trails.geometry.getAttribute('aColor') as THREE.BufferAttribute;
    const tc = ta.array as Float32Array;
    for (let i = 0; i < col.length / 3; i++) for (let j = 0; j < 3; j++) {
      tc[i * 6 + j] = col[i * 3 + j];
      tc[i * 6 + 3 + j] = col[i * 3 + j];
    }
    ta.needsUpdate = true;
  }

  set trailsVisible(v: boolean) { if (this.trails) this.trails.visible = v; }

  dispose() {
    for (const o of [this.points, this.trails]) if (o) { this.group.remove(o); o.geometry.dispose(); }
    this.points = this.trails = null;
  }
}

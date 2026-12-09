import * as THREE from 'three';
import type { StarTable } from '../data/types';
import { adjacency, shortestPath, type Adjacency, type LaneGraph, type LaneParams } from '../lib/lanes';
import type { LaneWorkerIn } from '../workers/lanes.worker';
import { laneMaterial, type Uniforms } from './materials';

/** Builds lane graphs in a worker and draws them; routes between stars on the main thread. */
export class LaneLayer {
  readonly group = new THREE.Group();
  graph: LaneGraph | null = null;
  private adj: Adjacency | null = null;
  private nodeOf = new Map<number, number>();
  private mesh: THREE.LineSegments | null = null;
  private mat: THREE.ShaderMaterial;
  private worker: Worker;
  private table: StarTable | null = null;
  private generation = 0;
  private reqId = 0;
  onBuilt: (g: LaneGraph) => void = () => {};

  constructor(uniforms: Uniforms) {
    this.mat = laneMaterial(uniforms);
    this.worker = new Worker(new URL('../workers/lanes.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<{ id: number; generation: number; graph: LaneGraph }>) => {
      if (e.data.generation !== this.generation || e.data.id !== this.reqId) return; // stale
      this.install(e.data.graph);
    };
  }

  setTable(t: StarTable) {
    this.table = t;
    this.generation++;
    this.clear();
    const msg: LaneWorkerIn = { type: 'init', generation: this.generation, pos: { x: t.x, y: t.y, z: t.z, vx: t.vx, vy: t.vy, vz: t.vz } };
    this.worker.postMessage(msg);
  }

  build(params: LaneParams) {
    const msg: LaneWorkerIn = { type: 'build', params, id: ++this.reqId, generation: this.generation };
    this.worker.postMessage(msg);
  }

  clear() {
    this.reqId++; // drop any build in flight
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; }
    this.graph = null;
    this.adj = null;
    this.nodeOf.clear();
  }

  private install(g: LaneGraph) {
    const t = this.table;
    if (!t) return;
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); }
    this.graph = g;
    this.adj = adjacency(g);
    this.nodeOf = new Map(Array.from(g.nodes, (i, k) => [i, k]));
    const M = g.ea.length;
    const pos = new Float32Array(M * 6), vel = new Float32Array(M * 6);
    for (let e = 0; e < M; e++) {
      for (const [o, k] of [[0, g.ea[e]], [3, g.eb[e]]] as const) {
        const i = g.nodes[k];
        pos[e * 6 + o] = t.x[i]; pos[e * 6 + o + 1] = t.y[i]; pos[e * 6 + o + 2] = t.z[i];
        vel[e * 6 + o] = t.vx[i]; vel[e * 6 + o + 1] = t.vy[i]; vel[e * 6 + o + 2] = t.vz[i];
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
    geo.setAttribute('aHi', new THREE.BufferAttribute(new Float32Array(M * 2), 1));
    this.mesh = new THREE.LineSegments(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    this.onBuilt(g);
  }

  has(star: number) { return this.nodeOf.has(star); }
  links(star: number) {
    const k = this.nodeOf.get(star);
    return k === undefined || !this.adj ? 0 : this.adj.start[k + 1] - this.adj.start[k];
  }

  /** Highlights the shortest route and returns its stars (catalogue indices) and length, or null. */
  route(from: number, to: number): { stars: number[]; lengthPc: number } | null {
    const hi = this.mesh?.geometry.getAttribute('aHi') as THREE.BufferAttribute | undefined;
    if (hi) { (hi.array as Float32Array).fill(0); hi.needsUpdate = true; }
    const a = this.nodeOf.get(from), b = this.nodeOf.get(to);
    if (!this.adj || !this.graph || a === undefined || b === undefined || !hi) return null;
    const r = shortestPath(this.adj, a, b);
    if (!r) return null;
    const arr = hi.array as Float32Array;
    for (const e of r.edges) { arr[e * 2] = 1; arr[e * 2 + 1] = 1; }
    hi.needsUpdate = true;
    const nodes = this.graph.nodes;
    return { stars: r.path.map((k) => nodes[k]), lengthPc: r.length };
  }

  clearRoute() {
    const hi = this.mesh?.geometry.getAttribute('aHi') as THREE.BufferAttribute | undefined;
    if (hi) { (hi.array as Float32Array).fill(0); hi.needsUpdate = true; }
  }

  dispose() { this.clear(); this.worker.terminate(); }
}

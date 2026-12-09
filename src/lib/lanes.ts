// Star lanes: each star in a region around the Sun links to its K nearest neighbours within a
// maximum jump. Pure functions: the build runs in a worker, routing on the main thread.

export interface LaneParams {
  /** Region radius around the Sun, pc. */
  radius: number;
  /** Longest allowed lane, pc. */
  maxJump: number;
  /** Links per star. */
  links: number;
  /** Time offset, Myr (positions are moved along their velocities). */
  t: number;
}

export interface LaneGraph {
  params: LaneParams;
  /** Star index (into the catalogue) of each graph node. */
  nodes: Int32Array;
  /** Lane endpoints (node ids) and lengths, pc. */
  ea: Int32Array;
  eb: Int32Array;
  ew: Float32Array;
  /** Connected-component id of each node. */
  comp: Int32Array;
  clusters: number;
  largest: number;
}

export interface Positions {
  x: ArrayLike<number>; y: ArrayLike<number>; z: ArrayLike<number>;
  vx: ArrayLike<number>; vy: ArrayLike<number>; vz: ArrayLike<number>;
}

export function buildLaneGraph(s: Positions, params: LaneParams): LaneGraph {
  const { radius: R, maxJump: J, links: K, t } = params;
  const nodesArr: number[] = [];
  const n = s.x.length;
  for (let i = 0; i < n; i++) {
    const x = s.x[i] + s.vx[i] * t, y = s.y[i] + s.vy[i] * t, z = s.z[i] + s.vz[i] * t;
    if (x * x + y * y + z * z <= R * R) nodesArr.push(i);
  }
  const N = nodesArr.length;
  const P = new Float64Array(N * 3);
  nodesArr.forEach((i, k) => {
    P[k * 3] = s.x[i] + s.vx[i] * t;
    P[k * 3 + 1] = s.y[i] + s.vy[i] * t;
    P[k * 3 + 2] = s.z[i] + s.vz[i] * t;
  });
  const key = (a: number, b: number, c: number) => a + ',' + b + ',' + c;
  const cells = new Map<string, number[]>();
  const cellOf = (k: number, o: number) => Math.floor(P[k * 3 + o] / J);
  for (let k = 0; k < N; k++) {
    const kk = key(cellOf(k, 0), cellOf(k, 1), cellOf(k, 2));
    let l = cells.get(kk);
    if (!l) cells.set(kk, (l = []));
    l.push(k);
  }
  const edgeSet = new Map<number, number>();
  for (let k = 0; k < N; k++) {
    const cx = cellOf(k, 0), cy = cellOf(k, 1), cz = cellOf(k, 2);
    const cand: [number, number][] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const list = cells.get(key(cx + a, cy + b, cz + c));
      if (!list) continue;
      for (const m of list) {
        if (m === k) continue;
        const d = Math.hypot(P[k * 3] - P[m * 3], P[k * 3 + 1] - P[m * 3 + 1], P[k * 3 + 2] - P[m * 3 + 2]);
        if (d <= J && d > 0) cand.push([d, m]);
      }
    }
    cand.sort((u, v) => u[0] - v[0]);
    for (let q = 0; q < Math.min(K, cand.length); q++) {
      const m = cand[q][1];
      edgeSet.set(Math.min(k, m) * N + Math.max(k, m), cand[q][0]);
    }
  }
  const M = edgeSet.size;
  const ea = new Int32Array(M), eb = new Int32Array(M), ew = new Float32Array(M);
  let e = 0;
  for (const [code, d] of edgeSet) { ea[e] = Math.floor(code / N); eb[e] = code % N; ew[e] = d; e++; }
  const g: LaneGraph = { params, nodes: Int32Array.from(nodesArr), ea, eb, ew, comp: new Int32Array(N).fill(-1), clusters: 0, largest: 0 };
  const adj = adjacency(g);
  let nc = 0;
  for (let k = 0; k < N; k++) {
    if (g.comp[k] >= 0) continue;
    let size = 0;
    const st = [k];
    g.comp[k] = nc;
    while (st.length) {
      const u = st.pop()!;
      size++;
      for (let q = adj.start[u]; q < adj.start[u + 1]; q++) {
        const v = adj.to[q];
        if (g.comp[v] < 0) { g.comp[v] = nc; st.push(v); }
      }
    }
    if (size > g.largest) g.largest = size;
    nc++;
  }
  g.clusters = nc;
  return g;
}

/** Compressed adjacency lists: neighbours of node u are to[start[u] .. start[u+1]). */
export interface Adjacency { start: Int32Array; to: Int32Array; w: Float32Array; edge: Int32Array }

export function adjacency(g: LaneGraph): Adjacency {
  const N = g.nodes.length, M = g.ea.length;
  const deg = new Int32Array(N + 1);
  for (let e = 0; e < M; e++) { deg[g.ea[e]]++; deg[g.eb[e]]++; }
  const start = new Int32Array(N + 1);
  for (let u = 0; u < N; u++) start[u + 1] = start[u] + deg[u];
  const fill = start.slice(0, N);
  const to = new Int32Array(2 * M), w = new Float32Array(2 * M), edge = new Int32Array(2 * M);
  for (let e = 0; e < M; e++) {
    const a = g.ea[e], b = g.eb[e];
    let q = fill[a]++; to[q] = b; w[q] = g.ew[e]; edge[q] = e;
    q = fill[b]++; to[q] = a; w[q] = g.ew[e]; edge[q] = e;
  }
  return { start, to, w, edge };
}

export interface Route {
  /** Node ids from start to goal. */
  path: number[];
  /** Edge ids along the path. */
  edges: number[];
  /** Total length, pc. */
  length: number;
}

/** Dijkstra shortest path between two nodes, or null when they are not connected. */
export function shortestPath(adj: Adjacency, from: number, to: number): Route | null {
  const N = adj.start.length - 1;
  const dist = new Float64Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const prevEdge = new Int32Array(N).fill(-1);
  const heap: [number, number][] = [];
  const push = (it: [number, number]) => {
    heap.push(it);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (heap[p][0] <= heap[c][0]) break;
      [heap[p], heap[c]] = [heap[c], heap[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = 2 * c + 1, r = l + 1;
        let m = c;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c], heap[m]];
        c = m;
      }
    }
    return top;
  };
  dist[from] = 0;
  push([0, from]);
  while (heap.length) {
    const [d, u] = pop();
    if (d > dist[u]) continue;
    if (u === to) break;
    for (let q = adj.start[u]; q < adj.start[u + 1]; q++) {
      const v = adj.to[q], nd = d + adj.w[q];
      if (nd < dist[v]) { dist[v] = nd; prev[v] = u; prevEdge[v] = adj.edge[q]; push([nd, v]); }
    }
  }
  if (!isFinite(dist[to])) return null;
  const path: number[] = [], edges: number[] = [];
  for (let u = to; u >= 0; u = prev[u]) { path.unshift(u); if (prevEdge[u] >= 0) edges.unshift(prevEdge[u]); }
  return { path, edges, length: dist[to] };
}

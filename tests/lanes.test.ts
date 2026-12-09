import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { adjacency, buildLaneGraph, shortestPath, type LaneGraph } from '../src/lib/lanes';
import { SpatialGrid } from '../src/lib/spatial';

const line = (n: number) => {
  const z = new Float32Array(n);
  return { x: Float32Array.from({ length: n }, (_, i) => i), y: z, z, vx: z, vy: z, vz: z };
};

describe('buildLaneGraph', () => {
  it('links stars within the jump and counts clusters', () => {
    const pos = line(6); // 0..5 pc on a line
    pos.x[5] = 20; // isolated star outside the jump
    const g = buildLaneGraph(pos, { radius: 50, maxJump: 1.5, links: 2, t: 0 });
    expect(g.nodes.length).toBe(6);
    expect(g.ea.length).toBe(4); // 0-1, 1-2, 2-3, 3-4
    expect(g.clusters).toBe(2);
    expect(g.largest).toBe(5);
  });
  it('honours the region radius at time t', () => {
    const pos = line(4);
    const vx = Float32Array.from([0, 0, 0, -10]); // star 3 moves to x = -7 at t = 1
    const g = buildLaneGraph({ ...pos, vx }, { radius: 2.5, maxJump: 5, links: 3, t: 1 });
    expect(Array.from(g.nodes)).toEqual([0, 1, 2]);
  });
});

describe('shortestPath', () => {
  it('finds the shortest route', () => {
    const pos = line(5);
    const g = buildLaneGraph(pos, { radius: 50, maxJump: 2.1, links: 4, t: 0 });
    const r = shortestPath(adjacency(g), 0, 4)!;
    expect(r.length).toBeCloseTo(4);
    expect(r.path).toEqual([0, 2, 4]);
    expect(r.edges.length).toBe(2);
  });

  it('agrees with the exported example graph', () => {
    const j = JSON.parse(readFileSync('exports/star_lanes_25pc.json', 'utf8')) as { stars: unknown[]; lanes: [number, number, number][] };
    const N = j.stars.length;
    const g: LaneGraph = {
      params: { radius: 25, maxJump: 3.5, links: 3, t: 0 },
      nodes: Int32Array.from({ length: N }, (_, i) => i),
      ea: Int32Array.from(j.lanes.map((l) => l[0])),
      eb: Int32Array.from(j.lanes.map((l) => l[1])),
      ew: Float32Array.from(j.lanes.map((l) => l[2])),
      comp: new Int32Array(N), clusters: 1, largest: N,
    };
    const adj = adjacency(g);
    // the route length equals the sum of its lane weights, and no single lane beats the route
    let checked = 0;
    for (const [a, b, w] of j.lanes.slice(0, 50)) {
      const r = shortestPath(adj, a, b)!;
      expect(r.length).toBeLessThanOrEqual(w + 1e-3);
      const sum = r.edges.reduce((s, e) => s + g.ew[e], 0);
      expect(sum).toBeCloseTo(r.length, 3);
      checked++;
    }
    expect(checked).toBe(50);
  });
});

describe('SpatialGrid', () => {
  it('matches a brute-force radius query', () => {
    const n = 2000, rnd = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647) * 100 - 50;
    const r = rnd(7);
    const x = Float32Array.from({ length: n }, r), y = Float32Array.from({ length: n }, r), z = Float32Array.from({ length: n }, r);
    for (const cell of [4, 16, 64]) {
      const grid = new SpatialGrid(x, y, z, cell);
      for (const R of [3, 12, 80]) {
        const got: number[] = [];
        grid.within(1, 2, 3, R, (i) => got.push(i));
        const want: number[] = [];
        for (let i = 0; i < n; i++) if (Math.hypot(x[i] - 1, y[i] - 2, z[i] - 3) <= R) want.push(i);
        expect(got.sort((a, b) => a - b)).toEqual(want);
      }
    }
  });
  it('respects the include filter', () => {
    const p = line(10);
    const grid = new SpatialGrid(p.x, p.y, p.z, 2, (i) => i % 2 === 0);
    const got: number[] = [];
    grid.within(0, 0, 0, 100, (i) => got.push(i));
    expect(got.sort((a, b) => a - b)).toEqual([0, 2, 4, 6, 8]);
  });
});

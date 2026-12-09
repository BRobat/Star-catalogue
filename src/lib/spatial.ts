/**
 * Uniform grid over a set of points, built with a counting sort so it is cheap to rebuild
 * (a few ms for 118k stars). Used for "stars within r of a point" queries.
 */
export class SpatialGrid {
  readonly cell: number;
  private keys = new Map<string, [number, number]>(); // cell -> [start, end) into order
  private order: Int32Array;
  private px: Float32Array;
  private py: Float32Array;
  private pz: Float32Array;

  constructor(px: Float32Array, py: Float32Array, pz: Float32Array, cell: number, include?: (i: number) => boolean) {
    this.cell = cell;
    this.px = px; this.py = py; this.pz = pz;
    const n = px.length;
    const cellOf = new Array<string>(n);
    const counts = new Map<string, number>();
    let m = 0;
    for (let i = 0; i < n; i++) {
      if (include && !include(i)) continue;
      const k = this.key(Math.floor(px[i] / cell), Math.floor(py[i] / cell), Math.floor(pz[i] / cell));
      cellOf[i] = k;
      counts.set(k, (counts.get(k) || 0) + 1);
      m++;
    }
    let start = 0;
    for (const [k, c] of counts) { this.keys.set(k, [start, start]); start += c; }
    this.order = new Int32Array(m);
    for (let i = 0; i < n; i++) {
      const k = cellOf[i];
      if (k === undefined) continue;
      const r = this.keys.get(k)!;
      this.order[r[1]++] = i;
    }
  }

  private key(a: number, b: number, c: number) { return a + ',' + b + ',' + c; }

  /** Calls `fn(index, distance)` for every point within `r` of (x, y, z). */
  within(x: number, y: number, z: number, r: number, fn: (i: number, d: number) => void) {
    const c = this.cell, r2 = r * r;
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    const z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c);
    const span = (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1);
    // a huge radius relative to the cell size: walk the occupied cells instead
    const cells: Iterable<[number, number]> = span > this.keys.size
      ? this.keys.values()
      : (function* (self) {
        for (let a = x0; a <= x1; a++) for (let b = y0; b <= y1; b++) for (let d = z0; d <= z1; d++) {
          const e = self.keys.get(self.key(a, b, d));
          if (e) yield e;
        }
      })(this);
    for (const [s, e] of cells) {
      for (let k = s; k < e; k++) {
        const i = this.order[k];
        const dx = this.px[i] - x, dy = this.py[i] - y, dz = this.pz[i] - z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 <= r2) fn(i, Math.sqrt(d2));
      }
    }
  }
}

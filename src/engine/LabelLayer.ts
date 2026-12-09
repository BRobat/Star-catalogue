import * as THREE from 'three';

export type Vec3 = [number, number, number];

export interface LabelSpec {
  key: string;
  pos: () => Vec3;
  text: string;
  /** Secondary text in a dimmer style (e.g. a distance). */
  sub?: string;
  kind: 'star' | 'neighbour' | 'focus' | 'guide';
  /** Centre the label on its point instead of placing it to the right. */
  center?: boolean;
  dy?: number;
  opacity?: number;
}

const FONT = '11px "IBM Plex Sans", system-ui, sans-serif';
const SUB_FONT = '10px "IBM Plex Mono", ui-monospace, monospace';

/**
 * Screen-space DOM labels for stars and guides. Two passes: `begin`/`offer` decide which labels
 * to show (throttled, with overlap avoidance using measured text widths), and `place` re-projects
 * the chosen ones every frame so they move with their stars.
 */
export class LabelLayer {
  private nodes = new Map<string, HTMLDivElement>();
  private specs: (LabelSpec & { el: HTMLDivElement })[] = [];
  private pending: LabelSpec[] = [];
  private taken: [number, number, number][] = [];
  private widthCache = new Map<string, number>();
  private ctx = document.createElement('canvas').getContext('2d')!;
  private v = new THREE.Vector3();
  private rect = { width: 1, height: 1 };
  /** Screen areas covered by UI panels; labels there are hidden. */
  private blockers: DOMRect[] = [];
  topClear = 0;

  constructor(private root: HTMLElement, private camera: THREE.Camera) {}

  resize(w: number, h: number) { this.rect = { width: w, height: h }; }

  project(p: Vec3): [number, number] | null {
    this.v.set(p[0], p[1], p[2]).project(this.camera);
    if (this.v.z > 1 || this.v.z < -1) return null;
    return [(this.v.x * 0.5 + 0.5) * this.rect.width, (1 - (this.v.y * 0.5 + 0.5)) * this.rect.height];
  }

  onScreen(p: [number, number] | null): p is [number, number] {
    return !!p && p[0] >= 0 && p[1] >= this.topClear && p[0] <= this.rect.width && p[1] <= this.rect.height;
  }

  private measure(text: string, font: string) {
    const k = font + '|' + text;
    let w = this.widthCache.get(k);
    if (w === undefined) {
      this.ctx.font = font;
      w = this.ctx.measureText(text).width;
      if (this.widthCache.size > 4000) this.widthCache.clear();
      this.widthCache.set(k, w);
    }
    return w;
  }

  private blocked(x: number, y: number) {
    for (const b of this.blockers) if (x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 6 && y <= b.bottom + 6) return true;
    return false;
  }

  begin() {
    this.pending = [];
    this.taken = [];
    this.blockers = [];
    this.root.ownerDocument.querySelectorAll<HTMLElement>('.panel').forEach((el) => {
      if (el.getClientRects().length) this.blockers.push(el.getBoundingClientRect());
    });
  }

  /**
   * Adds a label if it does not overlap one already placed. `force` labels always show (they still
   * reserve space). Returns whether the label was added.
   */
  offer(spec: LabelSpec, force = false): boolean {
    const p = this.project(spec.pos());
    if (this.onScreen(p)) {
      const w = this.measure(spec.text, FONT) + (spec.sub ? this.measure(spec.sub, SUB_FONT) + 6 : 0);
      const x = spec.center ? p[0] - w / 2 : p[0] + 8, y = p[1] + (spec.dy || 0);
      if (this.blocked(p[0], p[1]) && !force) return false;
      const free = !this.taken.some((t) => Math.abs(t[1] - y) < 13 && x < t[0] + t[2] + 6 && t[0] < x + w + 6);
      if (!free && !force) return false;
      this.taken.push([x, y, w]);
    } else if (!force) return false;
    this.pending.push(spec);
    return true;
  }

  /** Applies the chosen labels to the DOM, keeping nodes that stay chosen so they never blink. */
  commit() {
    const keep = new Set<string>();
    this.specs = this.pending.map((s) => {
      keep.add(s.key);
      let el = this.nodes.get(s.key);
      if (!el) {
        el = document.createElement('div');
        this.nodes.set(s.key, el);
        this.root.appendChild(el);
      }
      const sig = s.text + '\u0000' + (s.sub || '') + '\u0000' + s.kind;
      if (el.dataset.sig !== sig) {
        el.dataset.sig = sig;
        el.className = `lbl lbl-${s.kind}`;
        el.textContent = s.text;
        if (s.sub) {
          const span = document.createElement('span');
          span.className = 'lbl-sub';
          span.textContent = s.sub;
          el.appendChild(span);
        }
      }
      el.style.opacity = s.opacity != null ? String(s.opacity) : '';
      return { ...s, el };
    });
    for (const [k, el] of this.nodes) if (!keep.has(k)) { el.remove(); this.nodes.delete(k); }
    this.place();
  }

  place() {
    const { width, height } = this.rect;
    for (const s of this.specs) {
      const p = this.project(s.pos());
      if (!p || p[0] < -200 || p[1] < -50 || p[0] > width + 50 || p[1] > height + 50 || this.blocked(p[0], p[1])) {
        if (s.el.style.visibility !== 'hidden') s.el.style.visibility = 'hidden';
        continue;
      }
      if (s.el.style.visibility) s.el.style.visibility = '';
      const x = p[0] + (s.center ? 0 : 8), y = p[1] + (s.dy || 0);
      s.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(${s.center ? '-50%' : '0'}, -50%)`;
    }
  }

  clear() { this.begin(); this.commit(); }
}

import type { StarTable } from '../data/types';
import { bpRpToBv, bvToRgb, bvToTemp, distColor, hexToRgb, SOURCE_COLORS } from './astro';

export type ColorMode = 'temp' | 'dist' | 'src';

/** B−V for a star in either catalogue. */
export const bvOf = (t: StarTable, i: number) => (t.isGaiaUpload ? bpRpToBv(t.ci[i]) : t.ci[i]);
export const tempOf = (t: StarTable, i: number) => bvToTemp(bvOf(t, i));

const cache = new WeakMap<StarTable, Map<ColorMode, Float32Array>>();

/** Per-star RGB (n × 3) for a colour mode. Shared by the 3D view and the HR diagram, and cached. */
export function starColors(t: StarTable, mode: ColorMode): Float32Array {
  let m = cache.get(t);
  if (!m) cache.set(t, (m = new Map()));
  const hit = m.get(mode);
  if (hit) return hit;
  const out = new Float32Array(t.n * 3);
  const G = hexToRgb(SOURCE_COLORS.gaia), H = hexToRgb(SOURCE_COLORS.other);
  for (let i = 0; i < t.n; i++) {
    const c = mode === 'temp' ? bvToRgb(bvOf(t, i)) : mode === 'src' ? (t.gaia[i] > 0.5 ? G : H) : distColor(t.dist[i]);
    out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2];
  }
  m.set(mode, out);
  return out;
}

/** CSS gradient for the temperature legend. */
export function tempGradientCss(): string {
  const stops = [-0.3, 0.0, 0.4, 0.8, 1.2, 1.8].map((b) => {
    const c = bvToRgb(b).map((v) => Math.round(v * 255));
    return `rgb(${c.join(',')})`;
  });
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

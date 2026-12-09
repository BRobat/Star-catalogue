// Slider positions (0–1000) to physical values. Distances use log scales, time a signed square.
import { PC_LY } from './astro';

export const SLIDER_MAX = 1000;

const MIN_DIST_PC = Math.pow(10, 0.5); // about 10 ly
/** Distance limit: log scale from about 10 ly to the farthest star; the top end means "no limit". */
export function sliderToDistLimit(v: number, maxPc: number): number {
  if (v >= SLIDER_MAX) return Infinity;
  const hi = Math.log10(Math.max(maxPc, 10));
  return Math.pow(10, Math.log10(MIN_DIST_PC) + (v / SLIDER_MAX) * (hi - Math.log10(MIN_DIST_PC)));
}
export function distLimitToSlider(pc: number, maxPc: number): number {
  if (!isFinite(pc)) return SLIDER_MAX;
  const hi = Math.log10(Math.max(maxPc, 10)), lo = Math.log10(MIN_DIST_PC);
  return Math.max(0, Math.min(SLIDER_MAX - 1, Math.round(((Math.log10(pc) - lo) / (hi - lo)) * SLIDER_MAX)));
}

/** Neighbour radius: 10 ly to about 3,200 ly. */
export const sliderToNeighbourPc = (v: number) => (10 * Math.pow(10, (v / SLIDER_MAX) * 2.5)) / PC_LY;
export const neighbourPcToSlider = (pc: number) => Math.round((Math.log10((pc * PC_LY) / 10) / 2.5) * SLIDER_MAX);

/** Time: ±5 Myr on a signed square scale, so the centre of the track gives fine control near today. */
export const TIME_RANGE_MYR = 5;
export const sliderToTime = (v: number) => Math.sign(v) * TIME_RANGE_MYR * Math.pow(Math.abs(v) / SLIDER_MAX, 2);
export const timeToSlider = (t: number) => Math.round(Math.sign(t) * SLIDER_MAX * Math.sqrt(Math.abs(t) / TIME_RANGE_MYR));

/** Brightness 0–100 to the faintest apparent magnitude drawn at full strength. */
export const brightnessToLimit = (b: number) => -2 + (b / 100) * 16;

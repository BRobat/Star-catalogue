// Every distance and time shown in the UI goes through these helpers, so one units setting
// controls the whole page.
import { PC_AU, PC_LY } from './astro';

export type DistanceUnit = 'ly' | 'pc';

export const fmtInt = new Intl.NumberFormat('en-US');

const round = (v: number, digits: number) => v.toFixed(digits);

/** Distance (given in parsecs) in the chosen unit. Very small distances switch to AU. */
export function formatDistance(pc: number, unit: DistanceUnit): string {
  if (pc === 0) return '0';
  if (pc < 0.015) {
    const au = pc * PC_AU;
    return au < 1 ? '< 1 AU' : `${fmtInt.format(Math.round(au))} AU`;
  }
  if (unit === 'ly') {
    const ly = pc * PC_LY;
    if (ly < 20) return `${round(ly, 1)} ly`;
    return `${fmtInt.format(Math.round(ly))} ly`;
  }
  if (pc < 10) return `${round(pc, 2)} pc`;
  if (pc < 1000) return `${fmtInt.format(Math.round(pc))} pc`;
  return `${round(pc / 1000, pc < 10000 ? 2 : 1)} kpc`;
}

/** The same distance in the other unit, for tooltips. */
export const otherUnit = (unit: DistanceUnit): DistanceUnit => (unit === 'ly' ? 'pc' : 'ly');
export const formatDistanceAlt = (pc: number, unit: DistanceUnit) => formatDistance(pc, otherUnit(unit));

/** Convert between parsecs and the display unit. */
export const toUnit = (pc: number, unit: DistanceUnit) => (unit === 'ly' ? pc * PC_LY : pc);
export const fromUnit = (v: number, unit: DistanceUnit) => (unit === 'ly' ? v / PC_LY : v);

/** Signed time offset (Myr) as a short span: "Today", "+250 yr", "−1.21 Myr". */
export function formatSpan(tMyr: number): string {
  const y = Math.abs(tMyr) * 1e6;
  const sign = tMyr > 0 ? '+' : '−';
  if (y < 1) return 'Today';
  if (y < 1000) return `${sign}${fmtInt.format(Math.round(y))} yr`;
  if (y < 1e6) return `${sign}${round(y / 1000, y < 1e4 ? 2 : 1)} kyr`;
  return `${sign}${round(y / 1e6, 3)} Myr`;
}

/** Calendar description of a time offset from the Gaia epoch (J2016). */
export function formatEpoch(tMyr: number): string {
  if (tMyr === 0) return 'Gaia epoch, 2016';
  const years = tMyr * 1e6;
  if (Math.abs(tMyr) < 0.5) {
    const yr = 2016 + years;
    return yr >= 1 ? `Year ${fmtInt.format(Math.round(yr))}` : `${fmtInt.format(Math.round(1 - yr))} BC`;
  }
  return `${fmtInt.format(Math.round(Math.abs(years)))} years ${tMyr > 0 ? 'from now' : 'ago'}`;
}

export function formatLuminosity(l: number): string {
  if (l >= 100) return `${fmtInt.format(Math.round(l))} × Sun`;
  if (l >= 0.01) return `${l.toPrecision(2)} × Sun`;
  return `${l.toExponential(1)} × Sun`;
}

export const formatTemp = (k: number) => `${fmtInt.format(Math.round(k / 50) * 50)} K`;

/** "1 star", "2,431 stars". */
export const plural = (n: number, one: string, many = one + 's') => `${fmtInt.format(n)} ${n === 1 ? one : many}`;

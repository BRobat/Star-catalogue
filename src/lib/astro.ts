// Astronomy constants and conversions shared by the engine, the UI and the workers.

export const PC_LY = 3.26156; // light years per parsec
export const PC_AU = 206265; // astronomical units per parsec
export const KMS_PCMYR = 1.02271; // 1 km/s expressed in pc/Myr
/** Absolute magnitude of the Sun in Johnson V and in Gaia G. */
export const SUN_ABS_V = 4.83;
export const SUN_ABS_G = 4.67;
/** Solar motion relative to the local standard of rest (Schönrich et al. 2010), galactic U, V, W in pc/Myr. */
export const SUN_LSR: readonly [number, number, number] = [11.1 * KMS_PCMYR, 12.24 * KMS_PCMYR, 7.25 * KMS_PCMYR];
/** Distance from the Sun to the galactic centre, pc. */
export const GALACTIC_CENTRE_PC = 8200;

/** Rotation from ICRS equatorial to galactic cartesian coordinates. */
export const EQ2GAL = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
] as const;

export type RGB = [number, number, number];

/** Effective temperature (K) from a B−V colour index (Ballesteros 2012). */
export function bvToTemp(bv: number): number {
  return 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
}

/** Approximate black-body colour (0–1 RGB) for a B−V colour index. */
export function bvToRgb(bv: number): RGB {
  const T = bvToTemp(bv) / 100;
  let r: number, g: number, b: number;
  if (T <= 66) {
    r = 255;
    g = 99.47 * Math.log(T) - 161.12;
    b = T <= 19 ? 0 : 138.52 * Math.log(T - 10) - 305.04;
  } else {
    r = 329.7 * Math.pow(T - 60, -0.1332);
    g = 288.12 * Math.pow(T - 60, -0.0755);
    b = 255;
  }
  const c = (v: number) => Math.min(255, Math.max(0, v)) / 255;
  return [c(r), c(g), c(b)];
}

/** Gaia BP−RP is roughly 1.25 × B−V for the stars in this map; good enough for colour and temperature. */
export const bpRpToBv = (bpRp: number) => 0.8 * bpRp;

export const hexToRgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;

export const DIST_RAMP = ['#f6d27a', '#e0735a', '#9a4fb8', '#3f6fd8'];
const DIST_STOPS = DIST_RAMP.map(hexToRgb);
/** Colour ramp over log distance: 1 pc (gold) to about 2.5 kpc (blue). */
export function distColor(pc: number): RGB {
  const t = Math.min(1, Math.max(0, Math.log10(Math.max(pc, 1)) / 3.4)) * (DIST_STOPS.length - 1);
  const i = Math.min(DIST_STOPS.length - 2, Math.floor(t));
  const f = t - i;
  return DIST_STOPS[i].map((v, k) => v + (DIST_STOPS[i + 1][k] - v) * f) as RGB;
}

export const SOURCE_COLORS = { gaia: '#7fb2ff', other: '#f0a35e' };

/** Apparent magnitude of a star with absolute magnitude `absMag` seen from `pc` parsecs. */
export const apparentMag = (absMag: number, pc: number) => absMag + 5 * Math.log10(Math.max(pc, 1e-4) / 10);

/** Luminosity in solar units from an absolute magnitude in the same band as `sunAbs`. */
export const luminosity = (absMag: number, sunAbs = SUN_ABS_V) => Math.pow(10, -0.4 * (absMag - sunAbs));

/** Galactic longitude and latitude in degrees for a heliocentric galactic position. */
export function galacticLB(x: number, y: number, z: number): { l: number; b: number } | null {
  const d = Math.hypot(x, y, z);
  if (d === 0) return null;
  return { l: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, b: (Math.asin(z / d) * 180) / Math.PI };
}

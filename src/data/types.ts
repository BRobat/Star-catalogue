/** One star catalogue held as column arrays (index i is the same star in every column). */
export interface StarTable {
  n: number;
  /** Heliocentric galactic position, pc, at the Gaia epoch J2016. */
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  /** Velocity relative to the Sun, pc/Myr. */
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  /** 1 when a radial velocity was measured. */
  hasrv: Float32Array;
  /** Apparent magnitude from Earth (V for the built-in set, G for Gaia uploads). */
  mag: Float32Array;
  absmag: Float32Array;
  /** Colour index: B−V (built-in) or BP−RP (Gaia uploads), see `ciLabel`. */
  ci: Float32Array;
  /** 1 when the distance comes from a Gaia DR3 parallax. */
  gaia: Float32Array;
  hip: Float32Array | null;
  /** Index into `spectList`. */
  spect: Float32Array | null;
  spectList: string[] | null;
  /** Gaia DR3 source ids for uploaded data. */
  sid: string[] | null;
  /** [proper name, catalogue name], either may be empty. */
  names: Record<number, [string, string]>;
  ciLabel: 'B−V' | 'BP−RP';
  isGaiaUpload: boolean;
  source: string;
  /** Distance from the Sun today, pc (derived). */
  dist: Float32Array;
  maxDist: number;
  /** Index of the Sun, or of the star nearest to it for uploads. */
  home: number;
}

export interface Meta {
  n: number;
  cols: string[];
  spect: string[];
  names: Record<string, [string, string]>;
}

/** Fills the derived fields (`dist`, `maxDist`, `home`). */
export function finalizeTable(t: Omit<StarTable, 'dist' | 'maxDist' | 'home'>): StarTable {
  const dist = new Float32Array(t.n);
  let maxDist = 0;
  let home = 0;
  for (let i = 0; i < t.n; i++) {
    const d = Math.hypot(t.x[i], t.y[i], t.z[i]);
    dist[i] = d;
    if (d > maxDist) maxDist = d;
    if (d < dist[home]) home = i;
  }
  return { ...t, dist, maxDist, home };
}

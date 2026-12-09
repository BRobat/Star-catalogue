// Parses a CSV exported from the Gaia Archive into column arrays (positions and velocities in
// heliocentric galactic coordinates). Pure: runs in the CSV worker and in tests.
import { EQ2GAL, KMS_PCMYR } from '../lib/astro';

export const REQUIRED_COLUMNS = ['ra', 'dec', 'parallax', 'phot_g_mean_mag'] as const;

export const ADQL = `SELECT TOP 300000 source_id, ra, dec, parallax,
       phot_g_mean_mag, bp_rp,
       pmra, pmdec, radial_velocity
FROM gaiadr3.gaia_source
WHERE parallax > 2
  AND parallax_over_error > 10
  AND bp_rp IS NOT NULL`;

export interface ParsedGaia {
  n: number;
  x: Float32Array; y: Float32Array; z: Float32Array;
  vx: Float32Array; vy: Float32Array; vz: Float32Array; hasrv: Float32Array;
  mag: Float32Array; absmag: Float32Array; ci: Float32Array;
  sid: string[];
  /** Rows dropped because they had no positive parallax or no usable position/magnitude. */
  skipped: number;
  /** Rows with no BP−RP colour (drawn as a Sun-like colour). */
  noColour: number;
}

/** Splits one CSV line, honouring double-quoted fields and "" escapes. */
export function splitCsvLine(line: string): string[] {
  if (!line.includes('"')) return line.split(',');
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

const rot = (v: [number, number, number]): [number, number, number] => [
  EQ2GAL[0][0] * v[0] + EQ2GAL[0][1] * v[1] + EQ2GAL[0][2] * v[2],
  EQ2GAL[1][0] * v[0] + EQ2GAL[1][1] * v[1] + EQ2GAL[1][2] * v[2],
  EQ2GAL[2][0] * v[0] + EQ2GAL[2][1] * v[1] + EQ2GAL[2][2] * v[2],
];

export function parseGaiaCsv(text: string): ParsedGaia {
  const lines = text.split(/\r?\n/).filter((l) => l && l[0] !== '#');
  if (lines.length < 2) throw new Error('This file has no data rows.');
  const head = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const missing = REQUIRED_COLUMNS.filter((c) => !head.includes(c));
  if (missing.length) {
    throw new Error(`This CSV is missing the column${missing.length > 1 ? 's' : ''} ${missing.join(', ')}. Use the query shown, or include those columns in yours.`);
  }
  const col = (c: string) => head.indexOf(c);
  const iRa = col('ra'), iDec = col('dec'), iPlx = col('parallax'), iG = col('phot_g_mean_mag');
  const iBr = col('bp_rp'), iId = col('source_id'), iPa = col('pmra'), iPd = col('pmdec'), iRv = col('radial_velocity');
  const N = lines.length - 1;
  const f32 = () => new Float32Array(N);
  const o = { x: f32(), y: f32(), z: f32(), vx: f32(), vy: f32(), vz: f32(), hasrv: f32(), mag: f32(), absmag: f32(), ci: f32() };
  const sid: string[] = [];
  let n = 0;
  let noColour = 0;
  const num = (f: string[], i: number) => (i >= 0 ? parseFloat(f[i]) : NaN);
  for (let li = 1; li < lines.length; li++) {
    const f = splitCsvLine(lines[li]);
    const plx = num(f, iPlx), g = num(f, iG);
    const ra = (num(f, iRa) * Math.PI) / 180, dec = (num(f, iDec) * Math.PI) / 180;
    if (!(plx > 0) || !isFinite(g) || !isFinite(ra) || !isFinite(dec)) continue;
    const d = 1000 / plx, cd = Math.cos(dec), sd = Math.sin(dec), cr = Math.cos(ra), sr = Math.sin(ra);
    const p = rot([d * cd * cr, d * cd * sr, d * sd]);
    o.x[n] = p[0]; o.y[n] = p[1]; o.z[n] = p[2];
    const pa = num(f, iPa), pd = num(f, iPd), rv = num(f, iRv);
    if (isFinite(pa) && isFinite(pd)) {
      const k = 4.74047 / plx, va = pa * k, vd = pd * k, vr = isFinite(rv) ? rv : 0;
      const v = rot([
        (vr * cd * cr - va * sr - vd * sd * cr) * KMS_PCMYR,
        (vr * cd * sr + va * cr - vd * sd * sr) * KMS_PCMYR,
        (vr * sd + vd * cd) * KMS_PCMYR,
      ]);
      o.vx[n] = v[0]; o.vy[n] = v[1]; o.vz[n] = v[2];
      o.hasrv[n] = isFinite(rv) ? 1 : 0;
    }
    o.mag[n] = g;
    o.absmag[n] = g + 5 * Math.log10(plx) - 10;
    const br = num(f, iBr);
    if (isFinite(br)) o.ci[n] = br;
    else { o.ci[n] = 0.82; noColour++; }
    sid.push(iId >= 0 ? f[iId].trim() : '');
    n++;
  }
  if (!n) throw new Error('No rows with a positive parallax were found in this file.');
  const sl = (a: Float32Array) => a.slice(0, n);
  return {
    n, sid, skipped: N - n, noColour,
    x: sl(o.x), y: sl(o.y), z: sl(o.z), vx: sl(o.vx), vy: sl(o.vy), vz: sl(o.vz), hasrv: sl(o.hasrv),
    mag: sl(o.mag), absmag: sl(o.absmag), ci: sl(o.ci),
  };
}

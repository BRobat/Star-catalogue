import type { StarTable } from '../data/types';
import { starName } from '../data/names';
import { KMS_PCMYR } from './astro';
import { tempOf } from './colors';
import type { LaneGraph } from './lanes';
import { formatSpan } from './units';

/** The lane graph as JSON, in the format documented in the README. */
export function laneGraphJson(t: StarTable, g: LaneGraph): string {
  const T = g.params.t;
  const r = (v: number, d: number) => +v.toFixed(d);
  const stars = Array.from(g.nodes, (i, k) => {
    const nm = t.names[i];
    const o: Record<string, unknown> = {
      id: k,
      name: starName(t, i).name,
      x: r(t.x[i] + t.vx[i] * T, 4), y: r(t.y[i] + t.vy[i] * T, 4), z: r(t.z[i] + t.vz[i] * T, 4),
      vx: r(t.vx[i] / KMS_PCMYR, 2), vy: r(t.vy[i] / KMS_PCMYR, 2), vz: r(t.vz[i] / KMS_PCMYR, 2),
      absmag: r(t.absmag[i], 2),
      tempK: Math.round(tempOf(t, i) / 10) * 10,
      cluster: g.comp[k],
    };
    if (nm && nm[0] && nm[1]) o.alias = nm[1];
    if (t.hip && t.hip[i] > 0) o.hip = t.hip[i];
    if (t.sid) o.gaia_dr3 = t.sid[i];
    if (t.spectList && t.spect && t.spectList[t.spect[i]]) o.spect = t.spectList[t.spect[i]];
    return o;
  });
  return JSON.stringify({
    meta: {
      source: t.source,
      units: { position: 'parsec', velocity: 'km/s' },
      frame: 'heliocentric galactic: +x toward galactic centre, +y toward galactic rotation, +z toward north galactic pole',
      epoch: T ? `J2016 ${formatSpan(T)}` : 'J2016',
      regionRadiusPc: r(g.params.radius, 2),
      maxJumpPc: g.params.maxJump,
      linksPerStar: g.params.links,
    },
    stars,
    lanes: Array.from(g.ea, (a, e) => [a, g.eb[e], r(g.ew[e], 3)]),
  });
}

import { finalizeTable, type Meta, type StarTable } from './types';

const url = (path: string) => `${import.meta.env.BASE_URL}${path}`;

/** Loads the built-in catalogue: `stars.bin` (13 float32 columns, column-major) and `meta.json`. */
export async function loadBuiltin(): Promise<StarTable> {
  const [binRes, metaRes] = await Promise.all([fetch(url('stars.bin')), fetch(url('meta.json'))]);
  if (!binRes.ok) throw new Error(`stars.bin: HTTP ${binRes.status}`);
  if (!metaRes.ok) throw new Error(`meta.json: HTTP ${metaRes.status}`);
  const [bin, meta] = await Promise.all([binRes.arrayBuffer(), metaRes.json() as Promise<Meta>]);
  const n = meta.n;
  if (bin.byteLength !== n * 13 * 4) throw new Error('stars.bin does not match meta.json');
  const col = (name: string) => new Float32Array(bin, meta.cols.indexOf(name) * n * 4, n);
  const names: Record<number, [string, string]> = {};
  for (const k in meta.names) names[+k] = meta.names[k];
  return finalizeTable({
    n,
    x: col('x'), y: col('y'), z: col('z'),
    vx: col('vx'), vy: col('vy'), vz: col('vz'), hasrv: col('hasrv'),
    mag: col('mag'), absmag: col('absmag'), ci: col('ci'), gaia: col('gaia'),
    hip: col('hip'), spect: col('spect'), spectList: meta.spect, sid: null, names,
    ciLabel: 'B−V', isGaiaUpload: false,
    source: 'AT-HYG v3.2: Hipparcos and Tycho stars with Gaia DR3 distances',
  });
}

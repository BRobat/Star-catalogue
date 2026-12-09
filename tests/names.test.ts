import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NameIndex, starName } from '../src/data/names';
import { finalizeTable, type Meta } from '../src/data/types';

const meta = JSON.parse(readFileSync('public/meta.json', 'utf8')) as Meta;
const buf = readFileSync('public/stars.bin');
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const n = meta.n;
const col = (name: string) => new Float32Array(ab, meta.cols.indexOf(name) * n * 4, n);
const names: Record<number, [string, string]> = {};
for (const k in meta.names) names[+k] = meta.names[k];
const table = finalizeTable({
  n, x: col('x'), y: col('y'), z: col('z'), vx: col('vx'), vy: col('vy'), vz: col('vz'), hasrv: col('hasrv'),
  mag: col('mag'), absmag: col('absmag'), ci: col('ci'), gaia: col('gaia'), hip: col('hip'), spect: col('spect'),
  spectList: meta.spect, sid: null, names, ciLabel: 'B−V', isGaiaUpload: false, source: 'test',
});
const idx = new NameIndex(table);

describe('NameIndex', () => {
  it('finds proper names, prefixes and catalogue names', () => {
    expect(starName(table, idx.find('betelgeuse')).name).toBe('Betelgeuse');
    expect(starName(table, idx.find('Betel')).name).toBe('Betelgeuse');
    expect(idx.find('Alp Ori')).toBe(idx.find('Betelgeuse'));
    expect(idx.byName('Gl 710')).toBeGreaterThan(0);
  });
  it('looks up Hipparcos numbers', () => {
    const i = idx.find('HIP 32349'); // Sirius
    expect(starName(table, i).name).toBe('Sirius');
  });
  it('calls the Sun "Sun" and finds it by both names', () => {
    expect(starName(table, 0).name).toBe('Sun');
    expect(idx.find('sun')).toBe(0);
    expect(idx.find('sol')).toBe(0);
    expect(table.home).toBe(0);
  });
  it('returns nothing for unknown names', () => {
    expect(idx.search('zzzz')).toEqual([]);
  });
});

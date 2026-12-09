import { describe, expect, it } from 'vitest';
import { parseGaiaCsv, splitCsvLine } from '../src/data/gaiaCsv';

describe('splitCsvLine', () => {
  it('handles quotes and escaped quotes', () => {
    expect(splitCsvLine('a,b,c')).toEqual(['a', 'b', 'c']);
    expect(splitCsvLine('"x,y",2,"say ""hi"""')).toEqual(['x,y', '2', 'say "hi"']);
  });
});

describe('parseGaiaCsv', () => {
  // the galactic centre direction (RA 266.405°, Dec −28.936°) should land on +x
  const csv = [
    '"source_id","ra","dec","parallax","phot_g_mean_mag","bp_rp","pmra","pmdec","radial_velocity"',
    '1,266.405,-28.936,100,5,0.8,0,0,10',
    '2,10,10,-1,5,0.8,,,',
    '3,20,20,50,7,,1,1,',
  ].join('\n');
  const out = parseGaiaCsv(csv);
  it('keeps rows with a positive parallax', () => {
    expect(out.n).toBe(2);
    expect(out.skipped).toBe(1);
    expect(out.noColour).toBe(1);
    expect(out.sid).toEqual(['1', '3']);
  });
  it('converts to galactic coordinates in pc', () => {
    expect(out.x[0]).toBeCloseTo(10, 2);
    expect(Math.abs(out.y[0])).toBeLessThan(0.01);
    expect(Math.abs(out.z[0])).toBeLessThan(0.01);
    expect(out.absmag[0]).toBeCloseTo(5, 5); // at 10 pc, absolute = apparent
  });
  it('a pure radial velocity points away from the Sun', () => {
    expect(out.vx[0]).toBeGreaterThan(10);
    expect(out.hasrv[0]).toBe(1);
    expect(out.hasrv[1]).toBe(0);
  });
  it('reports missing columns', () => {
    expect(() => parseGaiaCsv('ra,dec\n1,2')).toThrow(/parallax, phot_g_mean_mag/);
  });
});

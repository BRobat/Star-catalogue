import { describe, expect, it } from 'vitest';
import { apparentMag, bvToRgb, bvToTemp, galacticLB, luminosity } from '../src/lib/astro';

describe('astro', () => {
  it('Sun-like B−V gives a Sun-like temperature', () => {
    expect(bvToTemp(0.65)).toBeGreaterThan(5500);
    expect(bvToTemp(0.65)).toBeLessThan(6000);
  });
  it('blue stars are bluer than red ones', () => {
    const hot = bvToRgb(-0.3), cool = bvToRgb(1.8);
    expect(hot[2]).toBeGreaterThan(cool[2]);
    expect(cool[0]).toBeGreaterThanOrEqual(hot[0]);
  });
  it('distance modulus and luminosity', () => {
    expect(apparentMag(4.83, 10)).toBeCloseTo(4.83);
    expect(apparentMag(0, 100)).toBeCloseTo(5);
    expect(luminosity(4.83)).toBeCloseTo(1);
    expect(luminosity(-0.17)).toBeCloseTo(100, 0);
  });
  it('galactic l, b', () => {
    expect(galacticLB(1, 0, 0)).toEqual({ l: 0, b: 0 });
    const r = galacticLB(0, 1, 1)!;
    expect(r.l).toBeCloseTo(90);
    expect(r.b).toBeCloseTo(45);
    expect(galacticLB(0, 0, 0)).toBeNull();
  });
});

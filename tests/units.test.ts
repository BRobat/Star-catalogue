import { describe, expect, it } from 'vitest';
import { formatDistance, formatEpoch, formatSpan, fromUnit, plural, toUnit } from '../src/lib/units';
import { sliderToTime, timeToSlider, sliderToDistLimit, distLimitToSlider, neighbourPcToSlider, sliderToNeighbourPc } from '../src/lib/sliders';

describe('formatDistance', () => {
  it('uses the chosen unit', () => {
    expect(formatDistance(1.3012, 'ly')).toBe('4.2 ly');
    expect(formatDistance(1.3012, 'pc')).toBe('1.30 pc');
    expect(formatDistance(100, 'ly')).toBe('326 ly');
    expect(formatDistance(5000, 'pc')).toBe('5.00 kpc');
  });
  it('switches to AU for tiny distances', () => {
    expect(formatDistance(0.05, 'ly')).toBe('0.2 ly');
    expect(formatDistance(0.005, 'pc')).toBe('1,031 AU');
    expect(formatDistance(1e-7, 'ly')).toBe('< 1 AU');
  });
  it('round-trips unit conversion', () => {
    expect(fromUnit(toUnit(12.3, 'ly'), 'ly')).toBeCloseTo(12.3);
  });
});

describe('time', () => {
  it('formats spans and epochs', () => {
    expect(formatSpan(0)).toBe('Today');
    expect(formatSpan(1.21)).toBe('+1.210 Myr');
    expect(formatSpan(-0.0005)).toBe('−500 yr');
    expect(formatEpoch(0)).toBe('Gaia epoch, 2016');
    expect(formatEpoch(-0.003)).toBe('985 BC');
    expect(formatEpoch(2)).toBe('2,000,000 years from now');
  });
  it('time slider is invertible', () => {
    for (const t of [-5, -1.2, 0, 0.3, 5]) expect(sliderToTime(timeToSlider(t))).toBeCloseTo(t, 1);
  });
});

describe('sliders', () => {
  it('distance limit: top of the track means no limit', () => {
    expect(sliderToDistLimit(1000, 5000)).toBe(Infinity);
    expect(distLimitToSlider(Infinity, 5000)).toBe(1000);
    const v = distLimitToSlider(30, 5000);
    expect(sliderToDistLimit(v, 5000)).toBeGreaterThan(28);
    expect(sliderToDistLimit(v, 5000)).toBeLessThan(32);
  });
  it('neighbour radius spans 10 ly to about 3,200 ly', () => {
    expect(sliderToNeighbourPc(0) * 3.26156).toBeCloseTo(10);
    expect(neighbourPcToSlider(sliderToNeighbourPc(400))).toBe(400);
  });
});

it('plural', () => {
  expect(plural(1, 'star')).toBe('1 star');
  expect(plural(2431, 'star')).toBe('2,431 stars');
});

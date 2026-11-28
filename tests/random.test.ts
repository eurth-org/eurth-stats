import { describe, expect, it } from 'vitest';
import { checkNation } from '../src/stats/check';
import { decodeLink, encodeLink } from '../src/stats/link';
import { INPUT_KEYS, cleanNation, inputSpec } from '../src/stats/model';
import { randomNation } from '../src/stats/random';
import { SNAPSHOT } from '../src/stats/snapshot';

/** A stream of numbers that is the same on every run. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// One stream for all the rolls, as a visitor pressing Random over and over would have.
const dice = seeded(2026);
const rolls = Array.from({ length: 400 }, () => randomNation(dice));

describe('a random nation', () => {
  it('is the same for the same roll of the dice', () => {
    expect(randomNation(seeded(42))).toEqual(randomNation(seeded(42)));
    expect(randomNation(seeded(42))).not.toEqual(randomNation(seeded(43)));
  });

  it('has a made-up name, never a real country’s', () => {
    const real = new Set(SNAPSHOT.countries.map((country) => country.name.toLowerCase()));
    for (const nation of rolls) {
      expect(nation.name).toMatch(/^[A-Z][A-Za-z ]+ of [A-Z][a-z]+$/);
      const place = nation.name.split(' of ')[1]!.toLowerCase();
      expect(real.has(place)).toBe(false);
    }
    expect(new Set(rolls.map((nation) => nation.name)).size).toBeGreaterThan(60);
  });

  it('comes in by the same door as any other nation: clean, in bounds, and whole after a trip through the link', () => {
    for (const nation of rolls) {
      expect(cleanNation(nation)).toEqual(nation);
      expect(decodeLink(encodeLink(nation)).nation).toEqual(nation);
      for (const key of INPUT_KEYS) {
        const value = nation.inputs[key];
        if (value === undefined) continue;
        const spec = inputSpec(key);
        expect(value).toBeGreaterThanOrEqual(spec.min);
        expect(value).toBeLessThanOrEqual(spec.max);
        if (spec.integer) expect(Number.isInteger(value)).toBe(true);
      }
    }
  });

  it('always has the numbers most checks need, written the way a person would write them', () => {
    for (const nation of rolls) {
      for (const key of ['population', 'area', 'gdp', 'lifeExpectancy', 'fertility', 'urbanShare'] as const) expect(nation.inputs[key]).toBeDefined();
      expect(nation.inputs.population!).toBeGreaterThan(0);
      expect(String(nation.inputs.fertility)).toMatch(/^\d+(\.\d)?$/);
      expect(Number(nation.inputs.gdp!.toPrecision(3))).toBe(nation.inputs.gdp);
    }
  });

  it('hangs together: never a capital larger than its towns, and never numbers that can’t be true together', () => {
    for (const nation of rolls) {
      const { population, urbanShare, capitalPopulation } = nation.inputs;
      if (capitalPopulation !== undefined) expect(capitalPopulation).toBeLessThanOrEqual(population! * (urbanShare! / 100));
      const report = checkNation(nation.inputs);
      expect(report.checks.length).toBeGreaterThanOrEqual(5);
      expect(report.pyramid).toBeDefined();
      for (const check of report.checks) expect(check.impossible).toBe(false);
    }
  });

  it('is mostly plausible, with something to look at often enough', () => {
    const reports = rolls.map((nation) => checkNation(nation.inputs));
    const plausible = reports.reduce((sum, report) => sum + report.counts.plausible, 0);
    const all = reports.reduce((sum, report) => sum + report.checks.length, 0);
    expect(plausible / all).toBeGreaterThan(0.75);
    const withSomething = reports.filter((report) => report.counts.stretch + report.counts.unlikely > 0).length;
    expect(withSomething / reports.length).toBeGreaterThan(0.3);
  });

  it('survives a snapshot with nothing to start from, and dice that misbehave', () => {
    const empty = randomNation(seeded(1), { ...SNAPSHOT, countries: [] });
    expect(empty.inputs).toEqual({});
    expect(empty.name).not.toBe('');
    for (const bad of [() => 1, () => -1, () => Number.NaN, () => Number.POSITIVE_INFINITY]) {
      const nation = randomNation(bad);
      expect(cleanNation(nation)).toEqual(nation);
      expect(nation.name).not.toContain('undefined');
    }
  });
});

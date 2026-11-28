import { describe, expect, it } from 'vitest';
import { showCheck, showPyramid } from '../src/content/show';
import { VERDICT_ICON } from '../src/stats/card';
import { CHECKS, checkNation } from '../src/stats/check';
import { EXAMPLES, findExample } from '../src/stats/examples';
import { ANATOMY_ALT, FIGURE_WIDTH, anatomyFigure, barFigure, describeCheck, pictureUrl, pyramidFigure, tileFigure, type Figure } from '../src/stats/figures';
import { decodeLink } from '../src/stats/link';
import { cleanNation } from '../src/stats/model';

const teland = findExample('teland')!.nation;
const vast = findExample('vast')!.nation;
const report = checkNation(teland.inputs);

/** Everything a figure draws stays inside it, and nothing in it is a sum gone wrong. */
function sound(figure: Figure): void {
  expect(figure.width).toBe(FIGURE_WIDTH);
  expect(figure.svg.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FIGURE_WIDTH} ${figure.height}"`)).toBe(true);
  expect(figure.svg.endsWith('</svg>')).toBe(true);
  expect(figure.svg).not.toMatch(/NaN|undefined|Infinity/);
  expect(figure.alt.length).toBeGreaterThan(20);
  for (const match of figure.svg.matchAll(/<(?:text|rect|circle) [^>]*?\b(?:x|cx)="([-\d.]+)"[^>]*?\b(?:y|cy)="([-\d.]+)"/g)) {
    expect(Number(match[1])).toBeGreaterThanOrEqual(0);
    expect(Number(match[1])).toBeLessThanOrEqual(figure.width);
    expect(Number(match[2])).toBeGreaterThanOrEqual(0);
    expect(Number(match[2])).toBeLessThanOrEqual(figure.height);
  }
  // Type large enough to read when two figures stand side by side.
  for (const match of figure.svg.matchAll(/font-size="([\d.]+)"/g)) expect(Number(match[1])).toBeGreaterThanOrEqual(18);
}

describe('a check as a picture', () => {
  it('is sound for every check of every example, at both sizes', () => {
    let drawn = 0;
    for (const example of EXAMPLES) {
      for (const check of checkNation(example.nation.inputs).checks) {
        sound(barFigure(check));
        sound(barFigure(check, { detail: 'small' }));
        drawn += 1;
      }
    }
    expect(drawn).toBeGreaterThan(60);
  });

  it('shows the name, the value, the typical band, the countries at each end and the verdict as a word and an icon', () => {
    const growth = report.checks.find((check) => check.id === 'growth')!;
    const figure = barFigure(growth);
    for (const words of ['GDP growth', '6.5% a year', 'Typical: 0.66 to 5.8% a year', 'Japan', 'Guyana', 'Stretch']) expect(figure.svg).toContain(`>${words}</text>`);
    expect(figure.svg).toContain(String(VERDICT_ICON.stretch.icon[4]));
    expect(figure.alt).toBe(describeCheck(growth));
    expect(figure.alt).toMatch(/^GDP growth: 6\.5% a year\. Stretch\. High for a country of similar income/);
  });

  it('keeps only the name, the value and the verdict when small', () => {
    const density = report.checks.find((check) => check.id === 'density')!;
    const small = barFigure(density, { detail: 'small' });
    expect(small.height).toBeLessThan(barFigure(density).height);
    expect(small.svg).toContain('>Population density</text>');
    expect(small.svg).toContain('>Plausible</text>');
    expect(small.svg).not.toContain('Typical:');
  });

  it('draws a round marker inside the real spread and a square one beyond it', () => {
    const inside = barFigure(report.checks.find((check) => check.id === 'density')!);
    expect(inside.svg).toContain('<circle ');
    const beyond = checkNation(vast.inputs).checks.find((check) => check.bar.beyond !== null)!;
    const figure = barFigure(beyond);
    expect(figure.svg).not.toContain('<circle ');
    expect(figure.svg).toContain('>Unlikely</text>');
  });

  it('has a picture for every check the tool runs', () => {
    const seen = new Set(EXAMPLES.flatMap((example) => checkNation(example.nation.inputs).checks.map((check) => check.id)));
    for (const spec of CHECKS) expect(seen.has(spec.id)).toBe(true);
  });
});

describe('the bar with its parts named', () => {
  it('names the marker, the band and the spread, and describes itself', () => {
    const figure = anatomyFigure();
    sound(figure);
    for (const words of ['How to read a bar', 'Your nation', 'Typical band: nine in ten', 'Full spread: lowest country to highest']) expect(figure.svg).toContain(`>${words}</text>`);
    expect(figure.alt).toBe(ANATOMY_ALT);
    expect(ANATOMY_ALT).toContain('a stretch');
  });
});

describe('a pyramid as a picture', () => {
  it('has a bar for men and one for women in every age band, with the ages between', () => {
    const figure = pyramidFigure(report.pyramid!, 'Teland by age');
    sound(figure);
    expect((figure.svg.match(/<rect /g) ?? []).length).toBe(1 + 9 * 2);
    for (const words of ['Teland by age', 'Men', 'Women', 'Age', '0–9', '80+']) expect(figure.svg).toContain(`>${words}</text>`);
    expect(figure.svg).toMatch(/>Median age \d+, \d+% under 15, \d+% over 64<\/text>/);
    expect(figure.alt).toMatch(/^Teland by age\. Estimated age structure: /);
  });

  it('drops the labels when small, and still tells men from women by fill and outline', () => {
    const small = pyramidFigure(report.pyramid!, 'Population pyramid', { detail: 'small' });
    sound(small);
    expect(small.svg).not.toContain('>Men</text>');
    expect((small.svg.match(/stroke-width="2"/g) ?? []).length).toBe(9);
  });

  it('is wide at the base for many births and narrow for few', () => {
    const base = (fertility: number, lifeExpectancy: number): number => {
      const pyramid = checkNation({ fertility, lifeExpectancy }).pyramid!;
      return pyramid.bands[0]!.male / pyramid.widest;
    };
    expect(base(5.2, 58)).toBe(1);
    expect(base(1.3, 84)).toBeLessThan(0.8);
  });
});

describe('a nation as a tile', () => {
  it('is sound for every example, with its name, its counts and a few bars', () => {
    for (const example of EXAMPLES) {
      const result = checkNation(example.nation.inputs);
      const figure = tileFigure(example.nation, result);
      sound(figure);
      expect(figure.height).toBe(290);
      expect(figure.svg).toContain(`>${example.nation.name}</text>`);
      const bars = (figure.svg.match(/stroke-width="3"/g) ?? []).length;
      expect(bars).toBeGreaterThanOrEqual(Math.min(3, result.checks.length));
      expect(bars).toBeLessThanOrEqual(5);
    }
  });

  it('puts the counts on a second line when three won’t fit on one', () => {
    const figure = tileFigure(vast, checkNation(vast.inputs));
    const counts = [...figure.svg.matchAll(/y="([\d.]+)"[^>]*>\d+ (?:plausible|stretch|unlikely)<\/text>/g)].map((match) => Number(match[1]));
    expect(counts).toHaveLength(3);
    expect(new Set(counts).size).toBe(2);
  });

  it('never lets a name become markup, and cuts a long one short', () => {
    const nation = cleanNation({ name: '<script>alert(1)</script> & "Sons"', inputs: { lifeExpectancy: 70 } });
    const figure = tileFigure(nation, checkNation(nation.inputs));
    expect(figure.svg).not.toContain('<script');
    expect(figure.svg).toContain('&lt;script&gt;');
    const long = tileFigure({ name: 'W'.repeat(80), inputs: {} }, checkNation({}));
    expect(long.svg).toContain('…</text>');
    expect(long.svg).toContain('>Nothing to check yet</text>');
  });
});

describe('what the written pages show', () => {
  it('turns a picture into an address an image can show, with nothing fetched', () => {
    const url = pictureUrl(anatomyFigure());
    expect(url.startsWith('data:image/svg+xml;charset=utf-8,%3Csvg')).toBe(true);
    expect(pictureUrl('<svg/>')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E');
  });

  it('gives a check with the link that opens the same numbers in the checker', () => {
    const shown = showCheck({ population: 4_000_000, area: 10_000 }, 'density');
    expect(shown.word).toBe('Plausible');
    expect(shown.verdict).toBe('plausible');
    expect(shown.alt).toMatch(/^Population density: 400 per km²\. Plausible\./);
    expect(shown.href.startsWith('/?v=1&')).toBe(true);
    expect(decodeLink(shown.href.slice(1)).nation.inputs).toEqual({ population: 4_000_000, area: 10_000 });
  });

  it('judges the same number differently among different peers, which is what the guide’s pairs show', () => {
    expect(showCheck({ population: 800_000_000, area: 2_000_000 }, 'density').verdict).not.toBe('plausible');
    expect(showCheck({ population: 20_000_000, gdp: 20e9, growth: 6.2 }, 'growth').verdict).toBe('plausible');
    expect(showCheck({ population: 20_000_000, gdp: 1e12, growth: 6.2 }, 'growth').verdict).toBe('stretch');
    expect(showCheck({ population: 2_000_000, capitalPopulation: 800_000 }, 'capitalShare').verdict).toBe('plausible');
    expect(showCheck({ population: 200_000_000, capitalPopulation: 80_000_000 }, 'capitalShare').verdict).toBe('unlikely');
    expect(showCheck({ population: 20_000_000, gdp: 20e9, gdpPpp: 60e9 }, 'priceLevel').verdict).toBe('plausible');
    expect(showCheck({ population: 20_000_000, gdp: 20e9, gdpPpp: 20e9 }, 'priceLevel').verdict).toBe('unlikely');
    expect(showCheck({ population: 10_000_000, military: 50_000 }, 'militaryPer1000').verdict).toBe('plausible');
    expect(showCheck({ population: 10_000_000, military: 450_000 }, 'militaryPer1000').verdict).toBe('stretch');
  });

  it('stops the build when asked for a check the numbers don’t give', () => {
    expect(() => showCheck({ population: 1000 }, 'density')).toThrow(/give no density check/);
    expect(() => showPyramid(0.1, 50, 'Too few')).toThrow(/No pyramid/);
    expect(showPyramid(2.1, 78, 'Level').alt).toMatch(/^Level\. Estimated age structure/);
  });
});

// A random nation, for the Random button: the quickest way in for a newcomer.
//
// The numbers are not drawn out of thin air, where they would rarely agree
// with each other. Each roll starts from one real country's row of the
// snapshot and moves every number a little, so the result hangs together the
// way a real country does: a rich nation gets long lives and small families
// with it. One number in three rolls is then pushed further out, so there is
// usually something to look at. The real country is never named.

import { cleanNation, inputSpec, type InputKey, type Nation } from './model';
import { FERTILITY_MAX } from './pyramid';
import { SNAPSHOT, valueOf, type Country, type Metric, type Snapshot } from './snapshot';

const FORMS = [
  'Republic of',
  'Kingdom of',
  'Commonwealth of',
  'Grand Duchy of',
  'Free State of',
  'Federation of',
  'Principality of',
  'United Provinces of',
  'Union of',
] as const;

const PLACES = [
  'Aldermoor', 'Brenwick', 'Corvane', 'Dravenholt', 'Estmere', 'Fennmark', 'Garrowdale', 'Hesperby',
  'Ilsenmark', 'Kessring', 'Merrowdale', 'Norhaven', 'Oskerry', 'Quillon', 'Rosmere', 'Sundholm',
  'Tarnwick', 'Ulvershaw', 'Varnholt', 'Westermark', 'Yarrowfell', 'Zelmark',
] as const;

/** Where each input comes from in the snapshot. */
const SOURCE: { readonly [K in InputKey]: Metric } = {
  population: 'population',
  area: 'area',
  gdp: 'gdp',
  gdpPpp: 'gdpPpp',
  growth: 'growth',
  lifeExpectancy: 'lifeExpectancy',
  fertility: 'fertility',
  urbanShare: 'urbanShare',
  capitalPopulation: 'largestCity',
  military: 'military',
  militarySpending: 'militarySpending',
  governmentSpending: 'governmentSpending',
};

/** The numbers a roll may push out of line, and how far: each is multiplied by one of these. */
const PUSHES: readonly { key: InputKey; by: readonly number[] }[] = [
  { key: 'growth', by: [2.2, 3] },
  { key: 'military', by: [3, 6] },
  { key: 'militarySpending', by: [2.5, 4] },
  { key: 'fertility', by: [1.6, 2] },
  { key: 'capitalPopulation', by: [2, 3] },
  { key: 'area', by: [0.15, 0.3] },
];

/** A country is a fair start when it has the numbers most checks need. */
function usable(country: Country): boolean {
  return (['population', 'area', 'gdp', 'lifeExpectancy', 'fertility', 'urbanShare'] as const).every(
    (metric) => valueOf(country, metric) !== undefined,
  );
}

function significant(value: number, digits: number): number {
  return value === 0 ? 0 : Number(value.toPrecision(digits));
}

/** How each input is rounded: the way someone would write it down. */
function tidy(key: InputKey, value: number): number {
  switch (key) {
    case 'population':
    case 'capitalPopulation':
    case 'military':
      return Math.max(0, Math.round(significant(value, 3)));
    case 'area':
    case 'gdp':
    case 'gdpPpp':
      return significant(value, 3);
    default:
      return Math.round(value * 10) / 10;
  }
}

/**
 * A random nation with every number filled in that the starting country has.
 * `random` gives numbers from 0 up to 1, as Math.random does; pass one of your
 * own for a roll that can be repeated.
 */
export function randomNation(random: () => number = Math.random, snapshot: Snapshot = SNAPSHOT): Nation {
  const draw = (): number => {
    const value = random();
    return Number.isFinite(value) ? Math.min(Math.max(value, 0), 0.999999) : 0;
  };
  const pick = <T>(items: readonly T[]): T => items[Math.floor(draw() * items.length)] as T;

  const pool = snapshot.countries.filter(usable);
  const name = `${pick(FORMS)} ${pick(PLACES)}`;
  if (pool.length === 0) return { name, inputs: {} };
  const start = pick(pool);

  // The whole country a third smaller to twice the size, keeping its shape...
  const size = 0.65 + draw() * 1.35;
  const sized = new Set<InputKey>(['population', 'area', 'gdp', 'gdpPpp', 'capitalPopulation', 'military']);
  const inputs: { [K in InputKey]?: number } = {};
  for (const key of Object.keys(SOURCE) as InputKey[]) {
    const real = valueOf(start, SOURCE[key]);
    if (real === undefined) continue;
    // ...and each number a little off on its own: sizes by up to a sixth, rates by up to a tenth.
    const wobble = sized.has(key) ? 0.85 + draw() * 0.3 : 0.9 + draw() * 0.2;
    inputs[key] = real * wobble * (sized.has(key) ? size : 1);
  }

  if (draw() < 1 / 3) {
    const push = pick(PUSHES);
    const value = inputs[push.key];
    if (value !== undefined) inputs[push.key] = value * pick(push.by);
  }

  // Never a capital larger than its towns, or a nation without people.
  const { population, urbanShare, capitalPopulation } = inputs;
  if (population !== undefined && capitalPopulation !== undefined) {
    const towns = population * ((urbanShare ?? 100) / 100);
    inputs.capitalPopulation = Math.min(capitalPopulation, towns * 0.9);
  }

  // Nor families larger than the pyramid can draw.
  if (inputs.fertility !== undefined) inputs.fertility = Math.min(inputs.fertility, FERTILITY_MAX - 1);

  // Nor a military that outspends the government it serves.
  const { militarySpending, governmentSpending } = inputs;
  if (militarySpending !== undefined && governmentSpending !== undefined) {
    inputs.militarySpending = Math.min(militarySpending, governmentSpending * 0.8);
  }

  const tidied: { [K in InputKey]?: number } = {};
  for (const key of Object.keys(inputs) as InputKey[]) {
    const value = inputs[key];
    if (value === undefined) continue;
    // Held inside the input's own limits: a share that wobbled past 100% is 100%.
    const { min, max } = inputSpec(key);
    tidied[key] = tidy(key, Math.min(Math.max(value, min), max));
  }
  // The same door every other nation comes in by: anything out of bounds is dropped.
  return cleanNation({ name, inputs: tidied });
}

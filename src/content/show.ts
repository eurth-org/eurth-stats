// What the written pages show: a check or a pyramid as a picture, with the
// link that opens the same numbers in the checker. Everything is worked out
// when the site is built, from the same code the checker runs, so a picture,
// its caption's verdict and its link can't drift apart. Asking for a check
// the numbers don't give stops the build, on purpose.

import { VERDICT_WORD, checkNation, type Check, type CheckId, type Verdict } from '../stats/check';
import { barFigure, pictureUrl, pyramidFigure, type Figure } from '../stats/figures';
import { encodeLink } from '../stats/link';
import { cleanInputs, type Inputs } from '../stats/model';

export interface Shown {
  /** The picture, as an address an <img> can show. */
  src: string;
  alt: string;
  width: number;
  height: number;
  /** The same numbers, opened in the checker. */
  href: string;
}

export interface ShownCheck extends Shown {
  check: Check;
  verdict: Verdict;
  /** "Plausible", "Stretch" or "Unlikely". */
  word: string;
}

function shown(figure: Figure, inputs: Inputs): Shown {
  return { src: pictureUrl(figure), alt: figure.alt, width: figure.width, height: figure.height, href: `/?${encodeLink({ name: '', inputs })}` };
}

/** One check of a nation with these numbers, as a picture. */
export function showCheck(raw: Inputs, id: CheckId, detail: 'full' | 'small' = 'full'): ShownCheck {
  const inputs = cleanInputs(raw);
  const check = checkNation(inputs).checks.find((entry) => entry.id === id);
  if (!check) throw new Error(`These numbers give no ${id} check: ${JSON.stringify(raw)}`);
  return { ...shown(barFigure(check, { detail }), inputs), check, verdict: check.verdict, word: VERDICT_WORD[check.verdict] };
}

/** The estimated pyramid for a fertility rate and a life expectancy, as a picture. */
export function showPyramid(fertility: number, lifeExpectancy: number, title: string, detail: 'full' | 'small' = 'full'): Shown {
  const inputs = cleanInputs({ fertility, lifeExpectancy });
  const pyramid = checkNation(inputs).pyramid;
  if (!pyramid) throw new Error(`No pyramid for a fertility of ${fertility} and a life expectancy of ${lifeExpectancy}`);
  return shown(pyramidFigure(pyramid, title, { detail }), inputs);
}

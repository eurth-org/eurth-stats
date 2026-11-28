// Pictures for the written pages: one check as a range bar, the parts of a
// bar named, a population pyramid, and a small card for an example nation.
// They are drawn when the site is built, by the same code that does the sums,
// so a picture in the guide always shows what the checker would show.
//
// Each is SVG text 480 wide, with type large enough to read when two stand
// side by side, and comes with the sentence that describes it (its `alt`).
// The colours are the tokens' plain values, as on the results card.

import { MONO, SANS, VERDICT_ICON, cardPalette, cardRows, escape, fit, icon, round, type CardPalette } from './card';
import { VERDICTS, VERDICT_WORD, type Bar, type Check, type Report, type Verdict } from './check';
import { describePyramid, shortDescription, titleOf } from './describe';
import type { Nation } from './model';
import type { Pyramid } from './pyramid';

export const FIGURE_WIDTH = 480;
const PAD = 24;

export interface Figure {
  svg: string;
  width: number;
  height: number;
  /** What the picture shows, in words: for the image's alt text. */
  alt: string;
}

export interface FigureOptions {
  /** "full" has every label; "small" keeps only what reads at the size of a glossary card. */
  detail?: 'full' | 'small';
  palette?: CardPalette;
}

interface TextOptions {
  fill?: string;
  weight?: number;
  family?: string;
  anchor?: 'start' | 'middle' | 'end';
}

function words(x: number, y: number, content: string, size: number, palette: CardPalette, more: TextOptions = {}): string {
  return `<text x="${round(x)}" y="${round(y)}" font-family="${more.family ?? SANS}" font-size="${size}" font-weight="${more.weight ?? 400}" fill="${more.fill ?? palette.ink}"${more.anchor && more.anchor !== 'start' ? ` text-anchor="${more.anchor}"` : ''}>${escape(content)}</text>`;
}

function frame(height: number, alt: string, palette: CardPalette, parts: string[]): Figure {
  const width = FIGURE_WIDTH;
  return {
    width,
    height,
    alt,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${palette.surface}"/>${parts.join('')}</svg>`,
  };
}

/** A range bar: the full spread, the typical band and the marker. A marker beyond every real country is square. */
function track(bar: Bar, verdict: Verdict, x: number, width: number, y: number, thick: number, palette: CardPalette): string[] {
  const at = (position: number): number => x + width * position;
  const radius = thick * 0.82;
  const marker = at(bar.marker);
  return [
    `<rect x="${round(at(bar.spreadStart))}" y="${round(y - thick / 2)}" width="${round(Math.max(thick, at(bar.spreadEnd) - at(bar.spreadStart)))}" height="${thick}" rx="${thick / 2}" fill="${palette.raised}" stroke="${palette.line}" stroke-width="1"/>`,
    `<rect x="${round(at(bar.bandStart))}" y="${round(y - thick / 2 - 1)}" width="${round(Math.max(thick, at(bar.bandEnd) - at(bar.bandStart)))}" height="${thick + 2}" rx="${thick / 2 + 1}" fill="${palette.raised}" stroke="${palette.lineStrong}" stroke-width="2"/>`,
    bar.beyond === null
      ? `<circle cx="${round(marker)}" cy="${round(y)}" r="${round(radius)}" fill="${palette[verdict]}" stroke="${palette.surface}" stroke-width="3"/>`
      : `<rect x="${round(marker - radius)}" y="${round(y - radius)}" width="${round(radius * 2)}" height="${round(radius * 2)}" rx="2" fill="${palette[verdict]}" stroke="${palette.surface}" stroke-width="3"/>`,
  ];
}

/** A verdict as its icon and its word, ending at `right`. */
function verdictMark(verdict: Verdict, right: number, baseline: number, size: number, palette: CardPalette): string[] {
  const word = VERDICT_WORD[verdict];
  const wide = word.length * size * 0.55;
  return [
    icon(VERDICT_ICON[verdict], right - wide - size * 1.35, baseline - size * 0.86, size, palette[verdict]),
    words(right, baseline, word, size, palette, { fill: palette[verdict], weight: 700, anchor: 'end' }),
  ];
}

/** What a check's picture says, in a sentence or two. */
export function describeCheck(check: Check): string {
  return `${check.label}: ${check.valueText}. ${VERDICT_WORD[check.verdict]}. ${check.reason}`;
}

/** One check as a picture: its name, its value, where it sits among real countries, and the verdict. */
export function barFigure(check: Check, options: FigureOptions = {}): Figure {
  const palette = options.palette ?? cardPalette('dark');
  const inner = FIGURE_WIDTH - PAD * 2;
  const right = FIGURE_WIDTH - PAD;
  const alt = describeCheck(check);

  if (options.detail === 'small') {
    return frame(196, alt, palette, [
      words(PAD, 46, fit(check.label, inner, 28), 28, palette, { weight: 700 }),
      words(PAD, 82, fit(check.valueText, inner, 24, 0.61), 24, palette, { family: MONO, fill: palette.muted }),
      ...track(check.bar, check.verdict, PAD + 16, inner - 32, 120, 18, palette),
      ...verdictMark(check.verdict, right, 174, 26, palette),
    ]);
  }

  const half = inner / 2 - 8;
  return frame(220, alt, palette, [
    words(PAD, 42, fit(check.label, inner, 24), 24, palette, { weight: 700 }),
    words(PAD, 72, fit(check.valueText, inner - 150, 20, 0.61), 20, palette, { family: MONO }),
    ...verdictMark(check.verdict, right, 72, 20, palette),
    words(PAD, 100, fit(`Typical: ${check.typical.text}`, inner, 19), 19, palette, { fill: palette.muted }),
    ...track(check.bar, check.verdict, PAD + 14, inner - 28, 134, 16, palette),
    words(PAD, 174, fit(sentenceStart(check.spread.lowest.name), half, 19), 19, palette, { fill: palette.muted }),
    words(right, 174, fit(sentenceStart(check.spread.highest.name), half, 19), 19, palette, { fill: palette.muted, anchor: 'end' }),
    words(PAD, 200, fit(check.spread.lowest.valueText, half, 18, 0.52), 18, palette, { fill: palette.muted }),
    words(right, 200, fit(check.spread.highest.valueText, half, 18, 0.52), 18, palette, { fill: palette.muted, anchor: 'end' }),
  ]);
}

function sentenceStart(name: string): string {
  return name.replace(/^the /, 'The ');
}

export const ANATOMY_ALT =
  'A range bar with its parts named. The whole track is the full spread, from the lowest real country to the highest. The outlined part in the middle is the typical band, where nine in ten countries sit. The dot is your nation: here it lies outside the band but inside the spread, which makes it a stretch.';

/** A range bar with its parts named: the picture that explains every other one. */
export function anatomyFigure(options: FigureOptions = {}): Figure {
  const palette = options.palette ?? cardPalette('dark');
  const inner = FIGURE_WIDTH - PAD * 2;
  const x = PAD + 14;
  const width = inner - 28;
  const bar: Bar = { marker: 0.82, bandStart: 0.26, bandEnd: 0.68, spreadStart: 0.04, spreadEnd: 0.96, beyond: null, clipped: { low: false, high: false } };
  const at = (position: number): number => round(x + width * position);
  const bracket = (from: number, to: number, y: number): string =>
    `<path d="M${at(from)} ${y - 6}V${y}H${at(to)}V${y - 6}" fill="none" stroke="${palette.muted}" stroke-width="2"/>`;
  return frame(244, ANATOMY_ALT, palette, [
    words(PAD, 42, 'How to read a bar', 24, palette, { weight: 700 }),
    words(at(bar.marker), 80, 'Your nation', 19, palette, { fill: palette.stretch, weight: 700, anchor: 'middle' }),
    `<path d="M${at(bar.marker)} 88V102" fill="none" stroke="${palette.stretch}" stroke-width="2"/>`,
    ...track(bar, 'stretch', x, width, 118, 16, palette),
    bracket(bar.bandStart, bar.bandEnd, 146),
    words((at(bar.bandStart) + at(bar.bandEnd)) / 2, 170, 'Typical band: nine in ten', 19, palette, { anchor: 'middle' }),
    bracket(bar.spreadStart, bar.spreadEnd, 196),
    words(FIGURE_WIDTH / 2, 222, 'Full spread: lowest country to highest', 19, palette, { fill: palette.muted, anchor: 'middle' }),
  ]);
}

/** An estimated pyramid as a picture: men on the left, filled; women on the right, outlined. */
export function pyramidFigure(pyramid: Pyramid, title: string, options: FigureOptions = {}): Figure {
  const palette = options.palette ?? cardPalette('dark');
  const small = options.detail === 'small';
  const inner = FIGURE_WIDTH - PAD * 2;
  const gap = small ? 12 : 72;
  const side = (inner - gap) / 2;
  const centre = FIGURE_WIDTH / 2;
  const rows = [...pyramid.bands].reverse();
  const rowHeight = small ? 17 : 23;
  const thick = small ? 12 : 15;
  const top = small ? 66 : 92;
  const alt = `${title}. ${describePyramid(pyramid)}`;
  const parts: string[] = [words(PAD, small ? 46 : 42, fit(title, inner, small ? 28 : 24), small ? 28 : 24, palette, { weight: 700 })];
  if (!small) {
    parts.push(
      words(centre - gap / 2, 76, 'Men', 19, palette, { fill: palette.muted, anchor: 'end' }),
      words(centre, 76, 'Age', 19, palette, { fill: palette.muted, anchor: 'middle' }),
      words(centre + gap / 2, 76, 'Women', 19, palette, { fill: palette.muted }),
    );
  }
  rows.forEach((band, index) => {
    const y = top + index * rowHeight;
    const men = Math.max(2, (band.male / pyramid.widest) * side);
    const women = Math.max(2, (band.female / pyramid.widest) * side);
    parts.push(
      `<rect x="${round(centre - gap / 2 - men)}" y="${y}" width="${round(men)}" height="${thick}" rx="2" fill="${palette.accent}"/>`,
      `<rect x="${round(centre + gap / 2 + 1)}" y="${y + 1}" width="${round(Math.max(2, women - 2))}" height="${thick - 2}" rx="2" fill="${palette.surface}" stroke="${palette.accent}" stroke-width="2"/>`,
    );
    if (!small) parts.push(words(centre, y + thick - 1, band.label, 18, palette, { family: MONO, fill: palette.muted, anchor: 'middle' }));
  });
  const bottom = top + rows.length * rowHeight;
  if (small) return frame(bottom + 14, alt, palette, parts);
  parts.push(
    words(PAD, bottom + 30, fit(`Median age ${Math.round(pyramid.medianAge)}, ${Math.round(pyramid.under15)}% under 15, ${Math.round(pyramid.over64)}% over 64`, inner, 19), 19, palette, {
      fill: palette.muted,
    }),
  );
  return frame(bottom + 52, alt, palette, parts);
}

/** A small card for a nation: its name, how it came out, and its first few bars. For a gallery tile. */
export function tileFigure(nation: Nation, report: Report, options: FigureOptions = {}): Figure {
  const palette = options.palette ?? cardPalette('dark');
  const inner = FIGURE_WIDTH - PAD * 2;
  const parts: string[] = [words(PAD, 46, fit(titleOf(nation), inner, 26), 26, palette, { weight: 700 })];
  // How it came out: each verdict's icon and count, on a second line when one won't hold them.
  let x = PAD;
  let line = 84;
  const counted = VERDICTS.filter((verdict) => report.counts[verdict] > 0);
  if (counted.length === 0) parts.push(words(PAD, line, 'Nothing to check yet', 22, palette, { fill: palette.muted, weight: 700 }));
  for (const verdict of counted) {
    const label = `${report.counts[verdict]} ${VERDICT_WORD[verdict].toLowerCase()}`;
    const wide = 29 + label.length * 12.4;
    if (x > PAD && x + wide > FIGURE_WIDTH - PAD) {
      x = PAD;
      line += 32;
    }
    parts.push(icon(VERDICT_ICON[verdict], x, line - 19, 22, palette[verdict]), words(x + 29, line, label, 22, palette, { fill: palette[verdict], weight: 700 }));
    x += wide + 20;
  }
  const wrapped = line > 84;
  const rows = cardRows(report.checks, 6).rows.slice(0, wrapped ? 4 : 5);
  rows.forEach((check, index) => {
    const y = line + 40 + index * 34;
    parts.push(icon(VERDICT_ICON[check.verdict], PAD, y - 11, 22, palette[check.verdict]), ...track(check.bar, check.verdict, PAD + 50, inner - 64, y, 12, palette));
  });
  return frame(290, shortDescription(nation, report), palette, parts);
}

/** A picture as an address an <img> can show, with nothing fetched from anywhere. */
export function pictureUrl(figure: Figure | string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(typeof figure === 'string' ? figure : figure.svg)}`;
}

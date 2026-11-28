import { describe, expect, it } from 'vitest';
import { checkNation } from '../src/stats/check';
import { findExample } from '../src/stats/examples';
import { MARKDOWN_COLUMNS, markdownReport } from '../src/stats/markdown';
import { cleanNation } from '../src/stats/model';

const teland = findExample('teland')!.nation;
const report = checkNation(teland.inputs);
const link = 'https://stats.eurth.org/?v=1&n=Republic+of+Teland&p=4.82e7';

describe('the Markdown export', () => {
  const text = markdownReport(teland, report, link);
  const lines = text.split('\n');

  it('opens with the nation and how it came out', () => {
    expect(lines[0]).toBe('# Republic of Teland: plausibility check');
    expect(lines[2]).toBe('**12 plausible, 1 stretch**, checked against real countries.');
  });

  it('gives the checks as a table, one row each', () => {
    const head = lines.indexOf(`| ${MARKDOWN_COLUMNS.join(' | ')} |`);
    expect(head).toBeGreaterThan(0);
    expect(lines[head + 1]).toBe('| --- | --- | --- | --- |');
    const rows = lines.slice(head + 2, head + 2 + report.checks.length);
    expect(rows).toHaveLength(13);
    for (const row of rows) expect(row).toMatch(/^\| .+ \| .+ \| (Plausible|Stretch|Unlikely) \| .+ \|$/);
    expect(rows[0]).toBe('| Population density | 94\\.1 per km² | Plausible | About the same as Spain\\. |');
    expect(lines[head + 2 + report.checks.length]).toBe('');
  });

  it('lists the sizes for scale and describes the pyramid', () => {
    expect(text).toContain('## For scale\n\n- **Population:** 48\\.2 million people\\. About the same as Spain\\.');
    expect(text).toMatch(/## Estimated age structure\n\n\d+% under 15, \d+% aged 15 to 64 and \d+% aged 65 or over; median age \d+; a shrinking population in the long run\\\./);
  });

  it('ends with the credit and the link that brings the nation back', () => {
    expect(text.endsWith(`gathered 14 November 2026\\. [Open this nation in Stats](${link}).\n`)).toBe(true);
    expect(markdownReport(teland, report).endsWith('gathered 14 November 2026\\.\n')).toBe(true);
  });

  it('only ever links to a plain https address', () => {
    for (const bad of ['javascript:alert(1)', 'http://stats.eurth.org/', 'https://stats.eurth.org/?n=a)b', 'https://stats.eurth.org/ x', '']) {
      expect(markdownReport(teland, report, bad)).not.toContain('](');
    }
  });

  it('never lets a name become markup', () => {
    const nation = cleanNation({ name: '# **Bold** [x](https://evil.example) <b>|</b>', inputs: { lifeExpectancy: 70 } });
    const out = markdownReport(nation, checkNation(nation.inputs), link);
    expect(out.split('\n')[0]).toBe('\\# \\*\\*Bold\\*\\* \\[x\\]\\(https://evil\\.example\\) \\<b\\>\\|\\</b\\>: plausibility check'.replace(/^/, '# '));
    expect(out).not.toContain('**Bold**');
    expect(out).not.toContain('[x](');
  });

  it('says so when there is nothing to check, with no table', () => {
    const empty = markdownReport({ name: '', inputs: {} }, checkNation({}));
    expect(empty).toContain('# This nation: plausibility check');
    expect(empty).toContain('Nothing to check yet: there are too few numbers.');
    expect(empty).not.toContain('## Checks');
    const sized = markdownReport({ name: 'Tiny', inputs: { population: 5000 } }, checkNation({ population: 5000 }));
    expect(sized).toContain('## For scale');
    expect(sized).not.toContain('## Checks');
  });
});

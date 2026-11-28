// The result as Markdown, for a post on the Eurth forum or a wiki: a heading,
// how it came out, the checks as a table, and the link that brings the nation
// back. A nation's name is typed by a visitor, so it is always written through
// markdownText(), and the table's cells through markdownTable(): neither can
// turn into markup.

import { markdownTable, markdownText } from '@eurth/style';
import { VERDICT_WORD, type Report } from './check';
import { describePyramid, titleOf } from './describe';
import type { Nation } from './model';
import { dateInWords } from './snapshot';

export const MARKDOWN_COLUMNS = ['Check', 'Value', 'Verdict', 'Why'] as const;

/** The whole result as Markdown. `link` is the nation's share link; without one, the closing line names no address. */
export function markdownReport(nation: Nation, report: Report, link?: string): string {
  const title = markdownText(titleOf(nation));
  const blocks: string[] = [`# ${title}: plausibility check`];

  blocks.push(
    report.checks.length === 0
      ? 'Nothing to check yet: there are too few numbers.'
      : `**${sentence(report.summary)}**, checked against real countries.`,
  );

  if (report.checks.length > 0) {
    blocks.push(
      '## Checks',
      markdownTable(
        [...MARKDOWN_COLUMNS],
        report.checks.map((check) => [check.label, check.valueText, VERDICT_WORD[check.verdict], check.reason]),
      ),
    );
  }

  if (report.scale.length > 0) {
    blocks.push('## For scale', report.scale.map((line) => `- **${markdownText(line.label)}:** ${markdownText(`${line.valueText}. ${line.comparison}`)}`).join('\n'));
  }

  if (report.pyramid) {
    blocks.push('## Estimated age structure', sentence(describePyramid(report.pyramid).replace(/^Estimated age structure: /, '')));
  }

  const credit = `Real-world ranges from World Bank and SIPRI data, gathered ${dateInWords(report.snapshotDate)}.`;
  // Only a plain https address goes inside the link's brackets, so nothing in it can close them early.
  const back = link !== undefined && /^https:\/\/[!-'*-~]+$/.test(link) ? ` [Open this nation in Stats](${link}).` : '';
  blocks.push(`${markdownText(credit)}${back}`);

  return `${blocks.join('\n\n')}\n`;
}

/** Text as Markdown reads it literally, starting with a capital. */
function sentence(text: string): string {
  return String(markdownText(text.charAt(0).toUpperCase() + text.slice(1)));
}

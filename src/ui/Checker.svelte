<script lang="ts">
  /*
   * The checker: one Svelte component, woken up on the start page.
   *   - The nation lives in the link (?v=1&p=…): read safely on arrival, kept in step after.
   *   - Nothing is stored: "save" is the link, a picture or the nation's profile file.
   *   - Results follow the numbers as they are typed; there is no button to press.
   *   - Numbers that belong together share a card, under a heading with an icon; so does each
   *     thing the results show.
   *   - Every verdict is a word and an icon, and the whole result has a written description.
   *   - The result leaves in two cards, as in Governmint: "Save & share" (the share row and the
   *     profile file) and "Export" (the result as text, Markdown first). The results card's own
   *     downloads sit beside its picture.
   *   - Only tokens and eu- classes: no colour, font or spacing of its own.
   * All the sums are in src/stats/, which knows nothing of the page.
   */
  import { faMarkdown } from '@fortawesome/free-brands-svg-icons';
  import {
    faCoins,
    faFileCsv,
    faFileExport,
    faHeartPulse,
    faImage,
    faListCheck,
    faPeopleGroup,
    faRotateLeft,
    faRulerCombined,
    faShareNodes,
    faShieldHalved,
    faUsers,
    type IconDefinition,
  } from '@fortawesome/free-solid-svg-icons';
  import { createProfile, getSection, setSection, type EurthProfile } from '@eurth/profile';
  import ProfileButtons from '@eurth/profile/ProfileButtons.svelte';
  import { PICTURE_SIZES, download, fileSlug, markdownText, niceWatcher, pictureFilename, svgToPicture, toast } from '@eurth/style';
  import ExportPanel, { type ExportFormat } from '@eurth/style/components/ExportPanel.svelte';
  import Icon from '@eurth/style/components/Icon.svelte';
  import Line from '@eurth/style/components/Line.svelte';
  import RandomButton from '@eurth/style/components/RandomButton.svelte';
  import ShareButtons from '@eurth/style/components/ShareButtons.svelte';
  import { lineAlert, lineCloseSquare, lineConfirmCircle, lineDownloadOutline, lineGaugeEmpty, type LineIcon } from '@eurth/style/line';
  import { onMount } from 'svelte';
  import { VERDICT_ICON, cardSvg } from '../stats/card';
  import { VERDICTS, VERDICT_WORD, checkNation } from '../stats/check';
  import { checksCsv } from '../stats/csv';
  import { describeNation, shortDescription, titleOf } from '../stats/describe';
  import { pictureUrl } from '../stats/figures';
  import { editable, percent } from '../stats/format';
  import { decodeLink, nationUrl } from '../stats/link';
  import { markdownReport } from '../stats/markdown';
  import { INPUTS, INPUT_SECTIONS, NAME_MAX, cleanName, countInputs, type InputKey, type Inputs, type Nation } from '../stats/model';
  import { parseInput } from '../stats/parse';
  import { fromProfile, impliedMilitarySpending, toStatsSection, withStatsSection, type GovernmentRead } from '../stats/profile';
  import { randomNation } from '../stats/random';
  import { dateInWords } from '../stats/snapshot';
  import PyramidChart from './PyramidChart.svelte';
  import RangeBar from './RangeBar.svelte';

  // Passed in by the page: browser code never imports eurth.config.mjs (see the note there).
  let { siteName, siteUrl }: { siteName: string; siteUrl: string } = $props();

  const SECTION_ICON: Record<string, IconDefinition> = { people: faPeopleGroup, lives: faHeartPulse, economy: faCoins, forces: faShieldHalved };
  const blank = (): Record<InputKey, string> => Object.fromEntries(INPUTS.map((spec) => [spec.key, ''])) as Record<InputKey, string>;

  let name = $state('');
  let texts = $state(blank());
  let profile = $state<EurthProfile | null>(null);
  let government = $state<GovernmentRead | null>(null);
  let ready = $state(false);
  let size = $state<(typeof PICTURE_SIZES)[number]['id']>('preview');
  const fields: Partial<Record<InputKey, HTMLInputElement>> = $state({});

  // What was typed, read the way people write numbers; anything unclear is refused with a reason.
  const read = $derived(new Map(INPUTS.map((spec) => [spec.key, { spec, result: parseInput(spec.key, texts[spec.key]) }])));
  const inputs = $derived(
    Object.fromEntries([...read.values()].flatMap(({ spec, result }) => (result.ok ? [[spec.key, result.value]] : []))) as Inputs,
  );
  const nation = $derived<Nation>({ name: cleanName(name), inputs });
  const report = $derived(checkNation(inputs));
  const title = $derived(titleOf(nation));
  const description = $derived(describeNation(nation, report));
  const host = $derived(new URL(siteUrl).host);
  // Before the page has loaded there is no address to read: the site's own, then.
  const link = $derived(nationUrl(ready ? `${location.origin}${location.pathname}` : `${siteUrl}/`, nation));
  const slug = $derived(fileSlug(nation.name, 'nation'));
  const implied = $derived(impliedMilitarySpending(inputs, government ?? undefined));
  // Whether there is anything a roll or a fresh start would throw away.
  const touched = $derived(name.trim() !== '' || INPUTS.some((spec) => texts[spec.key].trim() !== ''));
  const worked = $derived(report.checks.length > 0 || report.scale.length > 0);

  // The icon beside the nation's name follows how it came out, and draws itself when that changes:
  // the same three shapes as the verdicts, so it never rests on colour.
  const outcome = $derived<LineIcon>(
    report.checks.length === 0 ? lineGaugeEmpty : report.counts.unlikely > 0 ? lineCloseSquare : report.counts.stretch > 0 ? lineAlert : lineConfirmCircle,
  );

  function show(next: Nation) {
    name = next.name;
    const filled = blank();
    for (const spec of INPUTS) {
      const value = next.inputs[spec.key];
      if (value !== undefined) filled[spec.key] = editable(value);
    }
    texts = filled;
  }

  onMount(() => {
    // A link is someone else's input: decodeLink never throws, and every value is checked.
    const arrived = decodeLink(location.search);
    if (!arrived.empty) show(arrived.nation);
    if (arrived.newer) toast('That link comes from a newer Stats. It has read what it could.');
    ready = true;
  });

  // The address bar follows the numbers, so the link can be copied from there too. It waits for
  // a pause in the typing: browsers allow only so many address changes a second.
  $effect(() => {
    const address = link;
    if (!ready) return;
    const timer = setTimeout(() => history.replaceState(history.state, '', address), 300);
    return () => clearTimeout(timer);
  });

  // This tool's easter egg: a population of exactly 1.
  let told = false;
  $effect(() => {
    if (!ready) return;
    if (report.nationOfOne && !told) toast('A nation of one. Bold.');
    told = report.nationOfOne;
  });

  // The suite's wink: "Nice." when a number settles on 69.
  const watchLife = niceWatcher();
  const watchUrban = niceWatcher();
  $effect(() => watchLife(inputs.lifeExpectancy ?? Number.NaN, () => fields.lifeExpectancy));
  $effect(() => watchUrban(inputs.urbanShare ?? Number.NaN, () => fields.urbanShare));

  function roll() {
    const next = randomNation();
    show(next);
    government = null;
    toast(`${next.name}: see what holds up.`);
  }

  function startAgain() {
    show({ name: '', inputs: {} });
    government = null;
    toast('A blank slate.');
  }

  function loaded(next: EurthProfile) {
    profile = next;
    const found = fromProfile(next);
    government = found.government ?? null;
    if (found.found) show(found.nation);
    else if (found.nation.name !== '') name = found.nation.name;
    const who = found.nation.name || 'Your nation';
    toast(found.found ? `${who} is loaded.` : `${who} is loaded. It has no numbers yet: add some and save it again.`);
  }

  // What "Save profile" writes: the stats section and nothing else. Every other section, and any
  // key in ours that this version doesn't know, is carried over as it was.
  const saved = $derived.by(() => {
    if (countInputs(inputs) === 0) return profile;
    const base = profile ?? createProfile(nation.name || 'Unnamed nation');
    const section = toStatsSection(nation, report, new Date(), link);
    const merged = withStatsSection({ stats: getSection(base, 'stats') }, section).stats;
    return setSection(base, 'stats', merged as never);
  });

  const card = (width: number, height: number): string => cardSvg(nation, report, { width, height, host });
  const preview = $derived(pictureUrl(card(1200, 630)));

  // A picture is named for what the browser made: one that can't make WebP hands back a PNG.
  async function downloadCard(kind: 'svg' | 'png' | 'webp') {
    const chosen = PICTURE_SIZES.find((entry) => entry.id === size) ?? PICTURE_SIZES[0];
    const svg = card(chosen.width, chosen.height);
    const file = `${slug}-stats-${chosen.width}x${chosen.height}`;
    if (kind === 'svg') {
      download(svg, `${file}.svg`, 'image/svg+xml');
      toast('The card is yours.');
      return;
    }
    const asked = kind === 'webp' ? 'image/webp' : 'image/png';
    const picture = await svgToPicture(svg, { width: chosen.width, height: chosen.height, type: asked });
    const named = pictureFilename(file, picture, asked);
    download(picture, named.filename);
    toast(named.note ?? 'The card is yours.');
  }

  // The result as text, for the Export card: Markdown first (the forum takes it), then CSV.
  const formats: ExportFormat[] = [
    {
      id: 'markdown',
      label: 'Markdown',
      icon: faMarkdown,
      extension: 'md',
      type: 'text/markdown',
      help: 'For a post on the Eurth forum or a wiki: how it came out, the checks as a table, and the link back.',
      make: () => markdownReport(nation, report, link),
    },
    {
      id: 'csv',
      label: 'CSV',
      icon: faFileCsv,
      extension: 'csv',
      type: 'text/csv',
      help: 'For a spreadsheet: one row a check, with the numbers behind each verdict.',
      make: () => checksCsv(report),
    },
  ];

  // The forum topic: the name is typed by a visitor, so Markdown must read it literally.
  const forumBody = $derived(
    [
      `**${markdownText(title)}**, checked with [${siteName}](${link}): ${report.summary}.`,
      '',
      ...report.checks.map((check) => `- **${VERDICT_WORD[check.verdict]}**: ${check.label}, ${check.valueText}. ${check.reason}`),
    ].join('\n'),
  );
</script>

<div class="checker">
  <form class="controls" novalidate onsubmit={(event) => event.preventDefault()}>
    <div class="eu-row">
      <RandomButton onrandom={roll} guard={touched} what="nation" tip="A random nation, built on a real country’s numbers" />
      <button
        type="button"
        class={['eu-btn', touched && 'eu-btn--risky']}
        data-click="spin"
        data-tip={touched ? 'Clears your numbers' : undefined}
        onclick={startAgain}
      >
        <Icon icon={faRotateLeft} /> Start again
      </button>
    </div>

    {#each INPUT_SECTIONS as section, index (section.id)}
      <section class="eu-card" aria-labelledby="section-{section.id}">
        <h2 class="eu-card-title" id="section-{section.id}">
          <span class="eu-step">{index + 1}</span><Icon icon={SECTION_ICON[section.id] ?? faUsers} />
          {section.title}
        </h2>
        <p class="eu-help">{section.help}</p>

        {#if index === 0}
          <label class="eu-field">
            <span class="eu-label">Nation</span>
            <input class="eu-input" bind:value={name} maxlength={NAME_MAX} autocomplete="off" placeholder="Your nation’s name" />
          </label>
        {/if}

        <div class="grid">
          {#each section.keys as key (key)}
            {@const entry = read.get(key)}
            {#if entry}
              {@const { spec, result } = entry}
              {@const wrong = !result.ok && !result.empty}
              <div class="eu-field">
                <label class="eu-label" for="in-{spec.key}">{spec.label} <span class="unit">({spec.unitLabel})</span></label>
                <input
                  id="in-{spec.key}"
                  class="eu-input eu-input--data"
                  bind:this={fields[spec.key]}
                  bind:value={texts[spec.key]}
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                  aria-invalid={wrong ? 'true' : undefined}
                  aria-describedby="{wrong ? `error-${spec.key} ` : ''}help-{spec.key}"
                />
                {#if wrong}
                  <span class="eu-error" id="error-{spec.key}" role="alert">{result.message}</span>
                {/if}
                <span class="eu-help" id="help-{spec.key}">{spec.hint}</span>
              </div>
            {/if}
          {/each}
        </div>
      </section>
    {/each}
    <p class="eu-help">Every box is optional. Write numbers as you like: 48,200,000, 48.2 million, 1.94 trillion or 512k.</p>
  </form>

  <div class="results">
    <section class="eu-card" aria-labelledby="results-title">
      <h2 class="eu-card-title name" id="results-title"><Line icon={outcome} /> {title}</h2>
      <p class="summary" aria-live="polite" aria-atomic="true">
        {#if report.checks.length === 0}
          <span class="eu-muted">{report.summary}</span>
        {:else}
          {#each VERDICTS as verdict (verdict)}
            {#if report.counts[verdict] > 0}
              <span class="verdict {verdict}"><Icon icon={VERDICT_ICON[verdict]} /> {report.counts[verdict]} {VERDICT_WORD[verdict].toLowerCase()}</span>
            {/if}
          {/each}
        {/if}
      </p>
      {#if !worked}
        <p class="eu-muted">
          Enter two or three numbers and the checks appear here: population and area give density, population and GDP give GDP per person, and so on. Or press
          Random to see a nation taken apart.
        </p>
        <noscript><p class="eu-muted">The checker needs JavaScript to do its sums. The guide, the glossary and the data page read fine without it.</p></noscript>
      {/if}
    </section>

    {#if report.scale.length > 0}
      <section class="eu-card" aria-labelledby="scale-title">
        <h2 class="eu-card-title" id="scale-title"><Icon icon={faRulerCombined} /> For scale</h2>
        <ul class="scale">
          {#each report.scale as line (line.id)}
            <li>
              <span class="what">{line.label} <span class="eu-data">{line.valueText}</span></span>
              <span class="eu-muted">{line.comparison}</span>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if report.checks.length > 0}
      <section class="eu-card" aria-labelledby="checks-title">
        <h2 class="eu-card-title" id="checks-title">
          <Icon icon={faListCheck} /> Checks <span class="eu-count">{report.checks.length}<span class="eu-visually-hidden"> in all</span></span>
        </h2>
        <ul class="checks">
          {#each report.checks as check (check.id)}
            <li class="check">
              <div class="words">
                <span class="what">{check.label} <span class="eu-data">{check.valueText}</span></span>
                <span class="eu-muted">{check.reason}</span>
              </div>
              <RangeBar {check} />
              <span class="verdict {check.verdict}"><Icon icon={VERDICT_ICON[check.verdict]} /> {check.verdictWord}</span>
              <details class="more">
                <summary>Details<span class="eu-visually-hidden"> of {check.label.toLowerCase()}</span></summary>
                <p>
                  {check.what} Compared with {check.peers}
                  {check.groupLabel}: {check.typical.text} is typical. The lowest is {check.spread.lowest.name}, at {check.spread.lowest.valueText}; the highest is
                  {check.spread.highest.name}, at {check.spread.highest.valueText}.
                  {#if check.note}{check.note}{/if}
                  {#if check.id === 'militarySpending' && implied !== undefined}
                    Governmint’s budget puts defence at {percent(government?.defenceShareOfBudget ?? 0)} of government spending, which comes to {percent(implied)} of GDP
                    here.
                  {/if}
                </p>
              </details>
            </li>
          {/each}
        </ul>
        <p class="eu-help">
          On each bar: the outlined band is where nine in ten comparable real countries sit, the track is the full spread, and the dot is your nation. Real-world
          numbers gathered {dateInWords(report.snapshotDate)}; the <a href="/data/">data page</a> has the sources.
        </p>
      </section>
    {/if}

    {#if report.pyramid}
      <section class="eu-card" aria-labelledby="pyramid-title">
        <h2 class="eu-card-title" id="pyramid-title"><Icon icon={faUsers} /> Estimated population pyramid</h2>
        <PyramidChart pyramid={report.pyramid} />
      </section>
    {/if}

    {#if worked}
      <!-- The picture itself, to keep: its downloads sit beside it, as Governmint's charts have them. -->
      <section class="eu-card" aria-labelledby="card-title">
        <h2 class="eu-card-title" id="card-title"><Icon icon={faImage} /> Results card</h2>
        <img class="card" src={preview} alt={description} width="1200" height="630" />
        <label class="eu-field pick">
          <span class="eu-label">Size</span>
          <select class="eu-select" bind:value={size}>
            {#each PICTURE_SIZES as entry (entry.id)}
              <option value={entry.id}>{entry.name}, {entry.width} x {entry.height}</option>
            {/each}
          </select>
        </label>
        <div class="eu-row">
          <span class="eu-help">Download as</span>
          <button type="button" class="eu-btn" data-click="bounce" onclick={() => downloadCard('svg')}><Line icon={lineDownloadOutline} /> SVG</button>
          <button type="button" class="eu-btn" data-click="bounce" onclick={() => downloadCard('png')}><Line icon={lineDownloadOutline} /> PNG</button>
          <button type="button" class="eu-btn" data-click="bounce" onclick={() => downloadCard('webp')}><Line icon={lineDownloadOutline} /> WebP</button>
        </div>
      </section>
    {/if}

    <!-- Two cards, as in Governmint: "Save & share" keeps the result or passes it on; "Export"
         hands it over as text, in the formats other places take. -->
    <section class="eu-card" aria-labelledby="share-title">
      <h2 class="eu-card-title" id="share-title"><Icon icon={faShareNodes} /> Save &amp; share</h2>
      <ShareButtons
        url={link}
        title={`${title}: ${report.summary.toLowerCase()}`}
        text={`${shortDescription(nation, report)} Checked with ${siteName}.`}
        {forumBody}
        description={() => description}
        markdown={() => markdownReport(nation, report, link)}
        picture={() => svgToPicture(card(1200, 630), { width: 1200, height: 630 })}
        heading={nation.name ? `Share ${nation.name}` : 'Share your results'}
        said={{ link: 'Link copied: every number is in it.' }}
      >
        <ProfileButtons profile={saved} onload={loaded} onerror={(errors) => toast(errors[0]?.message ?? 'That file isn’t a nation profile. Pick one that ends in .eurth.json.')} />
      </ShareButtons>
      <p class="eu-help">
        The link holds every number, so it brings this nation back exactly. The profile file carries your nation from one Eurth tool to the next. Nothing is kept in
        this browser.
      </p>
    </section>

    {#if worked}
      <section class="eu-card" aria-labelledby="export-title">
        <h2 class="eu-card-title" id="export-title"><Icon icon={faFileExport} /> Export</h2>
        <ExportPanel name={`${slug}-stats`} {formats} />
      </section>
    {/if}
  </div>
</div>

<style>
  .checker {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr);
    gap: var(--space-6);
    align-items: start;
  }

  .controls,
  .results {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4) var(--space-3);
    align-items: start;
  }

  .unit {
    color: var(--ink-muted);
    font: var(--type-note);
  }

  /* The nation's name is the results' headline: larger than a section's heading. */
  .name {
    font: var(--type-headline-sm);
    overflow-wrap: anywhere;
  }

  .summary {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0;
  }

  .verdict {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font: var(--type-label);
    white-space: nowrap;
  }

  .verdict.plausible {
    color: var(--success-text);
  }

  .verdict.stretch {
    color: var(--caution-text);
  }

  .verdict.unlikely {
    color: var(--danger-text);
  }

  .scale,
  .checks {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .scale li {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-2) 0;
    border-top: 1px solid var(--line);
    font: var(--type-body-sm);
  }

  .what {
    font: var(--type-label);
  }

  .what .eu-data {
    margin-left: var(--space-1);
  }

  .check {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) auto;
    gap: var(--space-1) var(--space-4);
    align-items: center;
    padding: var(--space-3) 0 0;
    border-top: 1px solid var(--line);
  }

  .words {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    font: var(--type-body-sm);
  }

  .more {
    grid-column: 1 / -1;
    font: var(--type-body-sm);
  }

  .more summary {
    display: inline-flex;
    align-items: center;
    min-height: var(--size-target);
    color: var(--accent-text);
    font: var(--type-label);
    cursor: pointer;
  }

  .more p {
    max-width: var(--size-measure);
    margin: 0 0 var(--space-3);
    color: var(--ink-muted);
  }

  .card {
    display: block;
    width: 100%;
    height: auto;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
  }

  .pick {
    min-width: 0;
  }

  @media (max-width: 900px) {
    .checker {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 560px) {
    .grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .check {
      grid-template-columns: minmax(0, 1fr) auto;
    }

    .words {
      grid-column: 1 / -1;
    }
  }
</style>

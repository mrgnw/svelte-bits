// Calibration and galerina parity, run on demand:
//   pnpm test:visual:report                                     same-build noise per case
//   GALERINA_LAB=http://localhost:5198 pnpm test:visual:report  also compares with the galerina lab
import { mkdirSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { startRenderServer, type RenderPage } from '../render-server';
import { CASES, THRESHOLD, VIEWPORTS, capture, caseId, compare, type VisualCase } from './harness';

const RUNS = 5;
const LAB = process.env.GALERINA_LAB;
const OUT = new URL('../../../test-results/visual/', import.meta.url);

let server: ViteDevServer;
let url: (page: RenderPage) => string;
let browser: Browser;

beforeAll(async () => {
	({ server, url } = await startRenderServer());
	browser = await chromium.launch({ channel: 'chromium' });
	mkdirSync(OUT, { recursive: true });
}, 60_000);

afterAll(async () => {
	await Promise.allSettled([browser?.close(), server?.close()]);
});

function labUrl(visual: VisualCase): { url: string; stage: string } {
	if (visual.name.startsWith('container')) return { url: `${LAB}/slideshow-lab/controls?picker=1`, stage: '.stage:has(> .slideshow)' };
	return { url: `${LAB}/slideshow-lab/direct?design=${visual.name}`, stage: '[data-stage]' };
}

it('measures same-build noise and galerina parity', async () => {
	const rows: Record<string, unknown>[] = [];
	for (const viewport of VIEWPORTS) {
		for (const visual of CASES) {
			const id = caseId(visual, viewport);
			const page = url({ props: visual.props, ssr: false });
			const shots: Buffer[] = [];
			for (let run = 0; run < RUNS; run++) shots.push(await capture(browser, page, viewport, { reveal: visual.reveal }));
			const noise = await Promise.all(shots.slice(1).map((shot) => compare(browser, shots[0], shot)));
			const worst = noise.reduce((a, b) => (b.fraction > a.fraction ? b : a));
			const row: Record<string, unknown> = { id, noise: worst.fraction, noiseBox: worst.box };
			if (worst.box) shots.forEach((shot, run) => writeFileSync(new URL(`${id}.run${run}.png`, OUT), shot));
			if (LAB) {
				const lab = labUrl(visual);
				const theirs = await capture(browser, lab.url, viewport, { stage: lab.stage, reveal: visual.reveal });
				const parity = await compare(browser, theirs, shots[0]);
				row.parity = parity.fraction;
				row.changed = parity.changed;
				row.sizeMatches = parity.sizeMatches;
				row.parityBox = parity.box;
				row.overThreshold = parity.fraction > THRESHOLD;
				writeFileSync(new URL(`${id}.galerina.png`, OUT), theirs);
				writeFileSync(new URL(`${id}.svelte-bits.png`, OUT), shots[0]);
			}
			rows.push(row);
			console.log(JSON.stringify(row));
		}
	}
	writeFileSync(new URL('report.json', OUT), `${JSON.stringify({ browser: browser.version(), threshold: THRESHOLD, rows }, null, '\t')}\n`);
	expect(rows).toHaveLength(VIEWPORTS.length * CASES.length);
}, 900_000);

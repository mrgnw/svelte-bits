import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { startRenderServer, type RenderPage } from '../render-server';
import { CASES, THRESHOLD, VIEWPORTS, capture, caseId, compare } from './harness';

const BASELINES = new URL('./__screenshots__/', import.meta.url);
const ARTIFACTS = new URL('../../../test-results/visual/', import.meta.url);
const UPDATE = process.env.VISUAL_UPDATE === '1';

let server: ViteDevServer;
let url: (page: RenderPage) => string;
let browser: Browser;

beforeAll(async () => {
	({ server, url } = await startRenderServer());
	browser = await chromium.launch({ channel: 'chromium' });
	mkdirSync(BASELINES, { recursive: true });
}, 60_000);

afterAll(async () => {
	await Promise.allSettled([browser?.close(), server?.close()]);
});

describe(`slideshow screenshots in Chromium (threshold ${THRESHOLD})`, () => {
	for (const viewport of VIEWPORTS) {
		for (const visual of CASES) {
			const id = caseId(visual, viewport);
			it(id, async () => {
				const actual = await capture(browser, url({ props: visual.props, ssr: false }), viewport, { reveal: visual.reveal });
				const baseline = new URL(`${id}.png`, BASELINES);
				if (UPDATE || !existsSync(baseline)) {
					expect(UPDATE, `no baseline for ${id}; run pnpm test:visual:update`).toBe(true);
					writeFileSync(baseline, actual);
					return;
				}
				const difference = await compare(browser, readFileSync(baseline), actual);
				if (difference.fraction > THRESHOLD) {
					mkdirSync(ARTIFACTS, { recursive: true });
					writeFileSync(new URL(`${id}.actual.png`, ARTIFACTS), actual);
					writeFileSync(new URL(`${id}.expected.png`, ARTIFACTS), readFileSync(baseline));
				}
				expect(
					difference.fraction,
					`${id}: ${difference.changed} of ${difference.total} pixels changed; see test-results/visual/${id}.actual.png`,
				).toBeLessThanOrEqual(THRESHOLD);
			}, 60_000);
		}
	}
});

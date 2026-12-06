import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright';
import type { ViteDevServer } from 'vite';
import { startRenderServer, type RenderPage } from './render-server';
import { itemsOf } from './slideshow-fixtures';

const DESIGNS = ['deck', 'voronoi', 'motion', 'grid', 'coverflow', 'slivers', 'gallery'];
const items = itemsOf(6).map((item, i) =>
	i === 0 ? { ...item, srcset: `${item.src} 300w`, sources: [{ type: 'image/avif', srcset: `${item.src} 300w` }] } : item
);

let server: ViteDevServer;
let url: (page: RenderPage) => string;
let browser: Browser;

beforeAll(async () => {
	({ server, url } = await startRenderServer());
	browser = await chromium.launch();
}, 60_000);

afterAll(async () => {
	await Promise.allSettled([browser?.close(), server?.close()]);
});

const problems = (messages: string[]) => messages.filter((m) => /hydrat|mismatch|error|warn/i.test(m) && !/\[vite\]/.test(m));

async function open(props: Record<string, unknown>, javaScriptEnabled = true) {
	const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, javaScriptEnabled, reducedMotion: 'reduce' });
	const page = await context.newPage();
	const messages: string[] = [];
	page.on('console', (m) => messages.push(`${m.type()}: ${m.text()}`));
	page.on('pageerror', (e) => messages.push(`pageerror: ${e.message}`));
	const html = await (await fetch(url({ props }))).text();
	await page.goto(url({ props }));
	return { page, messages, html, close: () => context.close() };
}

const announced = (page: Page) => page.evaluate(() => (window as unknown as { __announced: string[] }).__announced);
const exposedLive = (page: Page) => page.locator('[aria-live]:not(dialog:not([open]) *)');

describe('container hydration', () => {
	it('hydrates the server poster, controls and live region without mismatch or a second announcement', async () => {
		const { page, messages, html, close } = await open({ view: 'container', items, index: 0, design: 'grid', designPicker: true });
		expect(html.match(/data-slideshow-poster/g)).toHaveLength(1);
		expect(html.match(/role="region"/g)).toHaveLength(1);
		expect(html).toContain('Photo 1 of 6');
		expect(html).toContain('aria-label="Shuffle display styles"');

		await page.locator('[data-design-layer="grid"] [data-slideshow-photo]').first().waitFor();
		await expect.poll(() => page.locator('[data-slideshow-poster]').count()).toBe(0);
		await expect.poll(() => page.locator('[data-main]').count()).toBe(1);
		expect(await page.locator('[data-design-layer]').count()).toBe(1);
		expect(await page.locator('[role="region"]').count()).toBe(1);
		expect(await exposedLive(page).count()).toBe(1);
		expect(await exposedLive(page).textContent()).toBe('Photo 1 of 6');
		expect(await announced(page), 'hydration does not rewrite the live region').toEqual([]);
		expect(problems(messages)).toEqual([]);

		await page.locator('.slideshow').focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => announced(page)).toEqual(['Photo 2 of 6']);
		await close();
	}, 60_000);

	it('shows the selected photo with its alt and responsive sources with JavaScript off', async () => {
		const { page, close } = await open({ view: 'container', items, index: 0, design: 'grid' }, false);
		const poster = page.locator('[data-slideshow-poster] img');
		expect(await poster.getAttribute('alt')).toBe('Photo p0');
		expect(await page.locator('[data-slideshow-poster] source[type="image/avif"]').getAttribute('srcset')).toContain('300w');
		await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
		const [stage, picture] = await Promise.all([page.locator('[data-stage]').boundingBox(), poster.boundingBox()]);
		expect(picture).toEqual(stage);
		expect(await page.locator('[aria-live]').textContent()).toBe('Photo 1 of 6');
		await close();
	}, 60_000);
});

describe('design hydration', () => {
	for (const design of DESIGNS) {
		it(`${design} hydrates alone, then measures its stage, with no mismatch`, async () => {
			const { page, messages, close } = await open({ view: design, items, index: 2 });
			await page.waitForFunction(() => (window as unknown as { __started?: boolean }).__started === true);
			await page.locator('[data-slideshow-photo]').first().waitFor();
			if (design !== 'gallery') {
				await expect.poll(() => page.locator('[data-main]').count()).toBeGreaterThanOrEqual(1);
				expect(await page.locator('[data-main]').first().getAttribute('aria-label')).toMatch(/photo 3\b/i);
			}
			expect(problems(messages)).toEqual([]);
			await close();
		}, 60_000);
	}
});

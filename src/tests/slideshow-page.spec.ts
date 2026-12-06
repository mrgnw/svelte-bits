import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page, type Route } from 'playwright';
import type { ViteDevServer } from 'vite';
import { startRenderServer, type RenderPage } from './render-server';
import { itemsOf } from './slideshow-fixtures';

const photos: { name: string; w: number; h: number; placeholder: string }[] = JSON.parse(
	readFileSync(new URL('./fixtures/slideshow/photos.json', import.meta.url), 'utf-8')
);
const photoItems = photos.map((p) => ({ id: p.name, src: `/src/tests/fixtures/slideshow/${p.name}.png`, width: p.w, height: p.h, alt: `Lab photo ${p.name}`, placeholder: p.placeholder }));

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

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function openRouted(props: Record<string, unknown>, delays: Record<string, number>, reducedMotion: 'reduce' | 'no-preference' = 'no-preference') {
	const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion });
	const page = await context.newPage();
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	for (const [pattern, ms] of Object.entries(delays)) {
		await page.route(pattern, async (route: Route) => {
			await pause(ms);
			await route.fallback();
		});
	}
	await page.goto(url({ props, ssr: false }), { waitUntil: 'commit' });
	return { page, errors, close: () => context.close() };
}

const live = (page: Page) => page.locator('p[aria-live]').first().textContent();
const mainName = (page: Page) => page.locator('[data-design-layer] [data-main]').first().getAttribute('aria-label');

describe('delayed images and design chunks', () => {
	it('waits a bounded time for a slow image, commits, then shows the photo when it arrives', async () => {
		const { page, errors, close } = await openRouted({ view: 'container', items: photoItems, design: 'grid', width: '800px', height: '480px' }, { '**/fixtures/slideshow/p02.png': 6000 });
		await page.locator('[data-design-layer="grid"] [data-main]').waitFor();
		await page.evaluate(() => {
			const region = document.querySelector('p[aria-live]')!;
			const times = { pressed: 0, committed: 0 };
			document.addEventListener('keydown', () => (times.pressed = performance.now()), { capture: true, once: true });
			new MutationObserver(() => (times.committed ||= performance.now())).observe(region, { subtree: true, childList: true, characterData: true });
			Object.assign(window, { times });
		});
		await page.locator('.slideshow').focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => live(page), { timeout: 5000 }).toBe('Photo 2 of 16');
		const { pressed, committed } = await page.evaluate(() => (window as unknown as { times: { pressed: number; committed: number } }).times);
		expect(committed - pressed, 'the commit waits for the 400 ms decode bound').toBeGreaterThanOrEqual(390);
		expect(committed - pressed, 'and does not wait for the 6 s image').toBeLessThan(4000);
		expect(await mainName(page)).toMatch(/photo 2\b/i);
		expect(await page.locator('[data-design-layer] [data-main]').count()).toBe(1);
		const photo = page.locator('[data-design-layer] [data-main] img');
		await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { timeout: 10_000 }).toBe(true);
		expect(errors).toEqual([]);
		await close();
	}, 30_000);

	it('lets a later request supersede a slow one; the slow photo never lands', async () => {
		const { page, errors, close } = await openRouted({ view: 'container', items: photoItems, design: 'grid' }, { '**/fixtures/slideshow/p02.png': 6000 });
		await page.locator('[data-design-layer="grid"] [data-main]').waitFor();
		await page.evaluate(() => {
			const seen: string[] = [];
			const region = document.querySelector('p[aria-live]')!;
			new MutationObserver(() => seen.push(region.textContent ?? '')).observe(region, { subtree: true, childList: true, characterData: true });
			Object.assign(window, { seen });
		});
		await page.locator('.slideshow').focus();
		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => live(page), { timeout: 5000 }).toBe('Photo 3 of 16');
		await pause(6500);
		expect(await live(page)).toBe('Photo 3 of 16');
		expect(await mainName(page)).toMatch(/photo 3\b/i);
		expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(['Photo 3 of 16']);
		expect(errors).toEqual([]);
		await close();
	}, 30_000);

	it('shows the poster while a slow design chunk loads, then one design layer', async () => {
		const { page, errors, close } = await openRouted({ view: 'container', items: photoItems, design: 'deck' }, { '**/designs/DeckSlideshow.svelte*': 3000 });
		const poster = page.locator('[data-slideshow-poster] img');
		await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
		expect(await poster.getAttribute('alt')).toBe('Lab photo p01');
		expect(await page.locator('[data-design-layer]').count()).toBe(0);
		await page.locator('[data-design-layer="deck"] [data-main]').waitFor({ timeout: 10_000 });
		await expect.poll(() => page.locator('[data-slideshow-poster]').count()).toBe(0);
		expect(await page.locator('[data-design-layer]').count()).toBe(1);
		expect(errors).toEqual([]);
		await close();
	}, 30_000);
});

describe('reduced motion, in its own browser context', () => {
	for (const reduce of [true, false]) {
		it(reduce ? 'steps without a view transition and drops the overlay slide' : 'uses one view transition for the same step with full motion', async () => {
			const { page, errors, close } = await openRouted({ view: 'container', items: photoItems, design: 'grid' }, {}, reduce ? 'reduce' : 'no-preference');
			await page.evaluate(() => {
				const start = Document.prototype.startViewTransition;
				const calls = { count: 0 };
				Document.prototype.startViewTransition = function (this: Document, ...args: Parameters<Document['startViewTransition']>) {
					calls.count++;
					return start.apply(this, args);
				} as Document['startViewTransition'];
				Object.assign(window, { calls });
			});
			await page.locator('[data-design-layer="grid"] [data-main]').waitFor();
			const translate = await page.locator('[data-slideshow-controls]').evaluate((pill) => getComputedStyle(pill).translate);
			expect(translate.includes('8px')).toBe(!reduce);
			await page.locator('.slideshow').focus();
			await page.keyboard.press('ArrowRight');
			await expect.poll(() => live(page), { timeout: 5000 }).toBe('Photo 2 of 16');
			expect(await page.evaluate(() => (window as unknown as { calls: { count: number } }).calls.count)).toBe(reduce ? 0 : 1);
			expect(errors).toEqual([]);
			await close();
		}, 30_000);
	}
});

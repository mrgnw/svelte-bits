import { readFileSync } from 'node:fs';
import type { Browser, Page } from 'playwright';

const DESIGNS = ['deck', 'voronoi', 'motion', 'grid', 'coverflow', 'slivers', 'gallery'];

export const VIEWPORTS = [
	{ width: 1280, height: 800 },
	{ width: 390, height: 844 },
] as const;
export type Viewport = (typeof VIEWPORTS)[number];

// Calibrated: about twice the worst same-build noise; see docs/slideshow-visual-testing.md.
export const THRESHOLD = 0.003;
const PIXEL_TOLERANCE = 0;
const STABLE_FRAMES = 12;
const MAX_FRAMES = 600;
const SEED = 1;

const photos: { name: string; w: number; h: number; placeholder: string }[] = JSON.parse(
	readFileSync(new URL('../fixtures/slideshow/photos.json', import.meta.url), 'utf-8'),
);

export function fixtureItems(alt: (name: string) => string | undefined) {
	return photos.map((p) => ({
		id: p.name,
		src: `/src/tests/fixtures/slideshow/${p.name}.png`,
		width: p.w,
		height: p.h,
		alt: alt(p.name),
		placeholder: p.placeholder,
	}));
}

export interface VisualCase {
	name: string;
	props: Record<string, unknown>;
	reveal?: boolean;
}

const STAGE = { width: 'min(800px, 100vw - 32px)', height: '480px' };
const labItems = fixtureItems((name) => `Lab photo ${name}`);
const plainItems = fixtureItems(() => undefined);

export const CASES: VisualCase[] = [
	...DESIGNS.map((design) => ({ name: design, props: { view: design, items: labItems, ...STAGE } })),
	{ name: 'container', props: { view: 'container', items: plainItems, design: 'grid', designPicker: true, fixed: true, width: '100vw', height: '100vh' } },
	{ name: 'container-revealed', props: { view: 'container', items: plainItems, design: 'grid', designPicker: true, fixed: true, width: '100vw', height: '100vh' }, reveal: true },
];

function seededRandom(seed: number) {
	let a = seed >>> 0;
	Math.random = () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

async function settled(page: Page, stage: string) {
	await page.locator(`${stage} [data-slideshow-photo]`).first().waitFor({ state: 'attached', timeout: 15_000 });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForFunction(
		(selector) => {
			const box = document.querySelector(selector)!.getBoundingClientRect();
			return [...document.querySelectorAll<HTMLImageElement>(`${selector} img`)]
				.filter((img) => {
					const r = img.getBoundingClientRect();
					return r.width > 0 && r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom;
				})
				.every((img) => img.complete && img.naturalWidth > 0);
		},
		stage,
		{ timeout: 15_000 },
	);
	const busy = await page.evaluate(
		({ frames, limit }) =>
			new Promise<string | null>((done) => {
				let calm = 0;
				let total = 0;
				const tick = () => {
					const running = document.getAnimations().filter((a) => a.timeline instanceof DocumentTimeline && a.playState === 'running');
					calm = running.length > 0 || document.querySelector('[data-shard-layer]') ? 0 : calm + 1;
					total++;
					if (calm >= frames) done(null);
					else if (total >= limit) done(`${running.length} running animations`);
					else requestAnimationFrame(tick);
				};
				requestAnimationFrame(tick);
			}),
		{ frames: STABLE_FRAMES, limit: MAX_FRAMES },
	);
	if (busy) throw new Error(`never settled: ${busy}`);
}

export async function capture(browser: Browser, url: string, viewport: Viewport, options: { stage?: string; reveal?: boolean } = {}): Promise<Buffer> {
	const stage = options.stage ?? '[data-stage]';
	const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'en-US' });
	try {
		const page = await context.newPage();
		await page.addInitScript(seededRandom, SEED);
		await page.goto(url);
		await settled(page, stage);
		if (options.reveal) {
			const box = (await page.locator(stage).boundingBox())!;
			await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40);
			await page.locator('[data-slideshow-controls]').evaluate((pill) => new Promise((done) => {
				const check = () => (getComputedStyle(pill).opacity === '1' ? done(null) : requestAnimationFrame(check));
				check();
			}));
		}
		return await page.locator(stage).screenshot({ animations: 'disabled', caret: 'hide' });
	} finally {
		await context.close();
	}
}

export interface Difference {
	fraction: number;
	changed: number;
	total: number;
	sizeMatches: boolean;
	box?: { left: number; top: number; right: number; bottom: number };
}

export async function compare(browser: Browser, a: Buffer, b: Buffer): Promise<Difference> {
	const page = await browser.newPage();
	try {
		return await page.evaluate(
			async ({ a, b, tolerance }) => {
				const pixels = async (base64: string) => {
					const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
					const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
					const context = canvas.getContext('2d')!;
					context.drawImage(bitmap, 0, 0);
					return context.getImageData(0, 0, bitmap.width, bitmap.height);
				};
				const [x, y] = await Promise.all([pixels(a), pixels(b)]);
				const width = Math.max(x.width, y.width);
				const height = Math.max(x.height, y.height);
				const total = width * height;
				const sizeMatches = x.width === y.width && x.height === y.height;
				if (!sizeMatches) return { fraction: 1, changed: total, total, sizeMatches };
				let changed = 0;
				const box = { left: width, top: height, right: -1, bottom: -1 };
				for (let i = 0; i < x.data.length; i += 4) {
					const delta = Math.max(Math.abs(x.data[i] - y.data[i]), Math.abs(x.data[i + 1] - y.data[i + 1]), Math.abs(x.data[i + 2] - y.data[i + 2]));
					if (delta <= tolerance) continue;
					changed++;
					const [px, py] = [(i / 4) % width, Math.floor(i / 4 / width)];
					Object.assign(box, { left: Math.min(box.left, px), top: Math.min(box.top, py), right: Math.max(box.right, px), bottom: Math.max(box.bottom, py) });
				}
				return { fraction: changed / total, changed, total, sizeMatches, box: changed > 0 ? box : undefined };
			},
			{ a: a.toString('base64'), b: b.toString('base64'), tolerance: PIXEL_TOLERANCE },
		);
	} finally {
		await page.close();
	}
}

export const caseId = (visual: VisualCase, viewport: Viewport) => `${visual.name}-${viewport.width}x${viewport.height}`;

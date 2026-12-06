import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	createDesignController,
	createGalleryController,
	SLIDESHOW_DESIGNS,
	type DesignRegistry,
	type SlideshowDesign
} from '#lib/slideshow/index.js';
import { PUBLIC_DESIGNS } from '#lib/slideshow/internal/load-design.js';
import SlideshowStage from './SlideshowStage.svelte';
import CoverflowStage from './CoverflowSliversGalleryStage.svelte';
import { expectNoAxeViolations } from './axe';
import DeckStage from './DeckVoronoiMotionStage.svelte';
import { itemsOf, mains, nextFrames, numberOf, tiles, wait } from './slideshow-fixtures';

const items = itemsOf(12);
const DECK_VIEWPORTS = [
	{ width: 1000, height: 700 },
	{ width: 1280, height: 720 },
	{ width: 1440, height: 900 },
	{ width: 390, height: 844 }
];
const mount = (props: Record<string, unknown>) => render(SlideshowStage, props as never);
const live = () => document.querySelector<HTMLElement>('.slideshow > .shell > p[aria-live]') ?? document.querySelector<HTMLElement>('p[aria-live]')!;
const pill = () => document.querySelector<HTMLElement>('[data-slideshow-controls]')!;
const region = () => document.querySelector<HTMLElement>('.slideshow')!;
const onScreen = (el: Element) => getComputedStyle(el).visibility === 'visible';
const nameOf = (el: Element | null) => el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? '';
const lostFocus = () => !document.activeElement || document.activeElement === document.body;

async function ready(design: string) {
	await expect.poll(() => document.querySelector(`[data-design-layer="${design}"] [data-slideshow-photo]`)).not.toBeNull();
	await expect.poll(() => live().textContent).toMatch(/^Photo \d+ of \d+$/);
}

function deferredRegistry(slow: SlideshowDesign) {
	let release!: () => void;
	const gate = new Promise<void>((done) => (release = done));
	const designs = { ...PUBLIC_DESIGNS, [slow]: () => gate.then(PUBLIC_DESIGNS[slow]) } as DesignRegistry<SlideshowDesign>;
	return { designs, release };
}

beforeAll(async () => {
	await page.viewport(1000, 700);
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('axe on the container', () => {
	for (const design of SLIDESHOW_DESIGNS) {
		it(`${design}: hidden overlay, then visible with both controls`, async () => {
			mount({ items, design, designPicker: true, keys: 'stage' });
			await ready(design);
			expect(onScreen(pill())).toBe(false);
			await expectNoAxeViolations(region());
			await userEvent.keyboard('{Shift}');
			await expect.poll(() => getComputedStyle(pill()).opacity).toBe('1');
			await expectNoAxeViolations(region());
		});
	}

	it('touch toggle shown and the Gallery dialog open', async () => {
		mount({ items, design: 'gallery', designPicker: true, keys: 'stage' });
		await ready('gallery');
		document.querySelector<HTMLElement>('button[aria-expanded]')!.style.display = 'grid';
		await expectNoAxeViolations(region());
		document.querySelector<HTMLElement>('[data-tile="1"]')!.click();
		await expect.poll(() => document.querySelector('dialog[open] [data-frame="1"]')).not.toBeNull();
		await Promise.all(document.getAnimations().map((animation) => animation.finished));
		await expectNoAxeViolations(document.querySelector('dialog[open]')!);
		const exposed = [...document.querySelectorAll('[aria-live]')].filter((el) => document.querySelector('dialog[open]')!.contains(el));
		expect(exposed, 'one live region outside the inert page').toHaveLength(1);
	});
});

describe('keyboard only', () => {
	it('tabs through the photos and both controls in order, never into hidden controls', async () => {
		mount({ items, design: 'grid', designPicker: true, keys: 'stage' });
		await ready('grid');
		const before = Object.assign(document.createElement('button'), { textContent: 'before' });
		document.body.prepend(before);
		before.focus();
		const visited: string[] = [];
		for (let step = 0; step < 40 && visited.at(-1) !== 'Next photo'; step++) {
			await userEvent.tab();
			const active = document.activeElement!;
			expect(region().contains(active), `step ${step} stays in the slideshow`).toBe(true);
			expect(active.closest('[inert], [aria-hidden="true"]'), `${nameOf(active)} is not hidden`).toBeNull();
			if (active.closest('[data-slideshow-controls]')) expect(onScreen(pill()), `${nameOf(active)} focused while the pill is visible`).toBe(true);
			visited.push(nameOf(active));
		}
		before.remove();
		const controls = visited.slice(visited.indexOf(SLIDESHOW_DESIGNS[0]));
		expect(controls).toEqual([...SLIDESHOW_DESIGNS, 'Shuffle display styles', 'Previous photo', 'Play slideshow', 'Shuffle photo order', 'Next photo']);
		expect(visited.slice(0, visited.indexOf(SLIDESHOW_DESIGNS[0])).every((name) => /photo \d+/i.test(name)), 'photos come first').toBe(true);
	});

	it('operates the stage with arrows, Home, End, Space and Escape', async () => {
		mount({ items, design: 'grid', designPicker: true, keys: 'stage' });
		await ready('grid');
		await userEvent.tab();
		expect(region().contains(document.activeElement)).toBe(true);
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => live().textContent).toBe('Photo 2 of 12');
		await expect.poll(() => region().contains(document.activeElement), { message: 'focus stays in the stage' }).toBe(true);
		await userEvent.keyboard('{End}');
		await expect.poll(() => live().textContent).toBe('Photo 12 of 12');
		await expect.poll(() => region().contains(document.activeElement), { message: 'focus stays in the stage' }).toBe(true);
		await userEvent.keyboard('{Home}');
		await expect.poll(() => live().textContent).toBe('Photo 1 of 12');
		await expect.poll(() => region().contains(document.activeElement), { message: 'focus stays in the stage' }).toBe(true);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => live().textContent).toBe('Photo 12 of 12');
		await expect.poll(() => region().contains(document.activeElement), { message: 'focus stays in the stage' }).toBe(true);

		await userEvent.keyboard('{Escape}');
		const overlay = () => ({
			shown: pill().classList.contains('visible'),
			expanded: document.querySelector('button[aria-expanded]')?.getAttribute('aria-expanded'),
			active: nameOf(document.activeElement),
			inPill: !!document.activeElement?.closest('[data-slideshow-controls]'),
			hovered: region().matches(':hover'),
			touch: matchMedia('(hover: none)').matches
		});
		await expect.poll(overlay).toMatchObject({ shown: false, expanded: 'false' });
		region().focus();
		await userEvent.keyboard(' ');
		await expect.poll(() => document.querySelector('[aria-label="Pause slideshow"]')).not.toBeNull();
		await userEvent.keyboard(' ');
		await expect.poll(() => document.querySelector('[aria-label="Play slideshow"]')).not.toBeNull();
	});
});

describe('focus after commits and design swaps', () => {
	for (const design of SLIDESHOW_DESIGNS.filter((name) => name !== 'gallery')) {
		it(`${design}: stepping from the focused main photo never drops focus to the body`, async () => {
			mount({ items, design, keys: 'stage' });
			await ready(design);
			document.querySelector<HTMLElement>(`[data-design-layer="${design}"] [data-main]`)!.focus();
			for (const photo of [2, 3, 4]) {
				await userEvent.keyboard('{ArrowRight}');
				await expect.poll(() => live().textContent).toBe(`Photo ${photo} of 12`);
				await nextFrames(3);
				expect(lostFocus(), `focus after step to ${photo}`).toBe(false);
				expect(region().contains(document.activeElement)).toBe(true);
			}
		});
	}

	describe.each(DECK_VIEWPORTS)('deck at $width x $height', ({ width, height }) => {
		const stage = { width, height: height - 100 };
		const focusedLabel = () => (document.activeElement?.hasAttribute('data-main') ? document.activeElement.getAttribute('aria-label') : null);

		beforeEach(() => page.viewport(width, height));
		afterAll(() => page.viewport(1000, 700));

		it('holds focus on the new main photo after ArrowRight', async () => {
			mount({ items, design: 'deck', keys: 'stage', ...stage });
			await ready('deck');
			document.querySelector<HTMLElement>('[data-design-layer="deck"] [data-main]')!.focus();
			await userEvent.keyboard('{ArrowRight}');
			await expect.poll(() => live().textContent).toBe('Photo 2 of 12');
			await nextFrames(3);
			expect(focusedLabel()).toBe('Photo 2, shown');
		});

		it('holds focus on the new main photo after a click on a pile card', async () => {
			mount({ items, design: 'deck', keys: 'stage', ...stage });
			await ready('deck');
			document.querySelector<HTMLElement>('[data-design-layer="deck"] [data-main]')!.focus();
			const card = document.querySelector<HTMLElement>('[data-design-layer="deck"] .pile')!;
			const photo = numberOf(card);
			card.click();
			await expect.poll(() => live().textContent).toBe(`Photo ${photo} of 12`);
			await nextFrames(3);
			expect(focusedLabel()).toBe(`Photo ${photo}, shown`);
		});

		it('holds focus on the new main photo after a standalone click', async () => {
			const rendered = render(DeckStage, { design: 'deck', items, index: 0, onselect: () => {}, ...stage });
			const select = (index: number) => rendered.rerender({ index });
			await rendered.rerender({ onselect: select });
			await expect.poll(() => tiles().length).toBeGreaterThan(1);
			mains()[0].focus();
			const card = tiles().find((tile) => !tile.hasAttribute('data-main'))!;
			const photo = numberOf(card);
			card.click();
			await expect.poll(() => mains().map(numberOf)).toEqual([photo]);
			await nextFrames(3);
			expect(focusedLabel()).toBe(`Photo ${photo}, shown`);
		});
	});

	it('moves focus from the outgoing layer to the incoming main photo when a slow design lands', async () => {
		const { designs: registry, release } = deferredRegistry('voronoi');
		const designs = createDesignController({ designs: registry, design: 'grid' });
		mount({ controller: createGalleryController({ items }), designs, keys: 'stage' });
		await ready('grid');
		designs.pick('voronoi');
		document.querySelector<HTMLElement>('[data-design-layer="grid"] [data-main]')!.focus();
		release();
		await expect.poll(() => document.querySelector('[data-design-layer="voronoi"]')?.contains(document.activeElement)).toBe(true);
		expect(document.activeElement?.hasAttribute('data-main')).toBe(true);
	});

	it('leaves focus that moved out of the outgoing layer where it is', async () => {
		const { designs: registry, release } = deferredRegistry('voronoi');
		const designs = createDesignController({ designs: registry, design: 'grid' });
		mount({ controller: createGalleryController({ items }), designs, designPicker: true, keys: 'stage' });
		await ready('grid');
		await userEvent.keyboard('{Shift}');
		const picker = [...document.querySelectorAll<HTMLButtonElement>('[data-design-controls] button')].find((b) => b.textContent?.trim() === 'voronoi')!;
		picker.focus();
		picker.click();
		release();
		await expect.poll(() => designs.displayed).toBe('voronoi');
		await wait(600);
		expect(document.activeElement).toBe(picker);
	});

	it('does not pull focus back from an outside input during commits', async () => {
		mount({ items, design: 'grid', keys: 'stage' });
		await ready('grid');
		const input = document.createElement('input');
		document.body.appendChild(input);
		document.querySelector<HTMLElement>('[data-main]')!.focus();
		await userEvent.keyboard('{ArrowRight}');
		input.focus();
		await expect.poll(() => live().textContent).toBe('Photo 2 of 12');
		await nextFrames(3);
		expect(document.activeElement).toBe(input);
		input.remove();
	});
});

describe('design modules resolving late', () => {
	it('keeps the stage usable and announces once while a slow first design loads', async () => {
		const { designs: registry, release } = deferredRegistry('deck');
		const designs = createDesignController({ designs: registry, design: 'deck' });
		const controller = createGalleryController({ items });
		mount({ controller, designs, keys: 'stage' });
		await expect.poll(() => document.querySelector('[data-slideshow-poster] img')?.getAttribute('alt')).toBe('Photo p0');
		expect(document.querySelectorAll('[aria-live]')).toHaveLength(1);
		region().focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => live().textContent).toBe('Photo 2 of 12');
		await expect.poll(() => document.querySelector('[data-slideshow-poster] img')?.getAttribute('alt')).toBe('Photo p1');
		release();
		await ready('deck');
		expect(document.querySelector('[data-slideshow-poster]')).toBeNull();
		expect(document.querySelectorAll('[data-design-layer]')).toHaveLength(1);
		expect(nameOf(document.querySelector('[data-main]'))).toMatch(/photo 2\b/i);
	});

	it('a superseded design request never replaces the later one', async () => {
		let releaseSlow!: () => void;
		const gate = new Promise<void>((done) => (releaseSlow = done));
		const registry = { ...PUBLIC_DESIGNS, voronoi: () => gate.then(PUBLIC_DESIGNS.voronoi) } as DesignRegistry<SlideshowDesign>;
		const designs = createDesignController({ designs: registry, design: 'grid' });
		mount({ controller: createGalleryController({ items }), designs, keys: 'stage' });
		await ready('grid');
		designs.pick('voronoi');
		designs.pick('deck');
		await ready('deck');
		releaseSlow();
		await wait(300);
		expect(designs.displayed).toBe('deck');
		expect([...document.querySelectorAll('[data-design-layer]')].map((el) => el.getAttribute('data-design-layer'))).toEqual(['deck']);
	});
});

describe('Gallery viewer contrast', () => {
	it('keeps the photo counter readable before the shade has faded in', async () => {
		render(CoverflowStage, { design: 'gallery', items, index: 0, onselect: () => {} } as never);
		await expect.poll(() => document.querySelector('[data-tile="2"]')).not.toBeNull();
		document.querySelector<HTMLElement>('[data-tile="2"]')!.click();
		const dialog = await vi.waitFor(() => {
			const open = document.querySelector<HTMLDialogElement>('dialog[open]');
			if (!open?.querySelector('[data-frame="2"]')) throw new Error('dialog not open');
			return open;
		});
		const counter = dialog.querySelector<HTMLElement>('p[aria-live]')!;
		const rgba = (value: string) => value.match(/[\d.]+/g)!.map(Number);
		const [br, bg, bb, alpha = 1] = rgba(getComputedStyle(counter).backgroundColor);
		const ground = [br, bg, bb].map((c) => c * alpha + 255 * (1 - alpha));
		const text = rgba(getComputedStyle(counter).color).slice(0, 3);
		const luminance = (rgb: number[]) => {
			const [r, g, b] = rgb.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const [light, dark] = [luminance(text), luminance(ground)].sort((a, b) => b - a);
		expect((light + 0.05) / (dark + 0.05), 'counter over a white photo with no shade yet').toBeGreaterThanOrEqual(4.5);
		await Promise.all(document.getAnimations().map((animation) => animation.finished));
		await expectNoAxeViolations(dialog);
	});
});

describe('layout on a page without a box-sizing reset', () => {
	it('centres the Coverflow main photo in a portrait stage', async () => {
		expect(getComputedStyle(document.body).boxSizing).toBe('content-box');
		render(CoverflowStage, { design: 'coverflow', items, index: 0, onselect: () => {}, width: 358, height: 480 } as never);
		const strip = await vi.waitFor(() => document.querySelector<HTMLElement>('[aria-label="Photo strip"]')!);
		await expect.poll(() => strip.querySelector('[data-main]')).not.toBeNull();
		await nextFrames(4);
		expect(strip.clientHeight, 'the strip fills the stage, padding included').toBe(480);
		const stage = strip.getBoundingClientRect();
		const main = strip.querySelector('[data-main]')!.getBoundingClientRect();
		expect(Math.abs(main.top + main.height / 2 - (stage.top + stage.height / 2))).toBeLessThanOrEqual(1);
	});

	it('keeps the revealed controls inside a narrow stage', async () => {
		mount({ items, design: 'grid', designPicker: true, keys: 'stage', width: 358, height: 480 });
		await ready('grid');
		await userEvent.keyboard('{Shift}');
		await expect.poll(() => getComputedStyle(pill()).opacity).toBe('1');
		expect(pill().getBoundingClientRect().width, 'max-width is calc(100% - 24px) including padding').toBeLessThanOrEqual(358 - 24);
	});
});

describe('browsers without view transitions', () => {
	it('steps, keeps focus and announces through the fallback path', async () => {
		const original = Object.getOwnPropertyDescriptor(Document.prototype, 'startViewTransition');
		// @ts-expect-error removing the API to feature-detect its absence
		delete Document.prototype.startViewTransition;
		try {
			expect('startViewTransition' in document).toBe(false);
			mount({ items, design: 'grid', keys: 'stage' });
			await ready('grid');
			document.querySelector<HTMLElement>('[data-main]')!.focus();
			for (const photo of [2, 3]) {
				await userEvent.keyboard('{ArrowRight}');
				await expect.poll(() => live().textContent).toBe(`Photo ${photo} of 12`);
				expect(lostFocus()).toBe(false);
			}
			expect(nameOf(document.querySelector('[data-main]'))).toMatch(/photo 3\b/i);
		} finally {
			if (original) Object.defineProperty(Document.prototype, 'startViewTransition', original);
		}
	});
});

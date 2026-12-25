import type { Component } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Index from '../routes/slideshow/+page.svelte';
import { load } from '../routes/slideshow/+page.server';
import { SLIDESHOW_PAGES } from '../routes/slideshow/demo';
import ContainerDemo from '../routes/slideshow/demos/ContainerDemo.svelte';
import CoverflowDemo from '../routes/slideshow/demos/CoverflowDemo.svelte';
import DeckDemo from '../routes/slideshow/demos/DeckDemo.svelte';
import DesignControlsDemo from '../routes/slideshow/demos/DesignControlsDemo.svelte';
import GalleryControlsDemo from '../routes/slideshow/demos/GalleryControlsDemo.svelte';
import GalleryDemo from '../routes/slideshow/demos/GalleryDemo.svelte';
import GridDemo from '../routes/slideshow/demos/GridDemo.svelte';
import MotionDemo from '../routes/slideshow/demos/MotionDemo.svelte';
import SliversDemo from '../routes/slideshow/demos/SliversDemo.svelte';
import VoronoiDemo from '../routes/slideshow/demos/VoronoiDemo.svelte';

const source = { code: 'code', html: '<pre>code</pre>' };
type Demo = Component<{ source: typeof source }>;

const DESIGN_DEMOS: [string, Demo][] = [
	['deck', DeckDemo],
	['voronoi', VoronoiDemo],
	['motion', MotionDemo],
	['grid', GridDemo],
	['coverflow', CoverflowDemo],
	['slivers', SliversDemo],
	['gallery', GalleryDemo]
];
const CONTROL_DEMOS: [string, Demo][] = [
	['design-controls', DesignControlsDemo],
	['gallery-controls', GalleryControlsDemo],
	['container', ContainerDemo]
];
const PICKER = ['deck', 'voronoi', 'moving grid', 'grid', 'coverflow', 'slivers', 'gallery'];
const LAYERS = ['deck', 'voronoi', 'motion', 'grid', 'coverflow', 'slivers', 'gallery'];

const readout = (key: string) => document.querySelector(`[data-readout="${key}"]`)!.textContent;
const pressed = (el: Element) => el.getAttribute('aria-pressed');
const mains = () => document.querySelectorAll('[data-design-stage] [data-main]').length;
const overflowsX = () => document.documentElement.scrollWidth > document.documentElement.clientWidth;

function button(name: string, root: ParentNode = document): HTMLButtonElement {
	const found = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
		(el) => (el.getAttribute('aria-label') ?? el.textContent?.trim()) === name
	);
	if (!found) throw new Error(`no button named "${name}"`);
	return found;
}

async function shown(layer: string) {
	await expect.poll(() => document.querySelector(`[data-design-layer="${layer}"]:not([inert]) [data-slideshow-photo]`)).not.toBeNull();
}

describe('/slideshow index', () => {
	it('loads both doc examples in order', () => {
		const data = load();
		expect(data.plain.code).toContain('<Slideshow');
		expect(data.plain.code).not.toContain('createGalleryController');
		expect(data.external.code).toContain('createGalleryController');
		expect(data.external.code).toContain('createDesignController');
	});

	it('links a card with a photo to every demo page', async () => {
		await page.viewport(1280, 800);
		render(Index, { data: load(), params: {}, form: undefined });
		const cards = [...document.querySelectorAll<HTMLAnchorElement>('.cards a')];
		expect(cards.map((a) => a.getAttribute('href'))).toEqual(SLIDESHOW_PAGES.map((p) => `/slideshow/${p.slug}`));
		for (const card of cards) expect(card.querySelector('img')?.getAttribute('src')).toMatch(/^\/slideshow\/\w+\.webp$/);
		expect(document.body.innerHTML).not.toContain('spatial');
	});
});

describe('design pages', () => {
	for (const [design, Demo] of DESIGN_DEMOS) {
		it(`/slideshow/${design} shows exactly one main photo of that design`, async () => {
			await page.viewport(1280, 800);
			render(Demo, { source });
			expect(document.querySelector('[data-design-stage]')?.getAttribute('data-design-stage')).toBe(design);
			await expect.poll(mains).toBe(1);
			expect(document.querySelectorAll('[data-design-stage]')).toHaveLength(1);
			expect(document.querySelector('.demo-props')?.textContent).toContain('onselect');
		});
	}

	it.each([
		['grid', GridDemo],
		['motion', MotionDemo]
	] as [string, Demo][])('morphs the photos when a %s tile is clicked', async (_design, Demo) => {
		await page.viewport(1280, 800);
		render(Demo, { source });
		await expect.poll(mains).toBe(1);
		const start = vi.spyOn(document, 'startViewTransition');
		document.querySelector<HTMLButtonElement>('[data-design-stage] [data-slideshow-photo]:not([data-main])')!.click();
		expect(start).toHaveBeenCalledOnce();
		await start.mock.results[0].value.finished;
		expect(mains()).toBe(1);
		start.mockRestore();
	});

	it('switches Slivers drift, transition and seed', async () => {
		await page.viewport(1280, 800);
		render(SliversDemo, { source });
		await expect.poll(mains).toBe(1);
		for (const [name, value] of [['drift', 'random'], ['transition', 'shards'], ['seed', '42']]) {
			const radio = document.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`)!;
			radio.click();
			await expect.poll(() => radio.checked).toBe(true);
		}
		expect(mains()).toBe(1);
	});
});

describe('/slideshow/design-controls', () => {
	it('changes the displayed design when a picker button is pressed', async () => {
		await page.viewport(1280, 800);
		render(DesignControlsDemo, { source });
		await shown('deck');
		const picker = document.querySelector('[data-design-controls]')!;
		for (const [k, name] of PICKER.entries()) {
			button(name, picker).click();
			await shown(LAYERS[k]);
			await expect.poll(() => readout('design')).toBe(LAYERS[k]);
			expect(pressed(button(name, picker))).toBe('true');
		}
	});
});

describe('/slideshow/gallery-controls', () => {
	it('advances on Next', async () => {
		await page.viewport(1280, 800);
		render(GalleryControlsDemo, { source });
		await expect.poll(() => document.querySelector('[data-main]')).not.toBeNull();
		expect(readout('photo')).toBe('1 of 8');
		button('Next photo').click();
		await expect.poll(() => readout('photo')).toBe('2 of 8');
		await expect.poll(() => document.querySelector('[data-main]')?.getAttribute('aria-label')).toMatch(/photo 2\b/i);
	});
});

describe('/slideshow/container', () => {
	it('switches through all seven designs from the overlay picker', async () => {
		await page.viewport(1280, 800);
		render(ContainerDemo, { source });
		await shown('deck');
		const picker = document.querySelector('[data-design-controls]')!;
		expect(picker.getAttribute('aria-label')).toBe('Design');
		for (const [k, name] of PICKER.entries()) {
			button(name, picker).click();
			await shown(LAYERS[k]);
			await expect.poll(() => readout('design')).toBe(LAYERS[k]);
		}
	});

	it('keeps photo-order shuffle and design shuffle independent', async () => {
		await page.viewport(1280, 800);
		render(ContainerDemo, { source });
		await shown('deck');
		const restore = button('Original order');
		expect(restore.disabled).toBe(true);

		button('Shuffle photo order').click();
		await expect.poll(() => readout('order')).toBe('shuffled');
		expect(readout('design-shuffle')).toBe('off');
		expect(readout('design')).toBe('deck');
		expect(restore.disabled).toBe(false);

		restore.click();
		await expect.poll(() => readout('order')).toBe('original');

		button('Shuffle designs').click();
		await expect.poll(() => readout('design-shuffle')).toBe('on');
		expect(readout('order')).toBe('original');

		document.querySelector<HTMLElement>('[aria-roledescription="slideshow"]')!.focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => readout('photo')).toBe('2 of 8');
		expect(readout('order')).toBe('original');
	});
});

describe('layout', () => {
	for (const [width, height] of [
		[1280, 800],
		[375, 740]
	]) {
		it(`no demo page overflows horizontally at ${width}px`, async () => {
			await page.viewport(width, height);
			for (const [, Demo] of [...DESIGN_DEMOS, ...CONTROL_DEMOS]) {
				const { unmount } = render(Demo, { source });
				await expect.poll(() => document.querySelector('[data-slideshow-photo]')).not.toBeNull();
				expect(overflowsX()).toBe(false);
				unmount();
			}
		});
	}
});

import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Page from '../routes/slideshow/+page.svelte';
import { load } from '../routes/slideshow/+page.server';

const PICKER = ['deck', 'voronoi', 'moving grid', 'grid', 'coverflow', 'slivers', 'gallery'];
const LAYERS = ['deck', 'voronoi', 'motion', 'grid', 'coverflow', 'slivers', 'gallery'];
const STANDALONE = ['Grid', 'Deck', 'Voronoi', 'Moving Grid', 'Coverflow', 'Slivers', 'Gallery'];

const mount = () => render(Page, { data: load(), params: {}, form: undefined });
const readout = (key: string) => document.querySelector(`[data-readout="${key}"]`)!.textContent;
const pressed = (el: Element) => el.getAttribute('aria-pressed');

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

function overflowsX() {
	return document.documentElement.scrollWidth > document.documentElement.clientWidth;
}

describe('/slideshow', () => {
	it('loads both doc examples in order', () => {
		const data = load();
		expect(data.plain.code).toContain('<Slideshow');
		expect(data.plain.code).not.toContain('createGalleryController');
		expect(data.external.code).toContain('createGalleryController');
		expect(data.external.code).toContain('createDesignController');
	});

	it('switches through all seven designs from the overlay picker', async () => {
		await page.viewport(1280, 800);
		mount();
		await shown('deck');
		const picker = document.querySelector('[data-design-controls]')!;
		expect(picker.getAttribute('aria-label')).toBe('Design');
		for (const [k, name] of PICKER.entries()) {
			button(name, picker).click();
			await shown(LAYERS[k]);
			await expect.poll(() => readout('design')).toBe(LAYERS[k]);
			expect(pressed(button(name, picker))).toBe('true');
		}
	});

	it('keeps photo-order shuffle and design shuffle independent', async () => {
		await page.viewport(1280, 800);
		mount();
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

	it('loads each standalone design only when opened', async () => {
		await page.viewport(1280, 800);
		mount();
		for (const name of STANDALONE) {
			const view = document.querySelector<HTMLDetailsElement>(`[data-standalone="${name}"]`)!;
			expect(view.querySelector('[data-slideshow-photo]')).toBeNull();
			view.open = true;
			await expect.poll(() => view.querySelector('[data-slideshow-photo]')).not.toBeNull();
		}
	});

	for (const [width, height] of [
		[1280, 800],
		[375, 740]
	]) {
		it(`does not overflow horizontally at ${width}px`, async () => {
			await page.viewport(width, height);
			mount();
			await shown('deck');
			for (const view of document.querySelectorAll<HTMLDetailsElement>('[data-standalone]')) view.open = true;
			await expect.poll(() => document.querySelectorAll('[data-standalone] [data-slideshow-photo]').length).toBeGreaterThan(6);
			expect(overflowsX()).toBe(false);
		});
	}
});

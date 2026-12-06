import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'svelte/server';
import type { Component } from 'svelte';
import {
	createDesignController,
	createGalleryController,
	DesignControls,
	GalleryControls,
	Slideshow,
	type DesignModule
} from '#lib/slideshow/index.js';
import {
	CoverflowSlideshow,
	DeckSlideshow,
	GallerySlideshow,
	GridSlideshow,
	MotionSlideshow,
	SliversSlideshow,
	VoronoiSlideshow,
	type SlideshowDesignProps
} from '#lib/slideshow/designs/index.js';
import { itemsOf } from './slideshow-fixtures';

const items = itemsOf(6);
const DESIGNS: Record<string, Component<SlideshowDesignProps>> = {
	deck: DeckSlideshow,
	voronoi: VoronoiSlideshow,
	motion: MotionSlideshow,
	grid: GridSlideshow,
	coverflow: CoverflowSlideshow,
	slivers: SliversSlideshow,
	gallery: GallerySlideshow
};

const count = (html: string, pattern: RegExp) => html.match(new RegExp(pattern, 'g'))?.length ?? 0;

function watchTimers() {
	const started = vi.fn();
	for (const name of ['setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback'] as const) {
		if (name in globalThis) vi.spyOn(globalThis, name as 'setTimeout').mockImplementation((() => started(name)) as never);
	}
	return started;
}

afterEach(() => {
	vi.restoreAllMocks();
});

const MEASURED = ['deck', 'voronoi', 'motion', 'grid', 'slivers', 'gallery'];

describe('designs on the server', () => {
	for (const [name, Design] of Object.entries(DESIGNS)) {
		it(`${name} renders without measurements, timers or invalid numbers`, () => {
			const started = watchTimers();
			const { body } = render(Design, { props: { items, index: 2, onselect: () => {} } });
			expect(body).toMatch(/^<!--\[-->(<!--\$s\d+-->)?<div class="stage/);
			expect(body).not.toMatch(/NaN|Infinity|undefined/);
			expect(started).not.toHaveBeenCalled();
			if (MEASURED.includes(name)) expect(count(body, /data-slideshow-photo/), 'a measured design waits for its stage size').toBe(0);
			else expect(count(body, /alt="Photo p\d"/)).toBeGreaterThanOrEqual(items.length);
		});
	}
});

describe('container on the server', () => {
	it('renders one stage, one live region and the controls without loading a design or starting timers', () => {
		const started = watchTimers();
		const loader = vi.fn((): Promise<DesignModule> => new Promise(() => {}));
		const designs = createDesignController({ designs: { grid: loader, deck: loader }, design: 'grid', seed: 1 });
		const controller = createGalleryController({ items, playing: true });
		const { body } = render(Slideshow, { props: { controller, designs, designPicker: true, keys: 'stage' } });
		expect(loader, 'no module load on the server').not.toHaveBeenCalled();
		expect(started, 'no timer on the server').not.toHaveBeenCalled();
		expect(count(body, /role="region"/)).toBe(1);
		expect(count(body, /aria-live="polite"/)).toBe(1);
		expect(body).toContain('Photo 1 of 6');
		expect(body).toContain('data-slideshow-controls');
		expect(body).toContain('aria-label="Next photo"');
		expect(body).toContain('aria-label="Shuffle display styles"');
		expect(count(body, /data-design-layer/), 'no design is ready on the server').toBe(0);
	});

	it('renders the selected photo as a poster until a design is ready', () => {
		const controller = createGalleryController({ items, index: 3 });
		const { body } = render(Slideshow, { props: { controller, design: 'grid' } });
		expect(count(body, /data-slideshow-poster/)).toBe(1);
		expect(count(body, /<img/)).toBe(1);
		expect(body).toContain('alt="Photo p3"');
		expect(body).toContain('loading="eager"');
	});

	it('renders the controls alone with their live region', () => {
		const controller = createGalleryController({ items });
		const designs = createDesignController({ design: 'grid' });
		const gallery = render(GalleryControls, { props: { controller } }).body;
		expect(count(gallery, /aria-live="polite"/)).toBe(1);
		expect(gallery).toContain('Photo 1 of 6');
		const picker = render(DesignControls, { props: { controller: designs } }).body;
		expect(picker).toContain('aria-label="Shuffle display styles"');
	});
});

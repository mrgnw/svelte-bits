import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { SlideshowItem } from '#lib/slideshow/index.js';
import GridStage from './GridStage.svelte';
import { expectNoAxeViolations } from './axe';

function svg(width: number, height: number) {
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`)}`;
}

function item(id: string, width = 300, height = 200): SlideshowItem {
	return { id, src: `${svg(width, height)}#${id}`, width, height, alt: `Photo ${id}` };
}

const items = ['a', 'b', 'c', 'd', 'e'].map((id, k) => (k % 2 ? item(id, 200, 300) : item(id)));

const tiles = (root: ParentNode = document) => [...root.querySelectorAll<HTMLButtonElement>('[data-slideshow-photo]')];
const mains = (root: ParentNode = document) => root.querySelectorAll('[data-main]');
const srcOf = (tile: Element) => tile.querySelector('img')!.getAttribute('src');
const numberOf = (tile: Element) => Number(/photo (\d+)/i.exec(tile.getAttribute('aria-label')!)![1]);

async function settled(count: number) {
	await expect.poll(() => tiles().length).toBe(count);
}

describe('GridSlideshow standing alone', () => {
	it('renders the ordered items with exactly one main photo', async () => {
		render(GridStage, { items, index: 1, onselect: vi.fn() });
		await settled(items.length);
		expect(mains()).toHaveLength(1);
		expect(srcOf(mains()[0])).toBe(items[1].src);
		expect(mains()[0].getAttribute('aria-current')).toBe('true');
		for (const tile of tiles()) expect(srcOf(tile)).toBe(items[numberOf(tile) - 1].src);
		expect(new Set(tiles().map(numberOf))).toEqual(new Set([1, 2, 3, 4, 5]));
		expect(tiles().map((tile) => tile.querySelector('img')!.alt)).toContain('Photo b');
	});

	it('emits the clicked index and only valid indices', async () => {
		const onselect = vi.fn();
		render(GridStage, { items, index: 0, onselect });
		await settled(items.length);
		for (const tile of tiles()) tile.click();
		const emitted = onselect.mock.calls.map(([i]) => i);
		expect(emitted).toHaveLength(items.length);
		expect(emitted.every((i) => Number.isInteger(i) && i >= 0 && i < items.length)).toBe(true);
		expect(new Set(emitted)).toEqual(new Set([0, 1, 2, 3, 4]));
	});

	it('renders an empty stage for no items', async () => {
		render(GridStage, { items: [], index: 0, onselect: vi.fn() });
		await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
		expect(tiles()).toHaveLength(0);
		expect(document.querySelector('[data-testid=stage-0] .stage')).not.toBeNull();
	});

	it('fills the stage with a single item', async () => {
		render(GridStage, { items: [item('only')], index: 0, onselect: vi.fn(), width: 600, height: 400 });
		await settled(1);
		const rect = tiles()[0].getBoundingClientRect();
		expect([rect.width, rect.height]).toEqual([600, 400]);
		expect(mains()).toHaveLength(1);
	});

	it('follows a replaced item list and a parent index change', async () => {
		const onselect = vi.fn();
		const { rerender } = render(GridStage, { items, index: 4, onselect });
		await settled(5);
		const replaced = [item('x'), item('y'), item('z')];
		await rerender({ items: replaced });
		await settled(3);
		expect(srcOf(mains()[0])).toBe(replaced[2].src);
		await rerender({ index: 0 });
		await expect.poll(() => srcOf(mains()[0])).toBe(replaced[0].src);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('clamps an out-of-range index for rendering without writing back', async () => {
		const onselect = vi.fn();
		render(GridStage, { items, index: 99, onselect });
		await settled(5);
		expect(mains()).toHaveLength(1);
		expect(srcOf(mains()[0])).toBe(items[4].src);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('throws on a duplicate id in development', () => {
		expect(() => render(GridStage, { items: [item('a'), item('a')], index: 0, onselect: vi.fn() })).toThrow(/duplicate item id "a"/);
	});

	it('gives two instances distinct view-transition names', async () => {
		render(GridStage, { items, index: 0, onselect: vi.fn(), instances: 2 });
		await settled(items.length * 2);
		const names = tiles().map((tile) => tile.style.viewTransitionName);
		expect(names.every(Boolean)).toBe(true);
		expect(new Set(names).size).toBe(names.length);
		for (const n of [0, 1]) expect(mains(document.querySelector(`[data-testid=stage-${n}]`)!)).toHaveLength(1);
	});

	it('has no axe violations', async () => {
		render(GridStage, { items, index: 2, onselect: vi.fn() });
		await settled(items.length);
		await expectNoAxeViolations();
	});
});

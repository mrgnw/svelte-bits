import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { mount as mountComponent, unmount } from 'svelte';
import { SliversSlideshow } from '#lib/slideshow/designs/index.js';
import Stage from './CoverflowSliversGalleryStage.svelte';
import { expectNoAxeViolations } from './axe';
import { item, itemsOf, mains, nextFrames, numberOf, stageOf, tiles, wait } from './slideshow-fixtures';

const items = itemsOf(12);
const WIDTH = 1000;
const HEIGHT = 600;

type Props = Record<string, unknown>;

function mount(props: Props = {}) {
	const onselect = vi.fn();
	const view = render(Stage, { design: 'slivers', items, index: 0, onselect, width: WIDTH, height: HEIGHT, ...props } as never);
	return { onselect, ...view };
}

const slivers = (root: ParentNode = document) => tiles(root).filter((tile) => !tile.hasAttribute('data-main'));
const clips = (root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>('.slice')].map((slice) => slice.style.getPropertyValue('--clip'));
const shardLayers = () => document.querySelectorAll('[data-shard-layer]');

async function ready(root: ParentNode = document) {
	await expect.poll(() => slivers(root).length).toBeGreaterThan(1);
}

interface Seen {
	frames: number;
	mains: number;
	uncovered: number;
	hole: string;
}

function watchCoverage(stage: HTMLElement, ms: number): Promise<Seen> {
	const opacityOf = (el: Element | null) => {
		let value = 1;
		for (let node = el; node && node !== document.body; node = node.parentElement) value *= Number(getComputedStyle(node).opacity);
		return value;
	};
	const clearAt = (x: number, y: number) => {
		let clear = 1;
		for (const el of document.elementsFromPoint(x, y)) if (el.matches('.slice, .shard')) clear *= 1 - opacityOf(el);
		return clear;
	};
	const origin = stage.getBoundingClientRect();
	const first = stage.querySelector<HTMLElement>('[data-main]')!;
	const firstSize = { width: first.offsetWidth, height: first.offsetHeight };
	const seen: Seen = { frames: 0, mains: 0, uncovered: 0, hole: '' };
	const around = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]];
	return new Promise((done) => {
		const start = performance.now();
		const tick = () => {
			const found = stage.querySelectorAll('[data-main]');
			const current = stage.querySelectorAll('[data-slideshow-photo][aria-current="true"]');
			seen.mains = Math.max(seen.mains, found.length, current.length);
			const el = found[0] as HTMLElement | undefined;
			const now = el ? { width: el.offsetWidth, height: el.offsetHeight } : firstSize;
			for (const r of [firstSize, now]) {
				for (let gx = 0; gx < 16; gx++) {
					for (let gy = 0; gy < 10; gy++) {
						const x = origin.left + 3 + ((gx + 0.5) * (r.width - 6)) / 16;
						const y = origin.top + 3 + ((gy + 0.5) * (r.height - 6)) / 10;
						const clear = Math.min(...around.map(([dx, dy]) => clearAt(x + dx, y + dy)));
						if (clear > 0.01 && !seen.hole) seen.hole = `${Math.round(performance.now() - start)}ms ${Math.round(x)},${Math.round(y)}`;
						if (clear > 0.01) seen.uncovered += 1;
					}
				}
			}
			seen.frames += 1;
			if (performance.now() - start < ms) requestAnimationFrame(tick);
			else done(seen);
		};
		requestAnimationFrame(tick);
	});
}

beforeAll(async () => {
	await page.viewport(WIDTH + 100, HEIGHT + 100);
});

afterEach(() => {
	document.querySelector('#shard-hit')?.remove();
});

describe('SliversSlideshow standing alone', () => {
	it('renders the main photo and the slivers around it', async () => {
		mount({ index: 1 });
		await ready();
		expect(mains()).toHaveLength(1);
		expect(numberOf(mains()[0])).toBe(2);
		expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
		expect(mains()[0].querySelector('img')!.alt).toBe('Photo p1');
		expect(tiles().map(numberOf)).toContain(3);
		expect(slivers().map(numberOf)).not.toContain(2);
		expect(new Set(tiles().map(numberOf)).size).toBe(tiles().length);
	});

	it('emits the clicked index and only valid indices', async () => {
		const { onselect } = mount();
		await ready();
		for (const tile of tiles()) tile.click();
		const emitted = onselect.mock.calls.map(([i]) => i);
		expect(emitted).toHaveLength(tiles().length);
		expect(emitted.every((i) => Number.isInteger(i) && i >= 0 && i < items.length)).toBe(true);
	});

	it('selects the focused sliver with Enter and Space', async () => {
		const { onselect } = mount();
		await ready();
		const target = slivers()[1];
		target.focus();
		await userEvent.keyboard('{Enter}');
		expect(onselect).toHaveBeenLastCalledWith(numberOf(target) - 1, 0);
		await userEvent.keyboard(' ');
		expect(onselect).toHaveBeenCalledTimes(2);
	});

	it('moves its tiles with a transition even without a container defining the easing', async () => {
		mount();
		await ready();
		const style = getComputedStyle(mains()[0]);
		expect(style.transitionProperty).toContain('transform');
		expect(style.transitionDuration.split(',')[0].trim()).toBe('0.45s');
	});

	it('does not drift by default', async () => {
		mount({ seed: 7 });
		await ready();
		const before = clips();
		await wait(1800);
		expect(clips()).toEqual(before);
		expect(document.querySelector('[data-crossed]')).toBeNull();
	});

	it('starts a random drift deterministically from its seed', async () => {
		mount({ instances: 3, drift: 'random', shards: true, seed: [7, 7, 8] });
		await expect.poll(() => slivers(stageOf(2)).length).toBeGreaterThan(1);
		const [a, b, c] = [0, 1, 2].map((n) => clips(stageOf(n)));
		expect(a.length).toBeGreaterThan(1);
		expect(a).toEqual(b);
		expect(a).not.toEqual(c);
	});

	it.each([
		{ name: 'morph (default)', props: {}, cell: 0 },
		{ name: 'morph (default)', props: {}, cell: 2 },
		{ name: 'shards', props: { transition: 'shards' }, cell: 0 },
		{ name: 'shards', props: { transition: 'shards' }, cell: 2 },
		{ name: 'auto with random drift', props: { transition: 'auto', drift: 'random', shards: true }, cell: 2 },
	])('keeps one covered main when cell $cell is clicked ($name)', async ({ props, cell }) => {
		mount({ follow: true, seed: 7, ...props });
		await ready();
		await wait(600);
		const style = document.createElement('style');
		style.id = 'shard-hit';
		style.textContent = '.shard { pointer-events: auto !important }';
		document.head.append(style);
		const stage = stageOf();
		const watching = watchCoverage(stage, 1500);
		slivers(stage)[cell].click();
		const seen = await watching;
		await wait(100);
		expect(seen.hole).toBe('');
		expect(seen.frames).toBeGreaterThan(10);
		expect(seen.mains).toBe(1);
		expect(seen.uncovered).toBe(0);
		await expect.poll(() => shardLayers().length, { timeout: 3000 }).toBe(0);
	});

	it.each([
		{ name: 'transition shards', props: { transition: 'shards' } },
		{ name: 'auto with random drift', props: { transition: 'auto', drift: 'random', shards: true } },
	])('never leaves the main empty while shards swap ($name)', async ({ props }) => {
		const { rerender } = mount({ seed: 7, ...props });
		await ready();
		await wait(600);
		const counts: number[] = [];
		const sampling = new Promise<void>((done) => {
			const start = performance.now();
			const tick = () => {
				const layers = [...document.querySelectorAll<HTMLElement>('[data-main] .slice, [data-shard-layer]')];
				counts.push(layers.filter((el) => Number(getComputedStyle(el).opacity) > 0.01).length);
				if (performance.now() - start < 1500) requestAnimationFrame(tick);
				else done();
			};
			requestAnimationFrame(tick);
		});
		await rerender({ index: 1 });
		await expect.poll(() => shardLayers().length).toBeGreaterThan(0);
		await sampling;
		expect(Math.min(...counts)).toBeGreaterThan(0);
		expect(Math.max(...counts)).toBeGreaterThan(1);

		for (let k = 2; k <= 9; k++) await rerender({ index: k });
		await expect.poll(() => numberOf(mains()[0])).toBe(10);
		await expect.poll(() => shardLayers().length, { timeout: 4000 }).toBe(0);
		expect(mains()).toHaveLength(1);
		expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
	});

	it('follows a parent index change without writing it back', async () => {
		const { onselect, rerender } = mount();
		await ready();
		await rerender({ index: 4 });
		await expect.poll(() => numberOf(mains()[0])).toBe(5);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('marks and fades under reduced motion without shard layers', async () => {
		const { rerender } = mount({ reducedMotion: true, transition: 'shards' });
		await ready();
		expect(stageOf().querySelector('.stage')!.hasAttribute('data-reduced')).toBe(true);
		await rerender({ index: 1 });
		await expect.poll(() => numberOf(mains()[0])).toBe(2);
		await nextFrames(4);
		expect(mains()).toHaveLength(1);
		await expect.poll(() => shardLayers().length, { timeout: 3000 }).toBe(0);
	});

	it('is not marked reduced when motion is allowed', async () => {
		mount({ reducedMotion: false });
		await ready();
		expect(stageOf().querySelector('.stage')!.hasAttribute('data-reduced')).toBe(false);
	});

	it('keeps two instances independent', async () => {
		const { onselect } = mount({ instances: 2 });
		await expect.poll(() => slivers(stageOf(1)).length).toBeGreaterThan(1);
		expect(mains(stageOf(0))).toHaveLength(1);
		expect(mains(stageOf(1))).toHaveLength(1);
		slivers(stageOf(1))[0].click();
		expect(onselect).toHaveBeenCalledWith(expect.any(Number), 1);
		expect(onselect.mock.calls.every(([, instance]) => instance === 1)).toBe(true);
	});

	it('clamps an out-of-range index for rendering without writing back', async () => {
		const { onselect } = mount({ index: 99 });
		await ready();
		expect(mains()).toHaveLength(1);
		expect(numberOf(mains()[0])).toBe(items.length);
		await wait(300);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('renders an empty stage for no items', async () => {
		const { onselect } = mount({ items: [] });
		await nextFrames(3);
		expect(tiles()).toHaveLength(0);
		expect(stageOf().querySelector('.stage')).not.toBeNull();
		expect(onselect).not.toHaveBeenCalled();
	});

	it('fits a single item to the stage', async () => {
		mount({ items: [item('only')] });
		await expect.poll(() => tiles().length).toBe(1);
		const rect = tiles()[0].getBoundingClientRect();
		expect(Math.round(rect.height)).toBe(HEIGHT);
		expect(rect.width).toBeCloseTo(HEIGHT * 1.5, 0);
		expect(mains()).toHaveLength(1);
	});

	it('has no axe violations', async () => {
		mount({ index: 2 });
		await ready();
		await expectNoAxeViolations();
	});

	it('keeps its z-order inside its own stage', async () => {
		render(Stage, { design: 'slivers', items: itemsOf(8), index: 0, onselect: vi.fn() } as never);
		await expect.poll(() => mains().length).toBe(1);
		const header = document.body.appendChild(document.createElement('div'));
		header.style.cssText = 'position:fixed;inset:0;z-index:1';
		const box = mains()[0].getBoundingClientRect();
		expect(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)).toBe(header);
		header.remove();
	});

	it('holds its drift mid-move while paused and picks it up again', async () => {
		let paused = $state(false);
		const host = document.body.appendChild(document.createElement('div'));
		host.style.cssText = `position: relative; width: ${WIDTH}px; height: ${HEIGHT}px`;
		const app = mountComponent(SliversSlideshow, {
			target: host,
			props: {
				items,
				index: 0,
				onselect: () => {},
				reducedMotion: false,
				drift: 'sync',
				seed: 7,
				get paused() {
					return paused;
				}
			}
		});
		await ready(host);
		const rest = clips(host);
		await expect.poll(() => clips(host), { timeout: 5000 }).not.toEqual(rest);
		paused = true;
		await nextFrames();
		const held = clips(host);
		await wait(300);
		expect(clips(host)).toEqual(held);
		expect(held).not.toEqual(rest);
		paused = false;
		await expect.poll(() => clips(host), { timeout: 1000 }).not.toEqual(held);
		await unmount(app);
		host.remove();
	});
});

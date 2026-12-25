import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { SlideshowItem } from '#lib/slideshow/index.js';
import Stage from './DeckVoronoiMotionStage.svelte';
import { expectNoAxeViolations } from './axe';

type Design = 'deck' | 'voronoi' | 'motion';

function svg(width: number, height: number) {
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`)}`;
}

function item(id: string, width = 300, height = 200): SlideshowItem {
	return { id, src: `${svg(width, height)}#${id}`, width, height, alt: `Photo ${id}` };
}

const items = ['a', 'b', 'c', 'd', 'e'].map((id, k) => (k % 2 ? item(id, 200, 300) : item(id)));

const tiles = (root: ParentNode = document) => [...root.querySelectorAll<HTMLButtonElement>('[data-slideshow-photo]')];
const mains = (root: ParentNode = document) => root.querySelectorAll<HTMLButtonElement>('[data-main]');
const srcOf = (tile: Element) => tile.querySelector('img')!.getAttribute('src');
const numberOf = (tile: Element) => Number(/photo (\d+)/i.exec(tile.getAttribute('aria-label')!)![1]);
const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function settled(design: Design, count = items.length) {
	if (design === 'deck') await expect.poll(() => tiles().length).toBeGreaterThan(1);
	else await expect.poll(() => tiles().length).toBe(count);
}

const designs: Design[] = ['deck', 'voronoi', 'motion'];

afterEach(() => {
	vi.restoreAllMocks();
});

describe.each(designs)('%s standing alone', (design) => {
	it('renders the ordered items with exactly one main photo', async () => {
		render(Stage, { design, items, index: 1, onselect: vi.fn() });
		await settled(design);
		expect(mains()).toHaveLength(1);
		expect(srcOf(mains()[0])).toBe(items[1].src);
		expect(mains()[0].getAttribute('aria-current')).toBe('true');
		expect(tiles().filter((tile) => tile.getAttribute('aria-current') === 'true')).toHaveLength(1);
		for (const tile of tiles()) expect(srcOf(tile)).toBe(items[numberOf(tile) - 1].src);
		const shown = new Set(tiles().map(numberOf));
		expect(shown.size).toBe(tiles().length);
		if (design !== 'deck') expect(shown).toEqual(new Set([1, 2, 3, 4, 5]));
		expect(tiles().map((tile) => tile.querySelector('img')!.alt)).toContain('Photo b');
	});

	it('emits the clicked index and only valid indices', async () => {
		const onselect = vi.fn();
		render(Stage, { design, items, index: 0, onselect });
		await settled(design);
		const shown = tiles();
		for (const tile of shown) tile.click();
		const emitted = onselect.mock.calls.map(([i]) => i);
		expect(emitted).toHaveLength(shown.length);
		expect(emitted.every((i) => Number.isInteger(i) && i >= 0 && i < items.length)).toBe(true);
		expect(new Set(emitted)).toEqual(new Set(shown.map((tile) => numberOf(tile) - 1)));
	});

	it('takes keyboard focus on a photo and selects it with Enter', async () => {
		const onselect = vi.fn();
		render(Stage, { design, items, index: 0, onselect });
		await settled(design);
		const target = tiles().find((tile) => tile.hasAttribute('data-main'))!;
		target.focus();
		expect(document.activeElement).toBe(target);
		await userEvent.keyboard('{Enter}');
		expect(onselect).toHaveBeenCalledExactlyOnceWith(0);
		const other = tiles().find((tile) => !tile.hasAttribute('data-main'))!;
		other.focus();
		expect(document.activeElement).toBe(other);
		await userEvent.keyboard('{Enter}');
		expect(onselect).toHaveBeenLastCalledWith(numberOf(other) - 1);
	});

	it('renders an empty stage for no items', async () => {
		render(Stage, { design, items: [], index: 0, onselect: vi.fn() });
		await frame();
		await frame();
		expect(tiles()).toHaveLength(0);
		expect(document.querySelector('[data-testid=stage-0] .stage')).not.toBeNull();
	});

	it('fills the stage with a single item', async () => {
		render(Stage, { design, items: [item('only')], index: 0, onselect: vi.fn(), width: 600, height: 400 });
		await expect.poll(() => tiles().length).toBe(1);
		expect([tiles()[0].offsetWidth, tiles()[0].offsetHeight]).toEqual([600, 400]);
		expect(mains()).toHaveLength(1);
	});

	it('follows a replaced item list and a parent index change', async () => {
		const onselect = vi.fn();
		const { rerender } = render(Stage, { design, items, index: 4, onselect });
		await settled(design);
		const replaced = [item('x'), item('y'), item('z')];
		await rerender({ items: replaced });
		await expect.poll(() => srcOf(mains()[0])).toBe(replaced[2].src);
		await rerender({ index: 0 });
		await expect.poll(() => srcOf(mains()[0])).toBe(replaced[0].src);
		expect(mains()).toHaveLength(1);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('clamps an out-of-range index for rendering without writing back', async () => {
		const onselect = vi.fn();
		render(Stage, { design, items, index: 99, onselect });
		await settled(design);
		expect(mains()).toHaveLength(1);
		expect(srcOf(mains()[0])).toBe(items[4].src);
		expect(onselect).not.toHaveBeenCalled();
	});

	it('throws on a duplicate id in development', () => {
		expect(() => render(Stage, { design, items: [item('a'), item('a')], index: 0, onselect: vi.fn() })).toThrow(/duplicate item id "a"/);
	});

	it('mounts two instances with one main each and no shared view-transition-name', async () => {
		render(Stage, { design, items, index: 0, onselect: vi.fn(), instances: 2 });
		await expect.poll(() => tiles(document.querySelector('[data-testid=stage-1]')!).length).toBeGreaterThan(1);
		for (const n of [0, 1]) expect(mains(document.querySelector(`[data-testid=stage-${n}]`)!)).toHaveLength(1);
		const names = (n: number) =>
			[...document.querySelectorAll(`[data-testid=stage-${n}] *`)]
				.map((el) => getComputedStyle(el).viewTransitionName)
				.filter((name) => name !== 'none');
		const all = [...names(0), ...names(1)];
		expect(new Set(all).size).toBe(all.length);
		if (design === 'motion') expect(names(0).length).toBeGreaterThan(0);
	});

	it('has no axe violations', async () => {
		render(Stage, { design, items, index: 2, onselect: vi.fn() });
		await settled(design);
		await expectNoAxeViolations();
	});
});

describe('reduced motion', () => {
	function emulate(value: 'reduce' | 'no-preference') {
		return cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });
	}

	afterEach(() => emulate('no-preference'));

	it('deck deals flat cards and no bed card', async () => {
		render(Stage, { design: 'deck', items, index: 0, onselect: vi.fn(), reducedMotion: true });
		await settled('deck');
		expect(document.querySelector('[data-testid=stage-0] .stage')!.classList.contains('still')).toBe(true);
		expect(tiles().every((tile) => tile.style.rotate === '0deg')).toBe(true);
		expect(mains()[0].style.scale).toBe('1');
	});

	it('deck follows the OS preference when the prop is unset', async () => {
		await emulate('reduce');
		render(Stage, { design: 'deck', items, index: 0, onselect: vi.fn() });
		await settled('deck');
		await expect.poll(() => document.querySelector('[data-testid=stage-0] .stage')!.classList.contains('still')).toBe(true);
	});

	it('voronoi morphs on an index change, and only fades when reduced', async () => {
		const morphs = () => document.getAnimations().filter((a) => (a.effect as KeyframeEffect).getTiming().duration === 520);
		const { rerender } = render(Stage, { design: 'voronoi', items, index: 0, onselect: vi.fn(), reducedMotion: false });
		await settled('voronoi');
		await rerender({ index: 2 });
		await expect.poll(() => morphs().length).toBeGreaterThan(0);
		for (const animation of morphs()) animation.finish();
		await rerender({ reducedMotion: true });
		await rerender({ index: 4 });
		await frame();
		await frame();
		expect(morphs()).toHaveLength(0);
	});

	it('motion pauses its lanes', async () => {
		render(Stage, { design: 'motion', items, index: 0, onselect: vi.fn(), reducedMotion: true });
		await settled('motion');
		const bands = [...document.querySelectorAll<HTMLElement>('.band')];
		expect(bands.length).toBeGreaterThan(0);
		for (const band of bands) {
			expect(band.hasAttribute('data-still')).toBe(true);
			expect(getComputedStyle(band.querySelector('.track')!).animationPlayState).toBe('paused');
		}
	});

	it('motion follows the OS preference when the prop is unset', async () => {
		await emulate('reduce');
		render(Stage, { design: 'motion', items, index: 0, onselect: vi.fn() });
		await settled('motion');
		await expect.poll(() => document.querySelector('.band')!.hasAttribute('data-still')).toBe(true);
	});
});

describe('stacking', () => {
	it.each(['deck', 'voronoi'] as const)('%s keeps its z-order inside its own stage', async (design) => {
		render(Stage, { design, items, index: 0, onselect: vi.fn() });
		await settled(design);
		const header = document.body.appendChild(document.createElement('div'));
		header.style.cssText = 'position:fixed;inset:0;z-index:1';
		const box = mains()[0].getBoundingClientRect();
		expect(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)).toBe(header);
		header.remove();
	});
});

describe('Deck', () => {
	let captured: { id: number; ms: number | undefined }[];
	let cleared: unknown[];

	beforeEach(() => {
		captured = [];
		cleared = [];
		vi.spyOn(HTMLElement.prototype, 'setPointerCapture').mockImplementation(() => {});
		const realSet = window.setTimeout.bind(window);
		const realClear = window.clearTimeout.bind(window);
		vi.spyOn(window, 'setTimeout').mockImplementation(((handler: TimerHandler, ms?: number, ...args: unknown[]) => {
			const id = realSet(handler, ms, ...args);
			captured.push({ id, ms });
			return id;
		}) as typeof setTimeout);
		vi.spyOn(window, 'clearTimeout').mockImplementation(((id?: number) => {
			cleared.push(id);
			realClear(id);
		}) as typeof clearTimeout);
	});

	function pointer(type: string, target: Element, x: number, y: number) {
		target.dispatchEvent(
			new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'mouse', isPrimary: true, button: 0, clientX: x, clientY: y }),
		);
	}

	async function throwMain(main: Element, dx: number) {
		const box = main.getBoundingClientRect();
		const x = box.x + box.width / 2;
		const y = box.y + box.height / 2;
		pointer('pointerdown', main, x, y);
		for (let step = 1; step <= 6; step++) {
			pointer('pointermove', main, x + (dx * step) / 6, y);
			await frame();
		}
		pointer('pointerup', main, x + dx, y);
	}

	const flights = () => captured.filter(({ ms }) => ms === 700);

	it('promotes a clicked pile card and settles it as the main photo', async () => {
		const onselect = vi.fn();
		const { rerender } = render(Stage, { design: 'deck', items, index: 0, onselect });
		await settled('deck');
		const pile = tiles().find((tile) => tile.classList.contains('pile'))!;
		const target = numberOf(pile) - 1;
		pile.click();
		expect(onselect).toHaveBeenCalledExactlyOnceWith(target);
		await rerender({ index: target });
		await expect.poll(() => srcOf(mains()[0])).toBe(items[target].src);
		expect(mains()).toHaveLength(1);
		const rect = () => JSON.stringify(Object.values(mains()[0].getBoundingClientRect().toJSON()).map((n) => Math.round(Number(n))));
		let before = '';
		await expect
			.poll(async () => {
				const now = rect();
				const still = now === before;
				before = now;
				await pause(120);
				return still;
			}, { timeout: 5000 })
			.toBe(true);
		expect(mains()[0].style.zIndex).toBe('40');
	});

	it('flings the main photo, emits the next index and lands it again', async () => {
		const onselect = vi.fn();
		render(Stage, { design: 'deck', items, index: 0, onselect });
		await settled('deck');
		await throwMain(mains()[0], 300);
		expect(onselect).toHaveBeenCalledExactlyOnceWith(1);
		expect(mains()[0].style.zIndex).toBe('100');
		expect(flights()).toHaveLength(1);
		await expect.poll(() => mains()[0].style.zIndex, { timeout: 3000 }).toBe('40');
	});

	it('wraps a fling of the last photo to index 0', async () => {
		const onselect = vi.fn();
		render(Stage, { design: 'deck', items, index: 4, onselect });
		await settled('deck');
		await throwMain(mains()[0], -300);
		expect(onselect).toHaveBeenCalledExactlyOnceWith(0);
	});

	it('returns a short slow drag to the pile without selecting', async () => {
		const onselect = vi.fn();
		render(Stage, { design: 'deck', items, index: 0, onselect });
		await settled('deck');
		const main = mains()[0];
		const box = main.getBoundingClientRect();
		const x = box.x + box.width / 2;
		const y = box.y + box.height / 2;
		const home = main.style.translate;
		pointer('pointerdown', main, x, y);
		pointer('pointermove', main, x + 20, y);
		await pause(200);
		pointer('pointerup', main, x + 20, y);
		await expect.poll(() => main.style.translate).toBe(home);
		expect(onselect).not.toHaveBeenCalled();
		expect(flights()).toHaveLength(0);
	});

	it('selects without a flight when motion is reduced', async () => {
		const onselect = vi.fn();
		render(Stage, { design: 'deck', items, index: 0, onselect, reducedMotion: true });
		await settled('deck');
		await throwMain(mains()[0], 300);
		expect(onselect).toHaveBeenCalledExactlyOnceWith(1);
		expect(mains()[0].style.zIndex).toBe('40');
		expect(flights()).toHaveLength(0);
	});

	it('clears its flight timer when unmounted mid-fling', async () => {
		const onselect = vi.fn();
		const { unmount } = render(Stage, { design: 'deck', items, index: 0, onselect });
		await settled('deck');
		await throwMain(mains()[0], 300);
		const [flight] = flights();
		expect(flight).toBeDefined();
		expect(cleared).not.toContain(flight.id);
		unmount();
		expect(cleared).toContain(flight.id);
		await pause(800);
		expect(onselect).toHaveBeenCalledTimes(1);
	});
});

describe('Voronoi', () => {
	const stage = { width: 800, height: 500 };

	beforeEach(() => page.viewport(900, 700));

	function ownerAt(x: number, y: number) {
		const root = document.querySelector('[data-testid=stage-0]')!.getBoundingClientRect();
		return document.elementFromPoint(root.left + x, root.top + y)?.closest<HTMLButtonElement>('button[data-slideshow-photo]') ?? null;
	}

	it('covers the stage with clipped polygons and gives every photo a hit area', async () => {
		render(Stage, { design: 'voronoi', items, index: 1, onselect: vi.fn(), ...stage });
		await settled('voronoi');
		let covered = 0;
		let total = 0;
		const owners = new Set<Element>();
		for (let x = 5; x < stage.width; x += 11) {
			for (let y = 5; y < stage.height; y += 11) {
				const owner = ownerAt(x, y);
				total++;
				if (owner) {
					covered++;
					owners.add(owner);
				}
			}
		}
		expect(covered / total).toBeGreaterThan(0.95);
		expect(owners.size).toBe(items.length);
		for (const tile of tiles()) {
			const x = tile.offsetLeft + tile.offsetWidth / 2;
			const y = tile.offsetTop + tile.offsetHeight / 2;
			expect(ownerAt(x, y), `photo ${numberOf(tile)} owns its own hit centre (${x}, ${y})`).toBe(tile);
		}
	});

	it('promotes the neighbouring polygon that was clicked', async () => {
		const onselect = vi.fn();
		render(Stage, { design: 'voronoi', items, index: 1, onselect, ...stage });
		await settled('voronoi');
		const neighbour = tiles().find((tile) => !tile.hasAttribute('data-main'))!;
		const owner = ownerAt(neighbour.offsetLeft + neighbour.offsetWidth / 2, neighbour.offsetTop + neighbour.offsetHeight / 2)!;
		owner.querySelector<HTMLElement>('.shape')!.click();
		expect(onselect).toHaveBeenCalledExactlyOnceWith(numberOf(neighbour) - 1);
	});

	it('does not catch clicks outside every polygon', async () => {
		const onselect = vi.fn();
		render(Stage, { design: 'voronoi', items, index: 1, onselect, ...stage });
		await settled('voronoi');
		expect(ownerAt(-5, -5)).toBeNull();
		expect(onselect).not.toHaveBeenCalled();
	});
});

describe('Moving Grid', () => {
	const wide = { width: 900, height: 400 };
	const portraitMain = 1;

	const stageRect = () => document.querySelector('[data-testid=stage-0]')!.getBoundingClientRect();
	const rel = (el: Element) => {
		const root = stageRect();
		const box = el.getBoundingClientRect();
		return { left: box.left - root.left, right: box.right - root.left, top: box.top - root.top, bottom: box.bottom - root.top };
	};

	it('declares an eased hover scale standing alone, without the container easing variable', async () => {
		render(Stage, { design: 'motion', items, index: 0, onselect: vi.fn(), ...wide });
		await settled('motion');
		const image = document.querySelector<HTMLElement>('.tile img')!;
		const timing = getComputedStyle(image).transitionTimingFunction;
		expect(timing).toBe('ease, cubic-bezier(0.23, 1, 0.32, 1)');
	});

	it('centres the main photo between two bands that cover the rest of the stage', async () => {
		render(Stage, { design: 'motion', items, index: portraitMain, onselect: vi.fn(), ...wide });
		await settled('motion');
		const main = rel(mains()[0]);
		expect(Math.abs((main.left + main.right) / 2 - wide.width / 2)).toBeLessThan(1);
		expect(main.top).toBeCloseTo(0, 0);
		expect(main.bottom).toBeCloseTo(wide.height, 0);
		const bands = [...document.querySelectorAll('.band')].map(rel).sort((a, b) => a.left - b.left);
		expect(bands).toHaveLength(2);
		expect(bands[0].left).toBeCloseTo(0, 0);
		expect(bands[0].right).toBeLessThanOrEqual(main.left + 0.5);
		expect(bands[1].left).toBeGreaterThanOrEqual(main.right - 0.5);
		expect(bands[1].right).toBeCloseTo(wide.width, 0);
		expect(main.left - bands[0].right).toBeLessThan(12);
		expect(bands[1].left - main.right).toBeLessThan(12);
	});

	it('fills each band with lanes that each carry every other photo and hide their copies', async () => {
		render(Stage, { design: 'motion', items, index: portraitMain, onselect: vi.fn(), ...wide });
		await settled('motion');
		const others = new Set([0, 2, 3, 4]);
		for (const band of document.querySelectorAll('.band')) {
			const lanes = [...band.querySelectorAll('.lane')];
			expect(lanes.length).toBeGreaterThan(0);
			const box = rel(band);
			const edges = lanes.map(rel);
			const vertical = band.getAttribute('data-axis') === 'y';
			const first = edges[0];
			const last = edges[edges.length - 1];
			if (vertical) {
				expect(first.left).toBeCloseTo(box.left, 0);
				expect(last.right).toBeCloseTo(box.right, 0);
			} else {
				expect(first.top).toBeCloseTo(box.top, 0);
				expect(last.bottom).toBeCloseTo(box.bottom, 0);
			}
			for (const lane of lanes) {
				const ids = new Set([...lane.querySelectorAll<HTMLElement>('.tile')].map((tile) => Number(tile.dataset.i)));
				expect(ids).toEqual(others);
			}
		}
		const tileButtons = [...document.querySelectorAll<HTMLElement>('.tile')];
		const copies = tileButtons.filter((tile) => !tile.hasAttribute('data-slideshow-photo'));
		expect(copies.length).toBeGreaterThan(0);
		expect(copies.every((tile) => tile.getAttribute('aria-hidden') === 'true' && !tile.hasAttribute('aria-label'))).toBe(true);
		expect(tileButtons.filter((tile) => tile.hasAttribute('data-slideshow-photo'))).toHaveLength(others.size);
	});

	it('names the clicked tile for the promotion and pauses the lanes until it settles', async () => {
		const onselect = vi.fn();
		render(Stage, { design: 'motion', items, index: portraitMain, onselect, ...wide });
		await settled('motion');
		const copy = [...document.querySelectorAll<HTMLElement>('.tile[aria-hidden="true"]')].find((tile) => tile.dataset.i === '3')!;
		copy.click();
		expect(onselect).toHaveBeenCalledExactlyOnceWith(3);
		expect(copy.style.viewTransitionName).toMatch(/-photo-3$/);
		await expect.poll(() => [...document.querySelectorAll('.band')].every((band) => band.hasAttribute('data-still'))).toBe(true);
		await expect.poll(() => [...document.querySelectorAll('.band')].some((band) => band.hasAttribute('data-still')), { timeout: 3000 }).toBe(false);
	});

	it('promotes from either side and keeps the transition names unique across two instances', async () => {
		const onselect = vi.fn();
		render(Stage, { design: 'motion', items, index: portraitMain, onselect, instances: 2, ...wide });
		await expect.poll(() => tiles().length).toBe(items.length * 2);
		const bands = [...document.querySelectorAll('[data-testid=stage-0] .band')].sort(
			(a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left,
		);
		expect(bands).toHaveLength(2);
		for (const [side, band] of bands.entries()) {
			const tile = band.querySelector<HTMLElement>('.tile')!;
			tile.click();
			expect(onselect).toHaveBeenLastCalledWith(Number(tile.dataset.i));
			expect(onselect).toHaveBeenCalledTimes(side + 1);
		}
		const names = (n: number) =>
			[...document.querySelectorAll(`[data-testid=stage-${n}] *`)]
				.map((el) => getComputedStyle(el).viewTransitionName)
				.filter((name) => name !== 'none');
		expect(names(0).length).toBeGreaterThan(0);
		expect(names(1).length).toBeGreaterThan(0);
		const all = [...names(0), ...names(1)];
		expect(new Set(all).size).toBe(all.length);
	});

	it('clears its release timer when unmounted', async () => {
		const realSet = window.setTimeout.bind(window);
		const realClear = window.clearTimeout.bind(window);
		const held: number[] = [];
		const cleared: unknown[] = [];
		vi.spyOn(window, 'setTimeout').mockImplementation(((handler: TimerHandler, ms?: number, ...args: unknown[]) => {
			const id = realSet(handler, ms, ...args);
			if (ms === 1000) held.push(id);
			return id;
		}) as typeof setTimeout);
		vi.spyOn(window, 'clearTimeout').mockImplementation(((id?: number) => {
			cleared.push(id);
			realClear(id);
		}) as typeof clearTimeout);
		const { unmount } = render(Stage, { design: 'motion', items, index: portraitMain, onselect: vi.fn(), ...wide });
		await settled('motion');
		document.querySelector<HTMLElement>('.tile')!.click();
		expect(held).toHaveLength(1);
		unmount();
		expect(cleared).toContain(held[0]);
	});

	it('lets Tab reach every photo once and brings the focused tile into its lane', async () => {
		render(Stage, { design: 'motion', items, index: portraitMain, onselect: vi.fn(), ...wide });
		await settled('motion');
		const reachable = [...document.querySelectorAll<HTMLElement>('.tile')].filter((tile) => tile.tabIndex >= 0);
		expect(reachable.map((tile) => Number(tile.dataset.i)).sort()).toEqual([0, 2, 3, 4]);
		mains()[0].focus();
		for (let k = 0; k < reachable.length; k++) {
			await userEvent.keyboard('{Tab}');
			const tile = document.activeElement as HTMLElement;
			expect(reachable).toContain(tile);
			await frame();
			const box = tile.getBoundingClientRect();
			const lane = tile.closest('.lane')!.getBoundingClientRect();
			expect(box.top).toBeGreaterThanOrEqual(lane.top - 1);
			expect(box.bottom).toBeLessThanOrEqual(lane.bottom + 1);
		}
	});

	it('moves focus to the main photo when the focused tile is promoted', async () => {
		const onselect = vi.fn();
		const { rerender } = render(Stage, { design: 'motion', items, index: portraitMain, onselect, ...wide });
		await settled('motion');
		mains()[0].focus();
		await userEvent.keyboard('{Tab}{Enter}');
		const picked = onselect.mock.calls[0][0];
		await rerender({ index: picked });
		await expect.poll(() => document.activeElement?.hasAttribute('data-main')).toBe(true);
	});

	it('holds its lanes while paused', async () => {
		const { rerender } = render(Stage, { design: 'motion', items, index: portraitMain, onselect: vi.fn(), paused: true, ...wide });
		await settled('motion');
		const states = () => new Set([...document.querySelectorAll('.track')].map((track) => getComputedStyle(track).animationPlayState));
		expect(states()).toEqual(new Set(['paused']));
		await rerender({ paused: false });
		await expect.poll(states).toEqual(new Set(['running']));
	});

	it('keeps the focused tile on screen when the page can scroll', async () => {
		const filler = document.body.appendChild(document.createElement('div'));
		filler.style.height = '4000px';
		render(Stage, { design: 'motion', items, index: portraitMain, onselect: vi.fn(), ...wide });
		await settled('motion');
		mains()[0].focus();
		for (const keys of ['{Tab}', '{Tab}', '{Tab}', '{Tab}', '{Shift>}{Tab}{/Shift}', '{Shift>}{Tab}{/Shift}']) {
			await userEvent.keyboard(keys);
			await frame();
			const box = document.activeElement!.getBoundingClientRect();
			expect(document.activeElement!.classList.contains('tile')).toBe(true);
			expect(box.top).toBeGreaterThanOrEqual(-1);
			expect(box.bottom).toBeLessThanOrEqual(innerHeight + 1);
		}
		filler.remove();
	});

	it('leaves focus alone when the viewer moved away before the photo changed', async () => {
		const { rerender } = render(Stage, { design: 'motion', items, index: portraitMain, onselect: vi.fn(), ...wide });
		await settled('motion');
		const tile = document.querySelector<HTMLElement>('.tile[data-slideshow-photo]')!;
		tile.focus();
		tile.click();
		tile.blur();
		await frame();
		await rerender({ index: Number(tile.dataset.i) });
		await frame();
		expect(document.activeElement).toBe(document.body);
	});
});

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDesignController, designHooks } from './design-controller.svelte.js';
import { createGalleryController, stageHooks } from './gallery-controller.svelte.js';
import type { DesignLoader, DesignModule, DesignRegistry } from './internal/load-design.js';
import type { SlideshowItem } from './types.js';

const flush = () => new Promise<void>((done) => setImmediate(done));

function moduleOf(name: string): DesignModule {
	return { default: (() => name) as unknown as DesignModule['default'] };
}

function registry<D extends string>(names: readonly D[], special: Partial<Record<D, DesignLoader>> = {}): DesignRegistry<D> {
	return Object.fromEntries(names.map((name) => [name, special[name] ?? (() => Promise.resolve(moduleOf(name)))])) as DesignRegistry<D>;
}

function deferred() {
	let resolve!: (module: DesignModule) => void;
	let reject!: (reason: Error) => void;
	const promise = new Promise<DesignModule>((done, fail) => ((resolve = done), (reject = fail)));
	return { promise, resolve, reject };
}

function items(count: number): readonly SlideshowItem[] {
	return Array.from({ length: count }, (_, i) => ({ id: `p${i}`, src: `/p${i}.jpg`, width: 3, height: 2 }));
}

const SEVEN = ['deck', 'voronoi', 'motion', 'grid', 'coverflow', 'slivers', 'gallery'] as const;

describe('design controller', () => {
	beforeAll(() => vi.stubGlobal('document', {}));
	afterAll(() => vi.unstubAllGlobals());

	it('starts no module load when created without a document (server render)', () => {
		vi.unstubAllGlobals();
		const loader = vi.fn(() => Promise.resolve(moduleOf('grid')));
		const c = createDesignController({ designs: { grid: loader, deck: loader }, design: 'grid' });
		vi.stubGlobal('document', {});
		expect(loader).not.toHaveBeenCalled();
		expect([c.design, c.shown, c.displayed, c.loading]).toEqual(['grid', 'grid', undefined, undefined]);
	});

	it('draws a seeded, repeatable sequence', () => {
		const draws = (seed: number) => {
			const c = createDesignController({ designs: registry(SEVEN), shuffle: true, seed });
			return Array.from({ length: 40 }, () => c.drawNext());
		};
		expect(draws(7), 'the same seed draws the same sequence').toEqual(draws(7));
		expect(draws(7), 'another seed draws another sequence').not.toEqual(draws(8));
	});

	it('never repeats a draw, never draws weight 0, and still lets weight 0 be picked', () => {
		const c = createDesignController({ designs: registry(SEVEN), shuffle: true, seed: 85 });
		expect([c.design, c.shown, c.shuffle], 'starts at the first design').toEqual(['deck', 'deck', true]);
		let previous = c.shown;
		for (let i = 0; i < 3000; i++) {
			const next = c.drawNext();
			if (next === previous) expect.fail(`draw ${i} repeats ${previous}`);
			if (next === 'gallery') expect.fail('weight 0 is never drawn');
			if (c.shown !== next) expect.fail('a draw shows the drawn design');
			previous = next;
		}
		expect(c.design, 'draws change what is shown, not the selection').toBe('deck');
		c.pick('gallery');
		expect([c.design, c.shown, c.shuffle], 'a weight-0 design can be picked; pick keeps shuffle on').toEqual(['gallery', 'gallery', true]);
		expect(c.drawNext()).not.toBe('gallery');
	});

	it('handles a single design, unknown names and a single positive weight', () => {
		const c = createDesignController({ designs: registry(['solo'] as const), shuffle: true, seed: 1 });
		expect([c.drawNext(), c.drawNext()], 'a single-design registry redraws itself').toEqual(['solo', 'solo']);
		expect(c.weights, 'a design without a default weight gets 1').toEqual({ solo: 1 });
		const extended = createDesignController({ designs: registry([...SEVEN, 'extra'] as const) });
		expect([extended.weights.deck, extended.weights.gallery, extended.weights.extra], 'known designs keep their default weights').toEqual([5, 0, 1]);
		const named = createDesignController({ designs: registry(['a', 'b'] as const), weights: { a: 1 }, shuffle: true, seed: 1 });
		expect([named.drawNext(), named.drawNext()], 'the only positive weight is the only candidate').toEqual(['a', 'a']);
	});

	it('rejects unknown designs, empty registries and invalid weights', () => {
		expect(() => createDesignController({ designs: registry(SEVEN), design: 'filmstrip' as never })).toThrow(/unknown design "filmstrip"/);
		expect(() => createDesignController({ designs: {} })).toThrow(/registry is empty/);
		expect(() => createDesignController({ designs: registry(SEVEN), weights: { deck: -1, grid: 1 } })).toThrow(RangeError);
		expect(() => createDesignController({ designs: registry(SEVEN), weights: { deck: 0 } })).toThrow(RangeError);
		const c = createDesignController({ designs: registry(SEVEN) });
		expect(() => (c.weights = { shards: 1 } as never)).toThrow(/unknown design "shards"/);
		expect(() => (c.design = 'filmstrip' as never)).toThrow(/unknown design/);
		c.weights = { grid: 2, slivers: 1 };
		expect(c.weights, 'a custom map replaces the defaults').toEqual({ grid: 2, slivers: 1 });
	});

	it('reports only its own actions through onchange', () => {
		const changes: { design: string; shuffle: boolean }[] = [];
		const c = createDesignController({ designs: registry(SEVEN), design: 'grid', onchange: (s) => void changes.push(s), seed: 3 });
		c.shuffle = true;
		c.design = 'voronoi';
		expect(changes, 'assignments are silent').toEqual([]);
		expect(c.shown, 'assigning design shows it at once').toBe('voronoi');
		c.shuffle = false;
		c.toggleShuffle();
		expect(changes, 'toggleShuffle reports once').toEqual([{ design: 'voronoi', shuffle: true }]);
		expect(c.shown, 'enabling shuffle keeps the shown design').toBe('voronoi');
		const drawn = c.drawNext();
		c.toggleShuffle();
		expect([c.design, c.shown, c.shuffle], 'disabling shuffle keeps the shown design selected').toEqual([drawn, drawn, false]);
		expect(changes.at(-1)).toEqual({ design: drawn, shuffle: false });
		c.pick('coverflow');
		expect(changes.at(-1), 'pick reports the selection').toEqual({ design: 'coverflow', shuffle: false });
		expect(changes).toHaveLength(3);
	});

	it('draws once per committed photo change and never on parent writes', async () => {
		const designs = createDesignController({ designs: registry(['a', 'b'] as const), seed: 9 });
		const hooks = designHooks(designs);
		const gallery = createGalleryController({ items: items(10) });
		const stop = stageHooks(gallery).drive({
			prepare: () => Promise.resolve(),
			commit: async (_, apply) => {
				if (apply()) hooks.committed();
			}
		});
		gallery.next();
		await flush();
		expect(designs.shown, 'shuffle off never draws').toBe('a');

		designs.shuffle = true;
		gallery.next();
		await flush();
		expect([gallery.index, designs.shown], 'a committed change draws once').toEqual([2, 'b']);
		gallery.select(5);
		await flush();
		expect(designs.shown, 'each committed change draws once').toBe('a');

		gallery.index = 7;
		gallery.items = items(4);
		gallery.shuffleOrder(1);
		gallery.restoreOrder();
		gallery.toggle();
		gallery.toggle();
		await flush();
		expect(designs.shown, 'parent writes, list and order changes and playback never draw').toBe('a');

		gallery.select(gallery.index);
		await flush();
		expect(designs.shown, 'selecting the current photo is not a change').toBe('a');

		gallery.next();
		gallery.next();
		gallery.next();
		await flush();
		expect(designs.shown, 'three quick steps draw three times, one per commit').toBe('b');
		stop();
	});

	it('keeps the previous design on stage while a slow one loads; a stale load never wins', async () => {
		const slow = deferred();
		const c = createDesignController({ designs: registry(['a', 'b', 'c'] as const, { b: () => slow.promise }) });
		await flush();
		expect([c.displayed, c.loading], 'the first design loads').toEqual(['a', undefined]);
		expect(designHooks(c).module, 'the layer gets the module').toBeTruthy();
		c.design = 'b';
		expect([c.shown, c.displayed, c.loading], 'a slow design keeps the previous one on stage').toEqual(['b', 'a', 'b']);
		c.design = 'c';
		await flush();
		expect([c.shown, c.displayed, c.loading], 'a newer request wins').toEqual(['c', 'c', undefined]);
		slow.resolve(moduleOf('b'));
		await flush();
		expect(c.displayed, 'a stale load never takes the stage').toBe('c');
	});

	it('falls back from a failed load and retries on the next request', async () => {
		let attempts = 0;
		const broken = () => {
			attempts += 1;
			return Promise.reject(new Error('chunk failed'));
		};
		const c = createDesignController({ designs: registry(['a', 'b', 'c'] as const, { b: broken }) });
		await flush();
		c.design = 'b';
		await flush();
		expect([c.shown, c.displayed, c.failed, c.design], 'a failed load falls back to the design on stage').toEqual(['a', 'a', 'b', 'b']);
		c.design = 'b';
		await flush();
		expect(attempts, 'a failed design retries on the next request').toBe(2);
		c.design = 'c';
		await flush();
		expect([c.displayed, c.failed], 'a successful load clears the failure').toEqual(['c', undefined]);

		const first = createDesignController({ designs: registry(['a', 'b', 'c'] as const, { a: broken, b: broken }) });
		await flush();
		await flush();
		expect([first.shown, first.displayed, first.failed], 'a failed first load walks the registry').toEqual(['c', 'c', undefined]);
		const none = createDesignController({ designs: registry(['a'] as const, { a: broken }) });
		await flush();
		expect([none.displayed, none.failed], 'with nothing loadable the stage stays empty').toEqual([undefined, 'a']);
	});

	it('wraps the fallback search and ends it after trying each design once', async () => {
		const broken = () => Promise.reject(new Error('chunk failed'));
		const last = createDesignController({ designs: registry(SEVEN, { gallery: broken }), design: 'gallery' });
		await flush();
		await flush();
		expect([last.shown, last.displayed, last.failed], 'a failed last design wraps to the start of the registry').toEqual(['deck', 'deck', undefined]);
		const wrap = createDesignController({ designs: registry(['a', 'b', 'c'] as const, { b: broken, c: broken }), design: 'b' });
		await flush();
		await flush();
		await flush();
		expect([wrap.shown, wrap.displayed], 'the search wraps past other failures').toEqual(['a', 'a']);
		const all = createDesignController({ designs: registry(['a', 'b', 'c'] as const, { a: broken, b: broken, c: broken }), design: 'b' });
		for (let i = 0; i < 6; i++) await flush();
		expect([all.displayed, all.loading], 'with everything failing the search ends, trying each design once').toEqual([undefined, undefined]);
	});

	it('leaves the selection on the displayed design when a drawn load fails', async () => {
		const slow = deferred();
		const c = createDesignController({ designs: registry(['a', 'b'] as const, { b: () => slow.promise }), shuffle: true, seed: 1 });
		await flush();
		c.drawNext();
		expect([c.shown, c.displayed], 'the draw waits for a slow load').toEqual(['b', 'a']);
		c.toggleShuffle();
		expect(c.design, 'turning shuffle off selects the shown design').toBe('b');
		slow.reject(new Error('chunk failed'));
		await flush();
		expect([c.shown, c.displayed, c.design], 'a failed load leaves the selection on the displayed design').toEqual(['a', 'a', 'a']);
		c.pick('b');
		expect(c.design, 'an explicit pick keeps naming the picked design').toBe('b');
	});

	it('keeps its own frozen copy of the weights', () => {
		const given = { a: 1, b: 2 };
		const c = createDesignController({ designs: registry(['a', 'b'] as const), weights: given });
		given.a = 0;
		given.b = 0;
		expect(c.weights, 'the controller keeps its own copy').toEqual({ a: 1, b: 2 });
		expect(() => ((c.weights as { a: number }).a = 0)).toThrow(TypeError);
		const next = { a: 3, b: 1 };
		c.weights = next;
		next.a = -1;
		expect(c.weights, 'the setter copies too').toEqual({ a: 3, b: 1 });
		expect(c.weights).not.toBe(next);
		expect(Object.isFrozen(c.weights)).toBe(true);
		expect(Object.isFrozen(createDesignController({ designs: registry(['a'] as const) }).weights)).toBe(true);
	});

	it('preloads every eligible design once and skips weight 0', async () => {
		const loaded: string[] = [];
		const counting = <D extends string>(names: readonly D[]) =>
			Object.fromEntries(names.map((name) => [name, () => (loaded.push(name), Promise.resolve(moduleOf(name)))])) as DesignRegistry<D>;
		const c = createDesignController({ designs: counting(SEVEN) });
		await flush();
		designHooks(c).preload();
		await flush();
		expect(loaded.sort(), 'preload warms every eligible design once and skips weight 0').toEqual(['coverflow', 'deck', 'grid', 'motion', 'slivers', 'voronoi']);
		designHooks(c).preload();
		expect(loaded, 'a second preload reuses the cache').toHaveLength(6);
	});
});

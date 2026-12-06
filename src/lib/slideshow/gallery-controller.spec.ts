import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGalleryController, stageHooks } from './gallery-controller.svelte.js';
import type { SlideshowItem } from './types.js';

function list(count: number, prefix = 'p'): readonly SlideshowItem[] {
	return Object.freeze(
		Array.from({ length: count }, (_, i) => Object.freeze({ id: `${prefix}${i}`, src: `/${prefix}${i}.jpg`, width: 3, height: 2 }))
	);
}

function recorder() {
	const calls: number[] = [];
	return { calls, onchange: (index: number) => void calls.push(index) };
}

function deferred() {
	let resolve!: () => void;
	const promise = new Promise<void>((done) => (resolve = done));
	return { promise, resolve };
}

const flush = () => new Promise<void>((done) => setImmediate(done));
const tick = (ms: number) => vi.advanceTimersByTime(ms);

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('gallery controller', () => {
	it('has safe defaults and no-op navigation on empty and single lists', () => {
		const empty = createGalleryController();
		expect([empty.items.length, empty.index, empty.playing, empty.interval, empty.shuffled]).toEqual([0, 0, false, 4000, false]);
		empty.next();
		empty.last();
		empty.shuffleOrder(1);
		expect(empty.index, 'navigation on an empty list is a no-op').toBe(0);

		const single = createGalleryController({ items: list(1) });
		single.next();
		expect(single.index, 'navigation on a single item stays put').toBe(0);
		expect(() => createGalleryController({ interval: 0 })).toThrow(RangeError);
		expect(() => (single.interval = Number.NaN)).toThrow(RangeError);
	});

	it('keeps parent writes and list replacement silent; user actions fire once', async () => {
		const { calls, onchange } = recorder();
		const c = createGalleryController({ items: list(10), index: 8, onchange });
		const shorter = list(5);
		c.items = shorter;
		expect(c.index, 'list replacement clamps the index').toBe(4);
		expect(c.order).toEqual([0, 1, 2, 3, 4]);
		c.items = shorter;
		c.index = 99;
		expect(c.index, 'parent index write clamps high').toBe(4);
		c.index = -3;
		expect(c.index, 'parent index write clamps low').toBe(0);
		c.index = 2;
		expect(calls, 'parent writes and list replacement are silent').toEqual([]);

		c.next();
		await flush();
		expect(c.index).toBe(3);
		expect(calls, 'a user action fires onchange once').toEqual([3]);
		c.previous();
		c.previous();
		c.previous();
		c.previous();
		await flush();
		expect(c.index, 'previous wraps from the first photo to the last').toBe(4);
		c.first();
		c.select('p3');
		await flush();
		expect(c.index, 'select by id').toBe(3);
		expect(() => c.select('missing')).toThrow(/no item with id "missing"/);
		c.select(3);
		await flush();
		expect(calls, 'without a stage each user change commits at once and fires once; a repeat does not').toEqual([3, 2, 1, 0, 4, 0, 3]);
	});

	it('lets a newer request supersede stale ones; parent writes, list changes and teardown invalidate', async () => {
		const { calls, onchange } = recorder();
		const c = createGalleryController({ items: list(10), onchange });
		const waits = new Map<number, ReturnType<typeof deferred>>();
		const release = stageHooks(c).drive({
			prepare(index) {
				const wait = deferred();
				waits.set(index, wait);
				return wait.promise;
			},
			async commit(_index, apply) {
				apply();
			}
		});
		expect(() => stageHooks(c).drive({ prepare: async () => {}, commit: async () => {} })).toThrow(/one stage/);

		c.select(3);
		c.select(5);
		waits.get(5)!.resolve();
		await flush();
		waits.get(3)!.resolve();
		await flush();
		expect(c.index, 'a newer request supersedes an older one').toBe(5);
		expect(calls, 'the stale request never commits').toEqual([5]);

		c.select(2);
		c.index = 7;
		waits.get(2)!.resolve();
		await flush();
		expect(c.index, 'a parent write invalidates a pending request').toBe(7);

		c.select(1);
		c.items = list(10, 'q');
		waits.get(1)!.resolve();
		await flush();
		expect(c.index, 'list replacement invalidates a pending request').toBe(7);

		c.select(4);
		release();
		waits.get(4)!.resolve();
		await flush();
		expect(c.index, 'stage teardown invalidates a pending request').toBe(7);
		expect(calls).toEqual([5]);
	});

	it('lands rapid next x8 on the eighth photo with one onchange', async () => {
		const { calls, onchange } = recorder();
		const c = createGalleryController({ items: list(12), onchange });
		stageHooks(c).drive({
			prepare: () => new Promise<void>((done) => setImmediate(done)),
			async commit(_index, apply) {
				apply();
			}
		});
		for (let i = 0; i < 8; i++) c.next();
		await flush();
		await flush();
		expect(c.index, 'rapid next x8 lands on the eighth photo after the first').toBe(8);
		expect(calls).toEqual([8]);
	});

	it('shuffles the photo order deterministically and restores it, keeping the current photo', () => {
		const source = list(9);
		const c = createGalleryController({ items: source, index: 4 });
		const current = c.orderedItems[4].id;
		c.shuffleOrder(42);
		expect(c.shuffled).toBe(true);
		expect(c.index).toBe(4);
		expect(c.orderedItems[4].id, 'shuffleOrder keeps the current photo current').toBe(current);
		expect(c.order).not.toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
		expect([...c.order].sort(), 'order is a permutation').toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
		expect(c.items, 'source items are untouched').toBe(source);

		const twin = createGalleryController({ items: source, index: 4 });
		twin.shuffleOrder(42);
		expect(twin.order, 'the same seed gives the same order').toEqual(c.order);

		c.index = 1;
		const shown = c.orderedItems[1].id;
		c.restoreOrder();
		expect(c.shuffled).toBe(false);
		expect(c.order).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
		expect(c.orderedItems[c.index].id, 'restoreOrder keeps the current photo current').toBe(shown);
	});

	it('autoplays only on screen, follows interval changes and stops after teardown', () => {
		const { calls, onchange } = recorder();
		const c = createGalleryController({ items: list(20), onchange });
		const stage = stageHooks(c).watch(0);
		c.play();
		tick(10_000);
		expect(c.index, 'no ticks before the stage is on screen').toBe(0);
		stage.setOnScreen(true);
		tick(4000);
		expect(c.index, 'autoplay advances after one interval').toBe(1);
		expect(calls, 'autoplay fires onchange').toEqual([1]);
		c.interval = 1000;
		tick(1000);
		expect(c.index, 'an interval change restarts the timer at the new rate').toBe(2);
		c.toggle();
		tick(10_000);
		expect(c.index, 'pause stops ticks').toBe(2);
		c.playing = true;
		stage.setOnScreen(false);
		tick(10_000);
		expect(c.index, 'off screen stops ticks').toBe(2);
		stage.setOnScreen(true);
		tick(1000);
		expect(c.index).toBe(3);
		stage.release();
		tick(60_000);
		expect(c.index, 'no tick after teardown').toBe(3);
		expect(vi.getTimerCount(), 'no timers left after teardown').toBe(0);
	});

	it('holds autoplay for resumeAfter after a user action, then one interval', () => {
		const c = createGalleryController({ items: list(20), playing: true, interval: 4000 });
		const stage = stageHooks(c).watch(5000);
		stage.setOnScreen(true);
		tick(3000);
		c.next();
		expect(c.index).toBe(1);
		tick(5000);
		tick(3999);
		expect(c.index, 'a user action holds autoplay for resumeAfter, then one interval').toBe(1);
		tick(1);
		expect(c.index).toBe(2);
		stage.release();
		expect(vi.getTimerCount()).toBe(0);
	});

	it('keeps two controllers independent', () => {
		const a = createGalleryController({ items: list(5), playing: true, interval: 1000 });
		const b = createGalleryController({ items: list(5), playing: true, interval: 1000 });
		const stageA = stageHooks(a).watch(0);
		const stageB = stageHooks(b).watch(0);
		stageA.setOnScreen(true);
		stageB.setOnScreen(true);
		stageB.release();
		b.next();
		tick(1000);
		expect([a.index, b.index], 'two controllers keep their own index and timer').toEqual([1, 1]);
		stageA.release();
	});

	it('drops an older onchange after a parent write or a newer selection', async () => {
		const { calls, onchange } = recorder();
		const c = createGalleryController({ items: list(10), onchange });
		const finish = deferred();
		stageHooks(c).drive({
			prepare: async () => {},
			async commit(_index, apply) {
				apply();
				await finish.promise;
			}
		});
		c.select(3);
		await flush();
		expect(c.index, 'apply ran before the commit promise settles').toBe(3);
		c.index = 7;
		finish.resolve();
		await flush();
		expect([c.index, calls], 'a parent write after apply drops the older onchange').toEqual([7, []]);

		const second = deferred();
		let later = false;
		const other = createGalleryController({ items: list(10), onchange: (i) => void calls.push(i) });
		stageHooks(other).drive({
			prepare: async () => {},
			async commit(_index, apply) {
				apply();
				if (!later) await second.promise;
			}
		});
		other.select(2);
		await flush();
		later = true;
		other.select(5);
		await flush();
		second.resolve();
		await flush();
		expect([other.index, calls], 'a newer selection after apply drops the older onchange').toEqual([5, [5]]);
	});

	it('keeps the interaction hold across visibility updates; explicit play starts at once', () => {
		const c = createGalleryController({ items: list(20), playing: true, interval: 4000 });
		const stage = stageHooks(c).watch(5000);
		stage.setOnScreen(true);
		tick(1000);
		c.next();
		expect(c.index).toBe(1);
		tick(2000);
		stage.setOnScreen(false);
		stage.setOnScreen(true);
		tick(3000);
		expect(c.index, 'a visibility update does not end the interaction hold').toBe(1);
		tick(3999);
		expect(c.index, 'autoplay resumes one full interval after the hold ends').toBe(1);
		tick(1);
		expect(c.index).toBe(2);
		c.pause();
		c.play();
		tick(4000);
		expect(c.index, 'an explicit play starts at once, ignoring a hold').toBe(3);
		stage.release();
	});

	it('starts no interval for zero or one item and starts once the list grows', () => {
		const started = vi.spyOn(globalThis, 'setInterval');
		const empty = createGalleryController({});
		const single = createGalleryController({ items: list(1) });
		for (const c of [empty, single]) {
			const stage = stageHooks(c).watch(0);
			stage.setOnScreen(true);
			c.play();
			expect(c.playing, 'playing reflects the request even with nothing to advance').toBe(true);
			stage.release();
		}
		expect(started, 'no interval starts for zero or one item').not.toHaveBeenCalled();
		const growing = createGalleryController({ items: list(1), playing: true, interval: 1000 });
		const stage = stageHooks(growing).watch(0);
		stage.setOnScreen(true);
		expect(started).not.toHaveBeenCalled();
		growing.items = list(3);
		tick(1000);
		expect(growing.index, 'playback starts once the list has two items').toBe(1);
		growing.items = list(1);
		tick(5000);
		expect(growing.index).toBe(0);
		stage.release();
	});

	it('keeps the committed state after a failed prepare or commit and allows a retry', async () => {
		const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
		const { calls, onchange } = recorder();
		const c = createGalleryController({ items: list(10), onchange });
		let failPrepare = true;
		let failCommit = false;
		stageHooks(c).drive({
			async prepare() {
				if (failPrepare) throw new Error('decode failed');
			},
			async commit(_index, apply) {
				if (failCommit) throw new Error('design module failed');
				apply();
			}
		});
		c.select(3);
		await flush();
		expect([c.index, calls], 'a failed prepare keeps the committed state').toEqual([0, []]);
		failPrepare = false;
		c.select(3);
		await flush();
		expect([c.index, calls], 'the same target can be requested again after a failure').toEqual([3, [3]]);

		failCommit = true;
		c.select(6);
		await flush();
		expect([c.index, calls], 'a failed commit keeps the committed state').toEqual([3, [3]]);
		failCommit = false;
		c.select(6);
		await flush();
		expect([c.index, calls], 'the same target can be requested again after a failed commit').toEqual([6, [3, 6]]);
		expect(errors, 'failures are reported').toHaveBeenCalledTimes(2);
	});

	it('rejects a value that is not a gallery controller', () => {
		expect(() => stageHooks({} as never)).toThrow(/not a gallery controller/);
	});
});

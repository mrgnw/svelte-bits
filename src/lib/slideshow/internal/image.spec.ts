import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SlideshowItem } from '../types.js';

let decode: () => Promise<void> = async () => {};
const created: FakeImage[] = [];

class FakeImage {
	decoding = '';
	fetchPriority = '';
	sizes = '';
	srcset = '';
	src = '';
	decode = () => decode();
	constructor() {
		created.push(this);
	}
}

function item(name: string, extra: Partial<SlideshowItem> = {}): SlideshowItem {
	return { id: name, src: `/${name}.jpg`, width: 3, height: 2, ...extra };
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('Image', FakeImage);
	decode = async () => {};
	created.length = 0;
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('decodePhoto', () => {
	it('clears its wait timer after an early decode', async () => {
		const { decodePhoto } = await import('./image.js');
		await decodePhoto(item('early'), '100px', 400);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('settles and clears its timer when aborted', async () => {
		const { decodePhoto } = await import('./image.js');
		decode = () => new Promise(() => {});
		const controller = new AbortController();
		const pending = decodePhoto(item('aborted'), '100px', 400, controller.signal);
		expect(vi.getTimerCount()).toBe(1);
		controller.abort();
		await pending;
		expect(vi.getTimerCount()).toBe(0);
	});

	it('stops waiting for a stuck decode at maxWait', async () => {
		const { decodePhoto } = await import('./image.js');
		decode = () => new Promise(() => {});
		let done = false;
		const pending = decodePhoto(item('slow'), '100px', 20).then(() => (done = true));
		await vi.advanceTimersByTimeAsync(19);
		expect(done).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		await pending;
		expect(vi.getTimerCount()).toBe(0);
	});
});

describe('warmPhoto sources', () => {
	it('warms src when the item has no srcset or sources', async () => {
		const { warmPhoto } = await import('./image.js');
		await warmPhoto(item('plain'), '100px');
		expect(created.at(-1)).toMatchObject({ src: '/plain.jpg', srcset: '', sizes: '' });
	});

	it('prefers the first source over the fallback srcset', async () => {
		const { warmPhoto } = await import('./image.js');
		const sources = [{ srcset: '/a.avif 800w', type: 'image/avif' }, { srcset: '/a.webp 800w', type: 'image/webp' }];
		await warmPhoto(item('a', { srcset: '/a.jpg 800w', sources }), '120px');
		expect(created.at(-1)).toMatchObject({ srcset: '/a.avif 800w', sizes: '120px', src: '' });
	});

	it('uses the fallback srcset when there are no sources', async () => {
		const { warmPhoto } = await import('./image.js');
		await warmPhoto(item('b', { srcset: '/b.jpg 800w' }), '120px');
		expect(created.at(-1)).toMatchObject({ srcset: '/b.jpg 800w', sizes: '120px' });
	});

	it('warms distinct sources at the same size separately and repeats once', async () => {
		const { warmPhoto } = await import('./image.js');
		const before = created.length;
		await warmPhoto(item('c', { srcset: '/c.jpg 800w' }), '140px');
		await warmPhoto(item('d', { srcset: '/d.jpg 800w' }), '140px');
		await warmPhoto(item('c', { srcset: '/c.jpg 800w' }), '140px');
		expect(created.length - before).toBe(2);
	});
});

describe('sizes', () => {
	it('sizes the main photo to its fitted width and a tile to its cover width', async () => {
		const { coverSizes, mainSizes } = await import('./image.js');
		expect(mainSizes({ w: 3, h: 2 }, { width: 1000, height: 800 })).toBe('1000px');
		expect(mainSizes({ w: 2, h: 3 }, { width: 1000, height: 600 })).toBe('400px');
		expect(coverSizes({ w: 3, h: 2 }, { width: 100, height: 100 })).toBe('150px');
		expect(coverSizes({ w: 2, h: 3 }, { width: 100, height: 100 })).toBe('100px');
	});
});

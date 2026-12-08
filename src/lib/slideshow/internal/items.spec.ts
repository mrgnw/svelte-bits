import { DEV } from 'esm-env';
import { describe, expect, it } from 'vitest';
import type { SlideshowItem } from '../types.js';
import { focusOf } from './geometry.js';
import { checkUniqueIds, photosOf } from './items.js';

function item(id: string, extra: Partial<SlideshowItem> = {}): SlideshowItem {
	return { id, src: `/${id}.jpg`, width: 300, height: 200, ...extra };
}

const list = [item('a'), item('b', { width: 200, height: 300, focus: [10, 90] }), item('c')];

describe('item contract', () => {
	it('accepts empty, single and unique lists', () => {
		expect(() => checkUniqueIds([])).not.toThrow();
		expect(() => checkUniqueIds([item('only')])).not.toThrow();
		expect(() => checkUniqueIds(list)).not.toThrow();
	});

	it('throws with the duplicate id in development', () => {
		expect(() => checkUniqueIds([item('a'), item('b'), item('a')])).toThrow(/duplicate item id "a"/);
		expect(() => photosOf([item('x'), item('x')])).toThrow(/duplicate item id "x"/);
	});

	it('defaults to esm-env DEV, which Vitest resolves to true', () => {
		expect(DEV).toBe(true);
		expect(() => photosOf([item('x'), item('x')])).toThrow(/duplicate item id "x"/);
	});

	it('maps items to photos in order, with id as name and intrinsic size', () => {
		const photos = photosOf(list);
		expect(photos.map((photo) => [photo.name, photo.w, photo.h])).toEqual([
			['a', 300, 200],
			['b', 200, 300],
			['c', 300, 200],
		]);
		expect(photos.every((photo, i) => photo.item === list[i])).toBe(true);
		expect(photos[1].focus).toEqual([10, 90]);
	});

	it('maps replaced, empty and single lists afresh', () => {
		expect(photosOf([list[2], list[0]]).map((photo) => photo.name)).toEqual(['c', 'a']);
		expect(photosOf([])).toEqual([]);
		expect(photosOf([list[0]]).map((photo) => photo.name)).toEqual(['a']);
	});

	it('defaults focus to the centre and clamps it at use', () => {
		expect(focusOf(item('d'))).toEqual([50, 50]);
		expect(focusOf(item('e', { focus: [-20, 130] }))).toEqual([0, 100]);
		expect(focusOf(item('f', { focus: [100.5, -0.1] }))).toEqual([100, 0]);
		expect(focusOf(photosOf([item('g', { focus: [150, 25] })])[0])).toEqual([100, 25]);
	});
});

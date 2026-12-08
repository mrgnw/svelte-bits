import { DEV } from 'esm-env';
import { describe, expect, it } from 'vitest';
import { createGalleryController } from '#lib/slideshow/index.js';
import { itemsOf } from './slideshow-fixtures';

describe('duplicate ids in the browser dev build', () => {
	it('resolves esm-env DEV to true', () => {
		expect(DEV).toBe(true);
	});

	it('throws with the duplicate id at construction and on replacement', () => {
		const [first, second] = itemsOf(2);
		expect(() => createGalleryController({ items: [first, { ...second, id: first.id }] })).toThrow(
			new RegExp(`duplicate item id "${first.id}"`)
		);
		const controller = createGalleryController({ items: [first, second] });
		expect(() => (controller.items = [second, second])).toThrow(new RegExp(`duplicate item id "${second.id}"`));
	});
});

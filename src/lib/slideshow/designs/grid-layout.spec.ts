import { describe, expect, it } from 'vitest';
import { gridSlots, MIN_TILE, WINDOW } from './grid-layout.js';

const shapes = Array.from({ length: 200 }, (_, k) => (k % 3 === 0 ? { w: 2, h: 3 } : { w: 3, h: 2 }));

describe('gridSlots', () => {
	it.each([
		{ width: 1440, height: 900 },
		{ width: 390, height: 844 },
		{ width: 1000, height: 690 },
	])('covers a $width x $height stage with unique slots, main first', (stage) => {
		for (const index of [0, 1, 199]) {
			const slots = gridSlots(stage, shapes, index);
			expect(slots.length).toBeLessThanOrEqual(WINDOW);
			expect(new Set(slots.map((slot) => slot.i)).size).toBe(slots.length);
			expect(slots[0].i).toBe(index);
			const area = slots.reduce((sum, { rect }) => sum + rect.width * rect.height, 0);
			expect(area / (stage.width * stage.height)).toBeGreaterThan(0.97);
		}
	});

	it('keeps tiles at least MIN_TILE on a wide stage', () => {
		const wide = gridSlots({ width: 1440, height: 900 }, shapes, 0);
		expect(wide.slice(1).every(({ rect }) => Math.min(rect.width, rect.height) >= MIN_TILE)).toBe(true);
	});

	it('lays a thin leftover strip below the main photo', () => {
		const sliver = gridSlots({ width: 1000, height: 690 }, shapes, 1);
		expect(sliver.length).toBeGreaterThan(2);
		expect(sliver.slice(1).every(({ rect }) => rect.y >= sliver[0].rect.height)).toBe(true);
	});

	it('fills the stage with a single photo', () => {
		expect(gridSlots({ width: 300, height: 200 }, [{ w: 3, h: 2 }], 0)).toEqual([
			{ i: 0, rect: { x: 0, y: 0, width: 300, height: 200 } },
		]);
	});

	it('renders nothing for no photos or an unmeasured stage', () => {
		expect(gridSlots({ width: 300, height: 200 }, [], 0)).toEqual([]);
		expect(gridSlots({ width: 0, height: 0 }, shapes, 0)).toEqual([]);
	});
});

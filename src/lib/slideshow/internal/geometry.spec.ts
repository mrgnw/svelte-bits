import { describe, expect, it } from 'vitest';
import { coverFit, focusOf, rng } from './geometry.js';

const box = { x: 10, y: 20, width: 200, height: 100 };
const content = { width: 100, height: 100 };

describe('geometry', () => {
	it('defaults focus to the centre and clamps it to 0-100', () => {
		expect(focusOf({})).toEqual([50, 50]);
		expect(focusOf({ focus: [20, 80] })).toEqual([20, 80]);
		expect(focusOf({ focus: [-30, 140] })).toEqual([0, 100]);
		expect(focusOf({ focus: [101, -0.5] })).toEqual([100, 0]);
	});

	it('cover-fits content around the focus point', () => {
		expect(coverFit(box, content, [50, 50])).toEqual({ scale: 2, x: 10, y: -30 });
		expect(coverFit(box, content, [0, 0])).toEqual({ scale: 2, x: 10, y: 20 });
		expect(coverFit(box, content, [100, 100])).toEqual({ scale: 2, x: 10, y: -80 });
		expect(coverFit(box, { width: 200, height: 100 }, [50, 50])).toEqual({ scale: 1, x: 10, y: 20 });
	});

	it('still covers the box with an out-of-range focus', () => {
		for (const focus of [[-50, 250], [999, -999]] as [number, number][]) {
			const { scale, x, y } = coverFit(box, content, focusOf({ focus }));
			expect(x <= box.x + 1e-9 && x + content.width * scale >= box.x + box.width - 1e-9).toBe(true);
			expect(y <= box.y + 1e-9 && y + content.height * scale >= box.y + box.height - 1e-9).toBe(true);
		}
	});

	it('repeats a seeded sequence', () => {
		const a = rng(7);
		const b = rng(7);
		for (let k = 0; k < 5; k++) expect(a()).toBe(b());
	});
});

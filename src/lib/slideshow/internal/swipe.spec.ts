import { describe, expect, it } from 'vitest';
import { swipeStep, type Drag } from './swipe.js';

const fling: Drag = { axis: 'x', moveX: -60, pathX: 60, pathY: 4, lastDx: -12, lastDt: 16, elapsed: 120 };
const slowDrag: Drag = { ...fling, moveX: -100, pathX: 100, lastDx: -1, lastDt: 16, elapsed: 900 };

describe('swipeStep', () => {
	it('steps on a fast horizontal fling', () => {
		expect(swipeStep(fling)).toBe(1);
		expect(swipeStep({ ...fling, moveX: 60, lastDx: 12 })).toBe(-1);
	});

	it('ignores short, late, slow, vertical, stalled and tap gestures', () => {
		expect(swipeStep({ ...fling, moveX: -30 })).toBe(0);
		expect(swipeStep({ ...fling, elapsed: 250 })).toBe(0);
		expect(swipeStep({ ...fling, lastDx: -3 })).toBe(0);
		expect(swipeStep({ ...fling, axis: 'y' })).toBe(0);
		expect(swipeStep({ ...fling, lastDt: 0 })).toBe(0);
		expect(swipeStep({ ...fling, pathX: 3, pathY: 3 })).toBe(0);
	});

	it('honours a custom distance', () => {
		expect(swipeStep({ ...fling, moveX: -40 }, 48)).toBe(0);
		expect(swipeStep({ ...fling, moveX: -49 }, 48)).toBe(1);
	});

	it('steps on distance alone in slow mode', () => {
		expect(swipeStep(slowDrag, 48)).toBe(0);
		expect(swipeStep(slowDrag, 48, true)).toBe(1);
		expect(swipeStep({ ...slowDrag, moveX: 100, lastDx: 1 }, 48, true)).toBe(-1);
		expect(swipeStep({ ...slowDrag, moveX: -40 }, 48, true)).toBe(0);
		expect(swipeStep({ ...slowDrag, axis: 'y' }, 48, true)).toBe(0);
		expect(swipeStep({ ...slowDrag, lastDt: 0 }, 48, true)).toBe(1);
	});
});

import { describe, expect, it } from 'vitest';
import { around, clampIndex, shortest, wrap } from './ring.js';

describe('ring', () => {
	it('wraps indices into range', () => {
		expect(wrap(-1, 5)).toBe(4);
		expect(wrap(5, 5)).toBe(0);
		expect(wrap(12, 5)).toBe(2);
	});

	it('takes the shortest signed step around the ring', () => {
		expect(shortest(0, 4, 5)).toBe(-1);
		expect(shortest(4, 0, 5)).toBe(1);
		expect(shortest(0, 2, 5)).toBe(2);
		expect(shortest(0, 3, 5)).toBe(-2);
	});

	it('lists neighbours around an index, excluding it', () => {
		expect(around(0, 10, 4)).toEqual([8, 9, 1, 2]);
		expect(around(5, 6, 5)).toEqual([3, 4, 0, 1, 2]);
		expect(around(0, 3, 0)).toEqual([]);
	});

	it('clamps an index for rendering', () => {
		expect(clampIndex(0, 0)).toBe(0);
		expect(clampIndex(5, 1)).toBe(0);
		expect(clampIndex(7, 3)).toBe(2);
		expect(clampIndex(-1, 3)).toBe(0);
		expect(clampIndex(1, 3)).toBe(1);
	});
});

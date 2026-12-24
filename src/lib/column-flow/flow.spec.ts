import { describe, expect, it } from 'vitest';
import {
	COLUMN_FLOW_MOTIONS,
	clampStart,
	crossings,
	gridSpot,
	poses,
	spring,
	wheelItems,
	windowRange,
	wrapPoint,
} from './flow.js';

const grid = { rows: 3, cols: 2, cellW: 200, cellH: 50, gutter: 24 };

describe('gridSpot', () => {
	it('fills columns in turn and overflows above and below', () => {
		expect(gridSpot(3, grid)).toEqual({ col: 1, row: 0 });
		expect(gridSpot(2, grid)).toEqual({ col: 0, row: 2 });
		expect(gridSpot(-1, grid)).toEqual({ col: 0, row: -1 });
		expect(gridSpot(6, grid)).toEqual({ col: 1, row: 3 });
	});
});

describe('poses', () => {
	it('puts a whole slot on its cell in every motion', () => {
		for (const motion of COLUMN_FLOW_MOTIONS) {
			const shown = poses(motion, 3, grid, false, 1);
			expect(shown, motion).toHaveLength(1);
			expect(shown[0], motion).toMatchObject({ x: 248, y: 24, opacity: 1 });
		}
	});

	it('keeps a wrapping row opaque and unclipped', () => {
		for (const slot of [2.25, 2.5, 2.75]) {
			expect(poses('wrap', slot, grid, true, 1)).toEqual([expect.objectContaining({ opacity: 1, clip: 'none', paper: true })]);
		}
	});

	it('curves from the top of one column to the bottom of the previous one', () => {
		expect(wrapPoint(0, grid)).toEqual({ x: 0, y: 0 });
		expect(wrapPoint(1, grid).x).toBeCloseTo(-224);
		expect(wrapPoint(1, grid).y).toBeCloseTo(100);
		expect(wrapPoint(0.1, grid).y).toBeLessThan(0);
	});

	it('shows a crossing row twice only when far from the target', () => {
		expect(poses('shrink', 2.5, grid, false, 1)).toHaveLength(2);
		expect(poses('shrink', 2.5, grid, true, 1)).toHaveLength(1);
	});
});

describe('windowRange', () => {
	it('covers the screen plus one row on each side, within the list', () => {
		expect(windowRange(0, grid, 100)).toEqual({ first: 0, end: 7 });
		expect(windowRange(4.5, grid, 100)).toEqual({ first: 3, end: 12 });
		expect(windowRange(0, grid, 0)).toEqual({ first: 0, end: 0 });
	});
});

describe('crossings', () => {
	it('reports each crossed step once in both directions', () => {
		expect(crossings(0, 0.4, 1)).toEqual([{ from: 0, direction: 1 }]);
		expect(crossings(0.4, 0.9, 1)).toEqual([]);
		expect(crossings(1, 0.6, 0)).toEqual([{ from: 1, direction: -1 }]);
		expect(crossings(0.6, 0.1, 0)).toEqual([]);
	});

	it('ignores steps far from the target', () => {
		expect(crossings(0, 3, 20)).toEqual([]);
		expect(crossings(20, 17, 0)).toEqual([]);
	});
});

describe('spring', () => {
	it('settles on the target without passing it from rest', () => {
		let state = { pos: 0, velocity: 0, settled: false };
		for (let frame = 0; frame < 120 && !state.settled; frame++) {
			state = spring(state.pos, state.velocity, 3, 1 / 60);
			expect(state.pos).toBeLessThanOrEqual(3);
		}
		expect(state).toEqual({ pos: 3, velocity: 0, settled: true });
	});
});

describe('clampStart', () => {
	it('stays inside the list, including an empty one', () => {
		expect(clampStart(-1, 5)).toBe(0);
		expect(clampStart(9, 5)).toBe(4);
		expect(clampStart(3, 0)).toBe(0);
	});
});

describe('wheelItems', () => {
	it('converts pixels, lines and pages, and caps one event', () => {
		expect(wheelItems(60, 0, 600)).toBe(1);
		expect(wheelItems(3, 1, 600)).toBeCloseTo(0.8);
		expect(wheelItems(0.1, 2, 600)).toBe(1);
		expect(wheelItems(1000, 0, 600)).toBe(3);
		expect(wheelItems(-1000, 0, 600)).toBe(-3);
	});
});

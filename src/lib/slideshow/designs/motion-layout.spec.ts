import { describe, expect, it } from 'vitest';
import type { NamedShape } from '../internal/geometry.js';
import {
	cycleLength,
	GROW_MAX,
	laneStep,
	lengthOf,
	motionLayout,
	naturalLength,
	windowAround,
	type Strip,
} from './motion-layout.js';

const SHAPES = [
	{ w: 3, h: 2 },
	{ w: 2, h: 3 },
	{ w: 4, h: 3 },
	{ w: 1, h: 1 },
	{ w: 16, h: 9 },
	{ w: 3, h: 4 },
];
const STAGES = [
	{ width: 1910, height: 893 },
	{ width: 1440, height: 900 },
	{ width: 390, height: 844 },
	{ width: 844, height: 390 },
];

function photosFor(count: number, main: { w: number; h: number }): NamedShape[] {
	return Array.from({ length: count }, (_, k) => ({ name: `p${k}`, ...(k === 0 ? main : SHAPES[k % SHAPES.length]) }));
}

function circular(a: number, b: number, n: number): number {
	const d = Math.abs(a - b) % n;
	return Math.min(d, n - d);
}

function checkStrip(strip: Strip, others: number[], photos: readonly NamedShape[], label: string) {
	const along = strip.axis === 'x' ? strip.rect.width : strip.rect.height;
	const n = others.length;
	const wanted = Math.min(Math.floor(n / 2), 3);
	strip.lanes.forEach((lane, k) => {
		const ids = lane.tiles.map((tile) => tile.i);
		expect([...ids].sort((a, b) => a - b), `${label} lane ${k} holds every other photo once`).toEqual(others);
		const length = cycleLength(lane.tiles, strip.axis);
		const longest = Math.max(...lane.tiles.map((tile) => lengthOf(tile, strip.axis)));
		const fullyGrown = lane.tiles.every((tile) => {
			const natural = naturalLength(photos[tile.i], strip.thick, strip.axis);
			return lengthOf(tile, strip.axis) >= Math.max(natural, strip.thick * GROW_MAX) - 0.01;
		});
		expect(length >= along + longest - 0.5 || fullyGrown, `${label} lane ${k} repeats within view`).toBe(true);
		expect(lane.copies * length, `${label} lane ${k} loop leaves a gap`).toBeGreaterThanOrEqual(along + length - 0.5);
		for (const tile of lane.tiles) {
			const natural = naturalLength(photos[tile.i], strip.thick, strip.axis);
			const grown = lengthOf(tile, strip.axis);
			expect(grown, `${label} tile shrank`).toBeGreaterThanOrEqual(natural - 0.01);
			expect(grown, `${label} tile overgrown`).toBeLessThanOrEqual(Math.max(natural, strip.thick * GROW_MAX) + 0.01);
			const cross = strip.axis === 'x' ? tile.height : tile.width;
			expect(Math.abs(cross - strip.thick), `${label} tile off the lane`).toBeLessThan(0.01);
		}
		if (k === 0) return;
		const before = strip.lanes[k - 1].tiles[0].i;
		const shift = circular(others.indexOf(ids[0]), others.indexOf(before), n);
		expect(shift, `${label} lanes ${k - 1},${k} start ${shift} apart`).toBeGreaterThanOrEqual(wanted);
	});
}

describe('motionLayout', () => {
	const cases = [2, 3, 5, 8, 16, 24, 100].flatMap((count) =>
		STAGES.flatMap((stage) =>
			[{ w: 2, h: 3 }, { w: 3, h: 2 }].map((main) => ({
				count,
				stage,
				main,
				label: `${count} photos ${stage.width}x${stage.height} main ${main.w}:${main.h}`,
			})),
		),
	);

	it.each(cases)('$label: lanes cover the strip and every other photo appears once', ({ count, stage, main, label }) => {
		const photos = photosFor(count, main);
		const layout = motionLayout(stage, photos, 0);
		const others = windowAround(count, 0);
		expect(others.length).toBeLessThanOrEqual(24);
		for (const strip of layout.strips) checkStrip(strip, others, photos, label);
		const tiles = layout.strips.flatMap((strip) => strip.lanes.flatMap((lane) => lane.tiles));
		const primaries = tiles.filter((tile) => tile.primary).map((tile) => tile.i);
		if (tiles.length > 0) expect([...primaries].sort((a, b) => a - b), `${label} primaries`).toEqual(others);
	});

	it('steps lanes apart by a share of the other photos', () => {
		expect(laneStep(15, 5)).toBe(3);
		expect(laneStep(23, 2)).toBe(11);
		expect(laneStep(4, 3)).toBe(2);
		expect(laneStep(1, 1)).toBe(1);
	});
});

import { describe, expect, it } from 'vitest';
import { GAP, justifiedRows, targetHeight } from './gallery-layout.js';

const EPSILON = 0.01;

type Row = ReturnType<typeof justifiedRows>[number];

function rowWidth(row: Row): number {
	return row.tiles.reduce((sum, tile) => sum + tile.width, 0) + GAP * (row.tiles.length - 1);
}

function check(width: number, photos: { w: number; h: number }[]) {
	const rows = justifiedRows(width, photos);
	const ids = rows.flatMap((row) => row.tiles.map((tile) => tile.i));
	expect(ids).toEqual(photos.map((_, i) => i));
	let y = 0;
	for (const [k, row] of rows.entries()) {
		expect(Math.abs(row.y - y), `row ${k} y`).toBeLessThan(EPSILON);
		expect(Number.isFinite(row.height) && row.height > 0, `row ${k} height ${row.height}`).toBe(true);
		for (const tile of row.tiles) expect(Number.isFinite(tile.width) && tile.width > 0).toBe(true);
		const used = rowWidth(row);
		if (k < rows.length - 1) expect(Math.abs(used - width), `row ${k} fills ${used} of ${width}`).toBeLessThan(EPSILON);
		else expect(used, `last row ${used} of ${width}`).toBeLessThanOrEqual(width + EPSILON);
		expect(row.height, `row ${k} height ${row.height}`).toBeLessThanOrEqual(targetHeight(width) + EPSILON);
		y += row.height + GAP;
	}
	return rows;
}

const mixed = Array.from({ length: 500 }, (_, k) => (k % 3 === 0 ? { w: 2, h: 3 } : { w: 3, h: 2 }));

describe('justifiedRows', () => {
	it.each([320, 390, 768, 1440, 2560])('justifies mixed shapes at width %i', (width) => {
		check(width, mixed);
	});

	it('returns no rows for no photos or no width', () => {
		expect(justifiedRows(1440, [])).toEqual([]);
		expect(justifiedRows(0, mixed)).toEqual([]);
	});

	it('lays a single photo at the target height', () => {
		const one = check(1440, [{ w: 3, h: 2 }]);
		expect(one).toHaveLength(1);
		expect(one[0].height).toBe(targetHeight(1440));
	});

	it('survives extreme and degenerate shapes', () => {
		check(1440, [{ w: 20, h: 1 }, { w: 1, h: 20 }, { w: 3, h: 2 }, { w: 40, h: 1 }, { w: 1, h: 1 }, { w: 0, h: 0 }]);
		check(390, Array.from({ length: 50 }, () => ({ w: 1, h: 30 })));
	});

	it('uses a taller target and more tiles per row on wider stages', () => {
		expect(targetHeight(1440)).toBeGreaterThan(targetHeight(390));
		expect(justifiedRows(1440, mixed)[0].tiles.length).toBeGreaterThan(justifiedRows(390, mixed)[0].tiles.length);
	});
});

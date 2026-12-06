import { describe, expect, it } from 'vitest';
import type { Rect } from './geometry.js';
import { fitMain, tileRect } from './layout.js';

const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const area = (r: Rect) => r.width * r.height;

function overlaps(a: Rect, b: Rect) {
	const eps = 1e-6;
	return a.x + eps < b.x + b.width && b.x + eps < a.x + a.width && a.y + eps < b.y + b.height && b.y + eps < a.y + a.height;
}

const shapes = [
	{ w: 3, h: 2 },
	{ w: 2, h: 3 },
	{ w: 1, h: 1 },
	{ w: 16, h: 9 },
	{ w: 9, h: 16 },
	{ w: 4, h: 3 },
	{ w: 3, h: 4 },
];

describe('fitMain', () => {
	it('fits a landscape photo and leaves the strip below', () => {
		const landscape = fitMain({ width: 1000, height: 800 }, 1500, 1000);
		expect(close(landscape.width, 1000) && close(landscape.height, 1000 * (1000 / 1500))).toBe(true);
		expect(landscape.leftover).toEqual({ x: 0, y: landscape.height, width: 1000, height: 800 - landscape.height });
		expect(landscape.thin).toBe(false);
	});

	it('fits a portrait photo and leaves the strip beside', () => {
		const portrait = fitMain({ width: 1600, height: 900 }, 1000, 1500);
		expect(close(portrait.height, 900) && close(portrait.width, 600)).toBe(true);
		expect(portrait.leftover).toEqual({ x: 600, y: 0, width: 1000, height: 900 });
	});

	it('flags a thin leftover and none for an exact fit', () => {
		expect(fitMain({ width: 1000, height: 690 }, 3, 2).thin).toBe(true);
		expect(fitMain({ width: 1500, height: 1000 }, 3, 2).leftover).toBeNull();
		expect(fitMain({ width: 1500, height: 1000 }, 3, 2).thin).toBe(false);
	});
});

describe('tileRect', () => {
	it('fills a strip without overlap for 0 to 7 photos', () => {
		const strip: Rect = { x: 600, y: 0, width: 1000, height: 900 };
		for (let n = 0; n <= shapes.length; n++) {
			const cells = tileRect(strip, shapes.slice(0, n));
			expect(cells.length).toBe(n);
			if (n === 0) continue;
			expect(close(cells.reduce((sum, c) => sum + area(c), 0), area(strip)), `cells fill the strip for ${n}`).toBe(true);
			for (const c of cells) {
				expect(c.x >= strip.x - 1e-6 && c.y >= strip.y - 1e-6).toBe(true);
				expect(c.x + c.width <= strip.x + strip.width + 1e-6 && c.y + c.height <= strip.y + strip.height + 1e-6).toBe(true);
			}
			for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) expect(overlaps(cells[i], cells[j])).toBe(false);
		}
	});

	it('splits a row of exact aspects exactly', () => {
		const pair = tileRect({ x: 0, y: 0, width: 5, height: 2 }, [
			{ w: 3, h: 2 },
			{ w: 1, h: 1 },
		]);
		expect(close(pair[0].width, 3) && close(pair[1].width, 2)).toBe(true);
	});

	it('leaves gaps between cells', () => {
		const gapped = tileRect({ x: 0, y: 0, width: 1000, height: 300 }, shapes, { gap: 4 });
		const usedArea = gapped.reduce((sum, c) => sum + area(c), 0);
		expect(usedArea < 300000 && usedArea > 300000 * 0.9).toBe(true);
		for (const c of gapped) expect(c.width > 0 && c.height > 0).toBe(true);
	});

	it('keeps each cover crop under 2x', () => {
		const tiles = tileRect({ x: 0, y: 0, width: 1200, height: 400 }, shapes);
		const worst = Math.max(...tiles.map((c, i) => Math.abs(Math.log(c.width / c.height / (shapes[i].w / shapes[i].h)))));
		expect(worst).toBeLessThan(Math.log(2));
	});
});

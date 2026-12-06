import { describe, expect, it } from 'vitest';
import type { Point, Shape, Size } from '../internal/geometry.js';
import { fitMain } from '../internal/layout.js';
import { GAP, POINTS, voronoiLayout, type Polygon } from './voronoi-layout.js';

function inside(poly: Polygon, [x, y]: Point): boolean {
	let hit = false;
	for (let k = 0, j = poly.length - 1; k < poly.length; j = k++) {
		const [xi, yi] = poly[k];
		const [xj, yj] = poly[j];
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
	}
	return hit;
}

function distance(poly: Polygon, point: Point): number {
	if (inside(poly, point)) return 0;
	let best = Infinity;
	for (let k = 0; k < poly.length; k++) {
		const [ax, ay] = poly[k];
		const [bx, by] = poly[(k + 1) % poly.length];
		const dx = bx - ax;
		const dy = by - ay;
		const t = Math.max(0, Math.min(1, ((point[0] - ax) * dx + (point[1] - ay) * dy) / (dx * dx + dy * dy || 1)));
		best = Math.min(best, Math.hypot(point[0] - ax - t * dx, point[1] - ay - t * dy));
	}
	return best;
}

function convex(poly: Polygon): boolean {
	let sign = 0;
	for (let k = 0; k < poly.length; k++) {
		const [ax, ay] = poly[k];
		const [bx, by] = poly[(k + 1) % poly.length];
		const [cx, cy] = poly[(k + 2) % poly.length];
		const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
		if (Math.abs(cross) < 1e-6) continue;
		if (sign === 0) sign = Math.sign(cross);
		else if (Math.sign(cross) !== sign) return false;
	}
	return true;
}

const shapes: Shape[] = [
	{ w: 3, h: 2 },
	{ w: 2, h: 3 },
	{ w: 1, h: 1 },
	{ w: 16, h: 9 },
	{ w: 9, h: 16 },
	{ w: 4, h: 3 },
	{ w: 3, h: 4 },
];
const others = Array.from({ length: 19 }, (_, i) => shapes[i % shapes.length]);
const stages: Size[] = [
	{ width: 1440, height: 900 },
	{ width: 390, height: 844 },
	{ width: 1280, height: 720 },
];
const mains: Shape[] = [
	{ w: 3, h: 2 },
	{ w: 2, h: 3 },
];
const cases = stages.flatMap((stage) => mains.map((main) => ({ stage, main, label: `${stage.width}x${stage.height} main ${main.w}:${main.h}` })));

describe('voronoiLayout', () => {
	it.each(cases)('$label: main fits, cells are convex with hit areas', ({ stage, main }) => {
		const layout = voronoiLayout(stage, main, others, 13);
		const fit = fitMain(stage, main.w, main.h);
		expect(layout.main.points).toHaveLength(POINTS);
		expect(layout.main.box).toEqual({ x: 0, y: 0, width: fit.width, height: fit.height });
		expect(fit.leftover).toBeTruthy();
		expect(layout.cells).toHaveLength(others.length);
		for (const cell of layout.cells) {
			expect(cell.points).toHaveLength(POINTS);
			expect(cell.ring).toHaveLength(POINTS);
			expect(convex(cell.points)).toBe(true);
			expect(cell.hit.width).toBeGreaterThanOrEqual(1);
			expect(cell.hit.height).toBeGreaterThanOrEqual(1);
			expect(inside(cell.points, [cell.hit.x + cell.hit.width / 2, cell.hit.y + cell.hit.height / 2])).toBe(true);
		}
	});

	it.each(cases)('$label: cells cover the leftover without overlap', ({ stage, main }) => {
		const layout = voronoiLayout(stage, main, others, 13);
		const r = fitMain(stage, main.w, main.h).leftover!;
		for (let x = r.x + 0.5; x < r.x + r.width; x += 7) {
			for (let y = r.y + 0.5; y < r.y + r.height; y += 7) {
				const near = Math.min(...layout.cells.map((c) => distance(c.points, [x, y])));
				expect(near, `(${x}, ${y}) is ${near.toFixed(1)} px from any cell`).toBeLessThanOrEqual(GAP + 0.5);
				expect(layout.cells.filter((c) => inside(c.points, [x, y])).length, `cells overlap at (${x}, ${y})`).toBeLessThanOrEqual(1);
			}
		}
	});

	it.each(cases)('$label: deterministic, and wide photos get wider cells', ({ stage, main }) => {
		const layout = voronoiLayout(stage, main, others, 13);
		expect(voronoiLayout(stage, main, others, 13)).toEqual(layout);
		if (fitMain(stage, main.w, main.h).thin) return;
		const wide = layout.cells.filter((_, i) => others[i].w / others[i].h > 1.5).map((c) => c.box.width / c.box.height);
		const tall = layout.cells.filter((_, i) => others[i].w / others[i].h < 0.7).map((c) => c.box.width / c.box.height);
		const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
		expect(mean(wide)).toBeGreaterThan(mean(tall));
	});

	it('lays a thin leftover strip below the main photo', () => {
		const thin = voronoiLayout({ width: 1000, height: 700 }, { w: 3, h: 2 }, others.slice(0, 5), 1);
		expect(thin.cells).toHaveLength(5);
		expect(thin.cells.every((c) => c.box.y >= 666 && c.box.height > 20)).toBe(true);
	});

	it('places no cells when the main photo fills the stage, and one for a single other photo', () => {
		expect(voronoiLayout({ width: 1500, height: 1000 }, { w: 3, h: 2 }, others, 1).cells).toHaveLength(0);
		expect(voronoiLayout({ width: 1000, height: 900 }, { w: 3, h: 2 }, others.slice(0, 1), 1).cells).toHaveLength(1);
	});
});

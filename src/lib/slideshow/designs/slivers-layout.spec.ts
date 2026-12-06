import { describe, expect, it } from 'vitest';
import {
	CAP_MULTI,
	CAP_SINGLE,
	GAP,
	MIN_CELL,
	MIN_LANE,
	RATIO_MAX,
	sliverGrid,
	sliversLayout,
	sliverWindow,
} from './slivers-layout.js';

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

const portrait = { w: 2, h: 3 };
const landscape = { w: 3, h: 2 };
const mixed = (count: number) =>
	Array.from({ length: count }, (_, k) => ({
		...(k % 3 === 0 ? portrait : landscape),
		focus: k % 5 === 0 ? ([0, 100] as [number, number]) : undefined,
	}));

function checkLayout(stage: { width: number; height: number }, photos: { w: number; h: number; focus?: [number, number] }[], index: number) {
	const layout = sliversLayout(stage, photos, index);
	const { placed, slivers, stacked } = layout;
	expect(placed.filter((p) => p.main)).toHaveLength(1);
	expect(layout.main.i).toBe(index);
	expect(new Set(placed.map((p) => p.i)).size, 'each photo at most once').toBe(placed.length);
	expect(slivers.length).toBeLessThanOrEqual(Math.min(photos.length - 1, layout.lanes > 1 ? CAP_MULTI : CAP_SINGLE));
	if (slivers.length === 0) return layout;
	expect(slivers[0].i, 'first cell is the next photo').toBe((index + 1) % photos.length);
	const reading = [...slivers].sort((a, b) => a.frame.y - b.frame.y || a.frame.x - b.frame.x);
	expect(reading.map((s) => s.slot), 'slots follow row-major reading order').toEqual(slivers.map((s) => s.slot));
	if (!layout.edge && slivers.length > 1) {
		const across = stacked ? layout.cell.width : layout.cell.height;
		const along = stacked ? layout.cell.height : layout.cell.width;
		expect(across, `lane ${across}`).toBeGreaterThanOrEqual(MIN_LANE - 1e-6);
		expect(along >= MIN_CELL - 1e-6 || slivers.length === photos.length - 1, `cell ${along}`).toBe(true);
		expect(across / along, `aspect ${across / along}`).toBeLessThanOrEqual(RATIO_MAX + 1e-6);
	}
	const frames = slivers.map((s) => s.frame);
	const box = {
		x: Math.min(...frames.map((f) => f.x)),
		y: Math.min(...frames.map((f) => f.y)),
		right: Math.max(...frames.map((f) => f.x + f.width)),
		bottom: Math.max(...frames.map((f) => f.y + f.height)),
	};
	expect(near(box.right, stage.width) && near(box.bottom, stage.height), 'strip reaches the stage edges').toBe(true);
	const beside = layout.main.box.width < stage.width - 0.5;
	const start = beside ? box.x - layout.main.box.width : box.y - layout.main.box.height;
	expect(start >= -1e-6 && start <= GAP + 1e-6, `strip starts past the main: ${start}`).toBe(true);
	if (beside) expect(near(box.y, 0)).toBe(true);
	else expect(near(box.x, 0)).toBe(true);
	const cells = frames.reduce((sum, f) => sum + f.width * f.height, 0);
	const across = stacked ? box.right - box.x : box.bottom - box.y;
	const length = stacked ? box.bottom - box.y : box.right - box.x;
	const gaps = GAP * ((layout.lanes - 1) * length + layout.lanes * (layout.perLane - 1) * (layout.edge ? 0 : (across - GAP * (layout.lanes - 1)) / layout.lanes));
	expect(Math.abs(across * length - cells - gaps), 'cells and gaps tile the strip').toBeLessThan(1e-3);
	return layout;
}

const STAGES = [
	[1910, 893],
	[1440, 900],
	[1024, 768],
	[844, 390],
	[390, 844],
	[360, 640],
	[1440, 870],
	[1920, 1200],
];

describe('sliverWindow', () => {
	it('picks the next photos around the main one', () => {
		expect(sliverWindow(16, 0, 15)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
		expect(sliverWindow(16, 15, 15)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
		expect(sliverWindow(40, 0, 4)).toEqual([1, 2, 3, 39]);
		expect(sliverWindow(3, 1, 2)).toEqual([2, 0]);
		expect(sliverWindow(9, 4, 1)).toEqual([5]);
	});
});

describe('sliversLayout', () => {
	it.each(
		STAGES.flatMap(([width, height]) => [
			{ width, height, name: 'portrait', shape: portrait },
			{ width, height, name: 'landscape', shape: landscape },
		]),
	)('lays out a $width x $height stage with a $name main', ({ width, height, shape }) => {
		const photos = [shape, ...mixed(39)];
		checkLayout({ width, height }, photos, 0);
		for (const index of [1, 20, 39]) checkLayout({ width, height }, photos, index);
	});

	it.each([2, 3, 4, 5, 7, 10, 16])('lays out %i photos on every stage and index', (count) => {
		for (const [width, height] of STAGES) {
			const photos = mixed(count);
			for (let index = 0; index < count; index++) checkLayout({ width, height }, photos, index);
		}
	});

	it('plans the sliver grid by stage size and count', () => {
		expect(sliverGrid(40, 900, 30)).toEqual({ edge: true, lanes: 1, perLane: 1, thickness: 40, length: 900 });
		expect(sliverGrid(568, 893, 3).lanes).toBe(1);
		expect(sliverGrid(893, 1315, 39).lanes).toBe(3);
		expect(sliverGrid(893, 1315, 39).lanes * sliverGrid(893, 1315, 39).perLane).toBeLessThanOrEqual(CAP_MULTI);
	});

	it('places only the main photo for one photo or identical ones', () => {
		expect(sliversLayout({ width: 300, height: 200 }, [landscape], 0).placed).toHaveLength(1);
		expect(sliversLayout({ width: 300, height: 200 }, mixed(4).map(() => landscape), 1).placed).toHaveLength(1);
	});
});

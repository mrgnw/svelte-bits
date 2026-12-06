import { describe, expect, it } from 'vitest';
import { area, convex, inside, shardsOf } from './shards-geometry.js';
import { rng } from '../internal/geometry.js';
import { createRotation, step, syncAngle } from './slivers-drift.js';
import { crossed, lanesOf, limitsOf, lineCount, peekOf, uncovered, windowOf } from './slivers-geometry.js';
import { sliversLayout, type SliversLayout } from './slivers-layout.js';

const portrait = { w: 2, h: 3 };
const landscape = { w: 3, h: 2 };
const mixed = (count: number) => Array.from({ length: count }, (_, k) => (k % 3 === 0 ? portrait : landscape));

function configs(layout: SliversLayout): number[][] {
	const limits = limitsOf(lanesOf(layout));
	const rand = rng(limits.length * 31 + 7);
	const sync = syncAngle(createRotation(limits, layout.perLane - 1, 1));
	const fixed = [
		limits.map((l) => l),
		limits.map((l) => -l),
		limits.map((l, k) => (k % 2 ? l : -l)),
		limits.map(() => sync),
		limits.map(() => -sync),
		limits.map(() => 0),
	];
	const random = Array.from({ length: 54 }, () => limits.map((l) => (rand() * 2 - 1) * l));
	return [...fixed, ...random];
}

function checkPhoto(layout: SliversLayout, angles: number[]) {
	const lanes = lanesOf(layout);
	for (const s of layout.slivers) {
		for (const [x, y] of peekOf(lanes, s, layout.stacked, angles)) {
			const lx = (x - s.origin.x) / s.scale;
			const ly = (y - s.origin.y) / s.scale;
			expect(lx >= -1e-6 && lx <= s.box.width + 1e-6 && ly >= -1e-6 && ly <= s.box.height + 1e-6, 'photo covers the window').toBe(true);
		}
	}
}

function checkRest(layout: SliversLayout) {
	const lanes = lanesOf(layout);
	const rest = Array(lineCount(layout)).fill(0);
	for (const s of layout.slivers) {
		const [tl, , br] = windowOf(lanes, s, layout.stacked, rest);
		expect(Math.abs(tl[0] - s.frame.x) < 1e-6 && Math.abs(tl[1] - s.frame.y) < 1e-6, 'rest window is the cell').toBe(true);
		expect(Math.abs(br[0] - s.frame.x - s.frame.width) < 1e-6 && Math.abs(br[1] - s.frame.y - s.frame.height) < 1e-6).toBe(true);
		expect(crossed(lanes, s, rest)).toBe(false);
	}
}

const STAGES = [
	[1910, 893],
	[1440, 900],
	[390, 844],
];

describe('sliver geometry', () => {
	it.each(
		STAGES.flatMap(([width, height]) => [
			{ width, height, name: 'portrait', shape: portrait },
			{ width, height, name: 'landscape', shape: landscape },
		]),
	)('keeps the strip covered at every line angle on $width x $height with a $name main', ({ width, height, shape }) => {
		const layout = sliversLayout({ width, height }, [shape, ...mixed(39)], 0);
		checkRest(layout);
		let worst = 0;
		for (const angles of configs(layout)) {
			worst = Math.max(worst, uncovered(layout, angles));
			checkPhoto(layout, angles);
		}
		expect(worst, `uncovered strip at ${width}x${height}`).toBe(0);
	});

	it.each(['random', 'sync'] as const)('drifts %s for 60 s within limits, at a bounded rate and covered', (mode) => {
		const layout = sliversLayout({ width: 1440, height: 900 }, [landscape, ...mixed(39)], 0);
		const limits = limitsOf(lanesOf(layout));
		const rot = createRotation(limits, layout.perLane - 1, 5);
		let prev = [...rot.angles];
		let most = 0;
		let fastest = 0;
		for (let now = 0; now < 60_000; now += 1000 / 60) {
			step(rot, mode, now);
			most = Math.max(most, rot.moves.filter(Boolean).length);
			fastest = Math.max(fastest, ...rot.angles.map((a, k) => Math.abs(a - prev[k])));
			expect(uncovered(layout, rot.angles, 16)).toBe(0);
			rot.angles.forEach((a, k) => expect(Math.abs(a), 'angle within limit').toBeLessThanOrEqual(limits[k] + 1e-6));
			if (mode === 'sync') expect(rot.angles.every((a) => Math.abs(a - rot.angles[0]) < 1e-9), 'sync lines stay parallel').toBe(true);
			prev = [...rot.angles];
		}
		if (mode === 'random') expect(most, `moving ${most}`).toBeLessThanOrEqual(3);
		expect(fastest, `step ${fastest}`).toBeLessThanOrEqual(6);
	});

	it.each(['random', 'sync'] as const)('starts %s deterministically per seed and covered on the first frame', (start) => {
		const layout = sliversLayout({ width: 1440, height: 900 }, [landscape, ...mixed(39)], 0);
		const limits = limitsOf(lanesOf(layout));
		const firsts = new Set<string>();
		for (let seed = 0; seed < 200; seed++) {
			const rot = createRotation(limits, layout.perLane - 1, seed, start);
			expect(createRotation(limits, layout.perLane - 1, seed, start).start, 'same seed, same first frame').toEqual(rot.start);
			expect(rot.angles).not.toBe(rot.start);
			rot.start.forEach((a, k) => expect(Math.abs(a), 'start within limit').toBeLessThanOrEqual(limits[k] + 1e-6));
			expect(uncovered(layout, rot.start), 'covered on the first frame').toBe(0);
			if (start === 'sync') expect(rot.start.every((a) => a === rot.start[0] && a !== 0), 'sync starts parallel and tilted').toBe(true);
			firsts.add(rot.start.join(','));
			for (let now = 0; now < 10_000; now += 1000 / 30) {
				step(rot, start, now);
				expect(uncovered(layout, rot.angles, 8)).toBe(0);
			}
		}
		expect(firsts.size, `${start} starts differ: ${firsts.size}`).toBeGreaterThan(start === 'sync' ? 1 : 150);
	});
});

describe('shardsOf', () => {
	it.each([
		[1440, 900],
		[600, 900],
		[390, 520],
		[1, 1],
	])('splits a %i x %i rect into convex shards that tile it exactly', (width, height) => {
		let worstGap = 0;
		for (let seed = 0; seed < 300; seed++) {
			const rand = rng(seed);
			const shards = shardsOf({ width, height }, rand);
			expect(shards.length, `shard count ${shards.length}`).toBeGreaterThanOrEqual(6);
			expect(shards.length).toBeLessThanOrEqual(10);
			let sum = 0;
			for (const shard of shards) {
				expect(convex(shard.points), 'shard is convex').toBe(true);
				for (const [x, y] of shard.points) expect(x >= 0 && x <= width && y >= 0 && y <= height, 'shard inside the rect').toBe(true);
				sum += area(shard.points);
			}
			expect(Math.abs(sum - width * height), `shards tile the rect: ${sum}`).toBeLessThan(1e-6 * width * height);
			for (let k = 0; k < 40; k++) {
				const point: [number, number] = [(rand() * 0.98 + 0.01) * width, (rand() * 0.98 + 0.01) * height];
				const hits = shards.filter((shard) => inside(shard.points, point)).length;
				worstGap = Math.max(worstGap, Math.abs(hits - 1));
			}
		}
		expect(worstGap, 'every point lies in exactly one shard').toBe(0);
	});
});

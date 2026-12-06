import { describe, expect, it } from 'vitest';
import { centered, coverPose, FULL_POSE } from './gallery-motion.js';

function numbers(text: string): number[] {
	return [...text.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]));
}

type Box = { x: number; y: number; width: number; height: number };

function visible(tile: Box, frame: Box, focus?: [number, number]): Box {
	const pose = coverPose(tile, frame, focus);
	const [x, y, scale] = numbers(pose.transform);
	const [top, right, bottom, left] = numbers(pose.clipPath);
	return {
		x: frame.x + x + left * scale,
		y: frame.y + y + top * scale,
		width: (frame.width - left - right) * scale,
		height: (frame.height - top - bottom) * scale,
	};
}

function close(a: Box, b: Box) {
	for (const key of Object.keys(b) as (keyof Box)[]) expect(Math.abs(a[key] - b[key]), `${key}: ${a[key]} vs ${b[key]}`).toBeLessThan(0.001);
}

const frame = centered({ width: 1440, height: 900 }, { width: 600, height: 900 });
const tile = { x: 10, y: 20, width: 140, height: 200 };

describe('gallery motion', () => {
	it('centres the frame in the dialog', () => {
		expect(frame).toEqual({ x: 420, y: 0, width: 600, height: 900 });
	});

	it('poses the frame so its visible area is the tile', () => {
		close(visible(tile, frame), tile);
		close(visible(tile, frame, [0, 100]), tile);
		close(visible({ x: -30, y: 700, width: 300, height: 249 }, frame, [30, 70]), { x: -30, y: 700, width: 300, height: 249 });
	});

	it('is the identity when the tile is the frame', () => {
		const exact = coverPose({ x: 420, y: 0, width: 600, height: 900 }, frame);
		expect(numbers(exact.transform)).toEqual([0, 0, 1]);
		expect(numbers(exact.clipPath)).toEqual([0, 0, 0, 0]);
	});

	it('falls back to the full pose for an empty frame', () => {
		expect(coverPose(tile, { x: 0, y: 0, width: 0, height: 0 })).toEqual(FULL_POSE);
	});
});

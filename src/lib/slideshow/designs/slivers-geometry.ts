import type { Point, Rect } from '../internal/geometry.js'
import { GAP, MAX_ANGLE, PEEK, type Sliver, type SliversLayout } from './slivers-layout.js'

export interface Lane {
	a0: number
	a1: number
	b0: number
	b1: number
	pivots: number[]
	first: number
}

const RAD = Math.PI / 180

function span(r: Rect, vertical: boolean): [number, number] {
	return vertical ? [r.y, r.y + r.height] : [r.x, r.x + r.width]
}

export function lanesOf(layout: SliversLayout): Lane[] {
	return Array.from({ length: layout.lanes }, (_, lane) => {
		const cells = layout.slivers.filter((s) => s.lane === lane).sort((a, b) => a.pos - b.pos)
		const [a0] = span(cells[0].frame, layout.stacked)
		const [, a1] = span(cells[cells.length - 1].frame, layout.stacked)
		const [b0, b1] = span(cells[0].frame, !layout.stacked)
		const pivots = cells.slice(1).map((s) => span(s.frame, layout.stacked)[0] - GAP / 2)
		return { a0, a1, b0, b1, pivots, first: lane * (layout.perLane - 1) }
	})
}

export function lineCount(layout: SliversLayout): number {
	return layout.lanes * Math.max(0, layout.perLane - 1)
}

export function limitsOf(lanes: Lane[]): number[] {
	return lanes.flatMap((lane) => {
		const half = (lane.b1 - lane.b0) / 2
		return lane.pivots.map((p) => {
			const room = Math.min(p - lane.a0, lane.a1 - p) / half
			return Math.min(MAX_ANGLE, Math.atan(room) / RAD)
		})
	})
}

function edgesAt(lane: Lane, pos: number, angles: number[], b: number, grow: number): [number, number] {
	const centre = (lane.b0 + lane.b1) / 2
	const line = (j: number) => lane.pivots[j - 1] + (b - centre) * Math.tan(angles[lane.first + j - 1] * RAD)
	const left = pos === 0 ? lane.a0 : line(pos) + GAP / 2
	const right = pos === lane.pivots.length ? lane.a1 : line(pos + 1) - GAP / 2
	return [left - grow, right + grow]
}

export function windowOf(lanes: Lane[], s: Sliver, stacked: boolean, angles: number[], grow = 0): Point[] {
	const lane = lanes[s.lane]
	const [l0, r0] = edgesAt(lane, s.pos, angles, lane.b0, grow)
	const [l1, r1] = edgesAt(lane, s.pos, angles, lane.b1, grow)
	if (stacked) {
		return [
			[lane.b0, l0],
			[lane.b1, l1],
			[lane.b1, r1],
			[lane.b0, r0],
		]
	}
	return [
		[l0, lane.b0],
		[r0, lane.b0],
		[r1, lane.b1],
		[l1, lane.b1],
	]
}

export function crossed(lanes: Lane[], s: Sliver, angles: number[]): boolean {
	const lane = lanes[s.lane]
	return [lane.b0, lane.b1].some((b) => {
		const [left, right] = edgesAt(lane, s.pos, angles, b, 0)
		return right < left
	})
}

export function peekOf(lanes: Lane[], s: Sliver, stacked: boolean, angles: number[]): Point[] {
	return windowOf(lanes, s, stacked, angles, PEEK)
}

export function uncovered(layout: SliversLayout, angles: number[], rows = 64): number {
	const lanes = lanesOf(layout)
	let missing = 0
	let total = 0
	for (const [index, lane] of lanes.entries()) {
		const cells = layout.slivers.filter((s) => s.lane === index)
		for (let r = 0; r <= rows; r++) {
			const b = lane.b0 + ((lane.b1 - lane.b0) * r) / rows
			const spans = cells
				.map((s) => edgesAt(lane, s.pos, angles, b, 0))
				.map(([l, r]) => [Math.min(l, r), Math.max(l, r)])
				.sort((p, q) => p[0] - q[0])
			let reached = lane.a0
			for (const [l, r] of spans) {
				if (l - reached > GAP + 1e-6) missing += l - reached
				reached = Math.max(reached, r)
			}
			if (lane.a1 - reached > 1e-6) missing += lane.a1 - reached
			total += lane.a1 - lane.a0
		}
	}
	return total > 0 ? missing / total : 0
}

export function toLocal(s: { origin: { x: number; y: number }; scale: number }, points: Point[]): string {
	const local = points.map(([x, y]) => `${((x - s.origin.x) / s.scale).toFixed(2)}px ${((y - s.origin.y) / s.scale).toFixed(2)}px`)
	return `polygon(${local.join(', ')})`
}

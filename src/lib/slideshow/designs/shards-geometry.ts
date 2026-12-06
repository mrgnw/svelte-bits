import type { Point, Rect, Size } from '../internal/geometry.js'

export type ShardTransition = 'auto' | 'morph' | 'shards'

export const LINES_MIN = 5
export const LINES_SPAN = 5
export const LINE_ANGLE_MIN = 10
export const LINE_ANGLE_MAX = 40
export const DRIFT = 0.03
export const TURN_MIN = 2
export const TURN_SPAN = 5

export interface Shard {
	points: Point[]
	bounds: Rect
	centre: Point
	dx: number
	dy: number
	turn: number
	order: number
}

const RAD = Math.PI / 180

function cuts(length: number, depth: number, lines: number, rand: () => number): [number[], number[]] {
	const spacing = length / (lines + 1)
	const near: number[] = []
	const far: number[] = []
	for (let k = 1; k <= lines; k++) {
		const pivot = k * spacing + (rand() - 0.5) * spacing * 0.8
		const angle = (LINE_ANGLE_MIN + rand() * (LINE_ANGLE_MAX - LINE_ANGLE_MIN)) * (rand() < 0.5 ? -1 : 1)
		const offset = (depth / 2) * Math.tan(angle * RAD)
		near.push(Math.max(0, Math.min(length, pivot - offset)))
		far.push(Math.max(0, Math.min(length, pivot + offset)))
	}
	const sort = (a: number[]) => [0, ...a.sort((p, q) => p - q), length]
	return [sort(near), sort(far)]
}

function centroid(points: Point[]): Point {
	let area = 0
	let cx = 0
	let cy = 0
	for (let k = 0; k < points.length; k++) {
		const [x0, y0] = points[k]
		const [x1, y1] = points[(k + 1) % points.length]
		const cross = x0 * y1 - x1 * y0
		area += cross
		cx += (x0 + x1) * cross
		cy += (y0 + y1) * cross
	}
	if (Math.abs(area) < 1e-9) {
		const n = points.length
		return [points.reduce((s, p) => s + p[0], 0) / n, points.reduce((s, p) => s + p[1], 0) / n]
	}
	return [cx / (3 * area), cy / (3 * area)]
}

export function boundsOf(points: Point[]): Rect {
	const xs = points.map(([x]) => x)
	const ys = points.map(([, y]) => y)
	const x = Math.floor(Math.min(...xs))
	const y = Math.floor(Math.min(...ys))
	return { x, y, width: Math.ceil(Math.max(...xs)) - x, height: Math.ceil(Math.max(...ys)) - y }
}

function shuffled(count: number, rand: () => number): number[] {
	const order = Array.from({ length: count }, (_, k) => k)
	for (let k = count - 1; k > 0; k--) {
		const j = Math.floor(rand() * (k + 1))
		;[order[k], order[j]] = [order[j], order[k]]
	}
	return order
}

export function shardsOf(box: Size, rand: () => number): Shard[] {
	const across = box.width >= box.height
	const length = across ? box.width : box.height
	const depth = across ? box.height : box.width
	const lines = LINES_MIN + Math.floor(rand() * LINES_SPAN)
	const [near, far] = cuts(length, depth, lines, rand)
	const at = (along: number, side: number): Point => (across ? [along, side] : [side, along])
	const order = shuffled(lines + 1, rand)
	return Array.from({ length: lines + 1 }, (_, k) => {
		const points = [at(near[k], 0), at(near[k + 1], 0), at(far[k + 1], depth), at(far[k], depth)]
		const centre = centroid(points)
		const nx = centre[0] - box.width / 2
		const ny = centre[1] - box.height / 2
		const norm = Math.hypot(nx, ny) || 1
		const push = DRIFT * Math.max(box.width, box.height)
		return {
			points,
			bounds: boundsOf(points),
			centre,
			dx: (nx / norm) * push,
			dy: (ny / norm) * push,
			turn: (TURN_MIN + rand() * TURN_SPAN) * (rand() < 0.5 ? -1 : 1),
			order: order[k] / Math.max(1, lines),
		}
	})
}

export function polygon(points: Point[], origin: Point = [0, 0]): string {
	return `polygon(${points.map(([x, y]) => `${(x - origin[0]).toFixed(2)}px ${(y - origin[1]).toFixed(2)}px`).join(', ')})`
}

export function area(points: Point[]): number {
	let sum = 0
	for (let k = 0; k < points.length; k++) {
		const [x0, y0] = points[k]
		const [x1, y1] = points[(k + 1) % points.length]
		sum += x0 * y1 - x1 * y0
	}
	return Math.abs(sum) / 2
}

export function convex(points: Point[]): boolean {
	let sign = 0
	for (let k = 0; k < points.length; k++) {
		const [ax, ay] = points[k]
		const [bx, by] = points[(k + 1) % points.length]
		const [cx, cy] = points[(k + 2) % points.length]
		const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx)
		if (Math.abs(cross) < 1e-6) continue
		if (sign === 0) sign = Math.sign(cross)
		else if (Math.sign(cross) !== sign) return false
	}
	return true
}

export function inside(points: Point[], [x, y]: Point): boolean {
	let hit = false
	for (let k = 0, j = points.length - 1; k < points.length; j = k++) {
		const [xi, yi] = points[k]
		const [xj, yj] = points[j]
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
	}
	return hit
}

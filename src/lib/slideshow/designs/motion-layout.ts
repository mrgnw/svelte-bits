import type { Rect, Size } from '../internal/geometry.js'
import { fitMain } from '../internal/layout.js'
import { wrap } from '../internal/ring.js'
import type { NamedShape } from '../internal/geometry.js'

export const GAP = 6
const WINDOW = 24
const SINGLE_LANE_BELOW = 72
const LANE_TARGET = 160
const MAX_LANES = 5
const MAX_COPIES = 48
const SPEEDS = [14, 11, 16, 12, 15]
const ASPECT_MIN = 0.6
const ASPECT_MAX = 1.8
const FOLD_BELOW = 40
export const GROW_MAX = 1.6
const MIN_STEP = 3

export interface Tile {
	i: number
	width: number
	height: number
	primary: boolean
}

export interface Lane {
	tiles: Tile[]
	copies: number
	seconds: number
	reverse: boolean
}

export type Axis = 'x' | 'y'

export interface Strip {
	rect: Rect
	axis: Axis
	thick: number
	lanes: Lane[]
}

export interface MotionLayout {
	main: Rect
	strips: Strip[]
	signature: string
}

export function windowAround(count: number, index: number, size = WINDOW): number[] {
	if (count - 1 <= size) return Array.from({ length: count }, (_, i) => i).filter((i) => i !== index)
	const picked = new Set<number>()
	for (let step = 1; step <= size / 2; step++) {
		picked.add(wrap(index + step, count))
		picked.add(wrap(index - step, count))
	}
	return [...picked].sort((a, b) => a - b)
}

function insetFromMain(leftover: Rect, main: Rect): Rect {
	const thickness = Math.min(leftover.width, leftover.height)
	if (thickness <= GAP * 3) return leftover
	if (leftover.x >= main.width) return { ...leftover, x: leftover.x + GAP, width: leftover.width - GAP }
	return { ...leftover, y: leftover.y + GAP, height: leftover.height - GAP }
}

function centered(stage: Size, main: Rect): { main: Rect; rects: [Rect, Rect] } {
	if (main.width < stage.width) {
		const half = (stage.width - main.width) / 2
		return {
			main: { ...main, x: half },
			rects: [
				{ x: 0, y: 0, width: half - GAP, height: stage.height },
				{ x: half + main.width + GAP, y: 0, width: half - GAP, height: stage.height },
			],
		}
	}
	const half = (stage.height - main.height) / 2
	return {
		main: { ...main, y: half },
		rects: [
			{ x: 0, y: 0, width: stage.width, height: half - GAP },
			{ x: 0, y: half + main.height + GAP, width: stage.width, height: half - GAP },
		],
	}
}

export function naturalLength(photo: NamedShape, thick: number, axis: Axis): number {
	const aspect = Math.min(ASPECT_MAX, Math.max(ASPECT_MIN, photo.w / photo.h))
	return axis === 'x' ? thick * aspect : thick / aspect
}

export function lengthOf(tile: Tile, axis: Axis): number {
	return axis === 'x' ? tile.width : tile.height
}

export function cycleLength(tiles: Tile[], axis: Axis): number {
	return tiles.reduce((sum, tile) => sum + lengthOf(tile, axis) + GAP, 0)
}

function growth(natural: number[], caps: number[], target: number): number {
	const total = (f: number) => natural.reduce((sum, length, k) => sum + Math.min(length * f, caps[k]) + GAP, 0)
	if (total(1) >= target) return 1
	let low = 1
	let high = Math.max(...caps.map((cap, k) => cap / natural[k]))
	if (total(high) < target) return high
	for (let step = 0; step < 24; step++) {
		const mid = (low + high) / 2
		if (total(mid) >= target) high = mid
		else low = mid
	}
	return high
}

function laneTiles(order: number[], photos: readonly NamedShape[], thick: number, axis: Axis, along: number): Tile[] {
	const natural = order.map((i) => naturalLength(photos[i], thick, axis))
	const caps = natural.map((length) => Math.max(length, thick * GROW_MAX))
	const f = growth(natural, caps, along + Math.max(...caps))
	return order.map((i, k) => {
		const length = Math.min(natural[k] * f, caps[k])
		return axis === 'x'
			? { i, width: length, height: thick, primary: false }
			: { i, width: thick, height: length, primary: false }
	})
}

export function laneStep(others: number, lanes: number): number {
	return Math.max(Math.min(MIN_STEP, Math.floor(others / 2)), Math.floor(others / lanes))
}

function rotate(items: number[], offset: number): number[] {
	return [...items.slice(offset), ...items.slice(0, offset)]
}

function stripFor(rect: Rect, others: number[], photos: readonly NamedShape[], side: number): Strip {
	const axis = rect.width >= rect.height ? 'x' : 'y'
	const cross = axis === 'x' ? rect.height : rect.width
	const along = axis === 'x' ? rect.width : rect.height
	const wanted = cross < SINGLE_LANE_BELOW ? 1 : Math.round(cross / LANE_TARGET)
	const count = Math.max(1, Math.min(wanted, MAX_LANES, others.length))
	const thick = (cross - (count - 1) * GAP) / count
	const step = laneStep(others.length, count)
	const shift = side * Math.floor(others.length / 2)
	const lanes = Array.from({ length: count }, (_, lane) => {
		const order = rotate(others, (lane * step + shift) % others.length)
		const tiles = laneTiles(order, photos, thick, axis, along)
		const length = cycleLength(tiles, axis)
		const copies = Math.min(MAX_COPIES, Math.max(2, Math.ceil(along / length) + 1))
		const speed = SPEEDS[(lane + side * 2) % SPEEDS.length]
		return { tiles, copies, seconds: length / speed, reverse: (lane + side) % 2 === 1 }
	})
	return { rect, axis, thick, lanes }
}

function markPrimary(strips: Strip[]): Strip[] {
	const best = new Map<number, { tile: Tile; start: number }>()
	for (const strip of strips) {
		for (const lane of strip.lanes.filter((lane) => !lane.reverse)) {
			let start = 0
			for (const tile of lane.tiles) {
				const known = best.get(tile.i)
				if (known === undefined || start < known.start) best.set(tile.i, { tile, start })
				start += lengthOf(tile, strip.axis) + GAP
			}
		}
	}
	for (const { tile } of best.values()) tile.primary = true
	return strips
}

export function motionLayout(stage: Size, photos: readonly NamedShape[], index: number): MotionLayout {
	const current = photos[index]
	const fit = fitMain(stage, current.w, current.h, SINGLE_LANE_BELOW)
	const others = windowAround(photos.length, index)
	if (fit.leftover === null || others.length === 0) return { main: fit, strips: [], signature: '' }
	const spare = Math.max(stage.width - fit.width, stage.height - fit.height)
	if (spare / 2 < FOLD_BELOW) {
		const strips = markPrimary([stripFor(insetFromMain(fit.leftover, fit), others, photos, 0)])
		return { main: fit, strips, signature: signatureOf(strips) }
	}
	const { main, rects } = centered(stage, fit)
	const strips = markPrimary([stripFor(rects[0], others, photos, 0), stripFor(rects[1], others, photos, 1)])
	return { main, strips, signature: signatureOf(strips) }
}

function signatureOf(strips: Strip[]): string {
	return strips
		.map((strip) => {
			const lengths = strip.lanes.map((lane) => cycleLength(lane.tiles, strip.axis).toFixed(0)).join(',')
			return `${strip.axis}|${strip.lanes.length}|${strip.thick.toFixed(1)}|${lengths}`
		})
		.join(';')
}

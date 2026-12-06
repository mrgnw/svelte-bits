import { coverFit, focusOf, type Rect, type Shape, type Size } from '../internal/geometry.js'
import { fitMain } from '../internal/layout.js'
import { wrap } from '../internal/ring.js'

export const GAP = 2
export const PEEK = 4
export const MIN_LANE = 56
export const MIN_CELL = 44
export const LANE = 240
export const RATIO = 2
export const RATIO_MAX = 4
export const MAX_LANES = 3
export const MIN_PER_LANE = 3
export const CAP_SINGLE = 15
export const CAP_MULTI = 24
export const MAX_ANGLE = 45

export interface Placed {
	i: number
	main: boolean
	box: Size
	frame: Rect
	shift: { x: number; y: number }
	scale: number
}

export interface Sliver extends Placed {
	slot: number
	lane: number
	pos: number
	reach: Rect
	origin: { x: number; y: number }
}

export interface SliversLayout {
	stacked: boolean
	edge: boolean
	lanes: number
	perLane: number
	cell: Size
	pitch: number
	main: Placed
	slivers: Sliver[]
	placed: Placed[]
}

export interface Grid {
	edge: boolean
	lanes: number
	perLane: number
	thickness: number
	length: number
}

export function sliverWindow(count: number, index: number, slots: number): number[] {
	return Array.from({ length: slots }, (_, k) => {
		const offset = k === slots - 1 && slots > 1 ? -1 : k + 1
		return wrap(index + offset, count)
	})
}

function fitCount(length: number, size: number): number {
	return Math.floor((length + GAP) / (size + GAP))
}

function lanesFor(across: number, others: number): number {
	const wanted = Math.min(MAX_LANES, Math.max(1, Math.round(across / LANE)))
	return Math.max(1, Math.min(wanted, Math.floor(others / MIN_PER_LANE)))
}

export function sliverGrid(across: number, along: number, others: number): Grid {
	const single = { lanes: 1, perLane: 1, thickness: across, length: along }
	if (across < MIN_LANE) return { edge: true, ...single }
	if (others === 1) return { edge: false, ...single }
	const lanes = lanesFor(across, others)
	const thickness = (across - GAP * (lanes - 1)) / lanes
	const ideal = Math.round((along + GAP) / (thickness / RATIO + GAP))
	const most = fitCount(along, Math.max(MIN_CELL, thickness / RATIO_MAX))
	const cap = lanes === 1 ? CAP_SINGLE : CAP_MULTI
	const perLane = Math.max(1, Math.min(ideal, most, Math.floor(cap / lanes), Math.floor(others / lanes)))
	return { edge: false, lanes, perLane, thickness, length: (along - GAP * (perLane - 1)) / perLane }
}

function stripPastGap(leftover: Rect): Rect {
	const beside = leftover.x > 0
	const gap = (beside ? leftover.width : leftover.height) > 4 * GAP ? GAP : 0
	if (beside) return { ...leftover, x: leftover.x + gap, width: leftover.width - gap }
	return { ...leftover, y: leftover.y + gap, height: leftover.height - gap }
}

function placeMain(i: number, box: Size): Placed {
	return { i, main: true, box, frame: { x: 0, y: 0, ...box }, shift: { x: 0, y: 0 }, scale: 1 }
}

function grow(rect: Rect, stacked: boolean, low: number, high: number): Rect {
	if (stacked) return { x: rect.x, y: rect.y - low, width: rect.width, height: rect.height + low + high }
	return { x: rect.x - low, y: rect.y, width: rect.width + low + high, height: rect.height }
}

function placeSliver(
	slot: number,
	i: number,
	box: Size,
	cell: Rect,
	stacked: boolean,
	reachBy: number,
	lane: number,
	pos: number,
	focus: [number, number],
): Sliver {
	const reach = grow(cell, stacked, reachBy, reachBy)
	const { scale, x, y } = coverFit(reach, box, focus)
	const origin = { x, y }
	return { i, main: false, box, frame: cell, shift: { x: origin.x - cell.x, y: origin.y - cell.y }, scale, slot, lane, pos, reach, origin }
}

function cellRect(strip: Rect, stacked: boolean, grid: Grid, lane: number, pos: number): Rect {
	const across = lane * (grid.thickness + GAP)
	const along = pos * (grid.length + GAP)
	if (stacked) return { x: strip.x + across, y: strip.y + along, width: grid.thickness, height: grid.length }
	return { x: strip.x + along, y: strip.y + across, width: grid.length, height: grid.thickness }
}

export function sliversLayout(stage: Size, photos: Shape[], index: number): SliversLayout {
	const fit = fitMain(stage, photos[index].w, photos[index].h)
	const main = placeMain(index, { width: fit.width, height: fit.height })
	const empty = { stacked: false, edge: false, lanes: 0, perLane: 0, cell: { width: 0, height: 0 }, pitch: 0, main, slivers: [], placed: [main] }
	if (fit.leftover === null || photos.length < 2) return empty
	const strip = stripPastGap(fit.leftover)
	const stacked = strip.height > strip.width
	const across = stacked ? strip.width : strip.height
	const along = stacked ? strip.height : strip.width
	const grid = sliverGrid(across, along, photos.length - 1)
	const reachBy = (grid.thickness / 2) * Math.tan((MAX_ANGLE * Math.PI) / 180) + PEEK
	const count = grid.lanes * grid.perLane
	const slivers = sliverWindow(photos.length, index, count).map((i, slot) => {
		const lane = stacked ? slot % grid.lanes : Math.floor(slot / grid.perLane)
		const pos = stacked ? Math.floor(slot / grid.lanes) : slot % grid.perLane
		const own = fitMain(stage, photos[i].w, photos[i].h)
		const cell = cellRect(strip, stacked, grid, lane, pos)
		return placeSliver(slot, i, { width: own.width, height: own.height }, cell, stacked, reachBy, lane, pos, focusOf(photos[i]))
	})
	return {
		stacked,
		edge: grid.edge,
		lanes: grid.lanes,
		perLane: grid.perLane,
		cell: stacked ? { width: grid.thickness, height: grid.length } : { width: grid.length, height: grid.thickness },
		pitch: grid.length + GAP,
		main,
		slivers,
		placed: [main, ...slivers].sort((a, b) => a.i - b.i),
	}
}

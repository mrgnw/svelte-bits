import type { Rect, Shape, Size } from '../internal/geometry.js'
import { fitMain, tileRect } from '../internal/layout.js'
import { around } from '../internal/ring.js'

export const WINDOW = 24
export const MIN_TILE = 88
export const GAP = 2

export interface Slot {
	i: number
	rect: Rect
}

function smallest(rects: Rect[]): number {
	return Math.min(...rects.map((rect) => Math.min(rect.width, rect.height)))
}

function stripCount(strip: Rect, limit: number): number {
	const thickness = Math.min(strip.width, strip.height)
	const length = Math.max(strip.width, strip.height)
	return Math.max(1, Math.min(limit, Math.round(length / Math.max(thickness, MIN_TILE))))
}

function tiles(strip: Rect, photos: Shape[], index: number): Slot[] {
	const limit = Math.min(WINDOW - 1, photos.length - 1)
	const thin = Math.min(strip.width, strip.height) < MIN_TILE
	let n = thin ? stripCount(strip, limit) : Math.max(1, Math.min(limit, Math.floor((strip.width * strip.height) / MIN_TILE ** 2)))
	for (;;) {
		const ids = around(index, photos.length, n)
		const rects = tileRect(strip, ids.map((i) => photos[i]), { gap: GAP })
		if (thin || n === 1 || smallest(rects) >= MIN_TILE) return ids.map((i, k) => ({ i, rect: rects[k] }))
		n--
	}
}

export function gridSlots(stage: Size, photos: Shape[], index: number): Slot[] {
	if (photos.length === 0 || stage.width === 0 || stage.height === 0) return []
	const main = photos[index]
	const fit = fitMain(stage, main.w, main.h)
	const slots: Slot[] = [{ i: index, rect: { x: fit.x, y: fit.y, width: fit.width, height: fit.height } }]
	const left = fit.leftover
	if (left === null || photos.length === 1) return slots
	const beside = left.x > 0
	const strip = beside
		? { ...left, x: left.x + GAP, width: Math.max(0, left.width - GAP) }
		: { ...left, y: left.y + GAP, height: Math.max(0, left.height - GAP) }
	if (strip.width < 1 || strip.height < 1) return [{ i: index, rect: { x: 0, y: 0, ...stage } }]
	return slots.concat(tiles(strip, photos, index))
}

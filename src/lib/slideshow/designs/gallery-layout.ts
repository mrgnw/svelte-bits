import type { Shape } from '../internal/geometry.js'

export const GAP = 2
const MIN_TARGET = 120
const MAX_TARGET = 300
const WIDTH_SHARE = 0.18

export interface Tile {
	i: number
	width: number
}

export interface Row {
	y: number
	height: number
	tiles: Tile[]
}

export function targetHeight(width: number): number {
	return Math.min(MAX_TARGET, Math.max(MIN_TARGET, width * WIDTH_SHARE))
}

function aspect(shape: Shape): number {
	return shape.w > 0 && shape.h > 0 ? shape.w / shape.h : 1
}

function row(y: number, height: number, ids: number[], photos: Shape[]): Row {
	return { y, height, tiles: ids.map((i) => ({ i, width: height * aspect(photos[i]) })) }
}

export function justifiedRows(width: number, photos: Shape[], gap = GAP): Row[] {
	if (width <= 0 || photos.length === 0) return []
	const target = targetHeight(width)
	const rows: Row[] = []
	let ids: number[] = []
	let sum = 0
	let y = 0
	for (let i = 0; i < photos.length; i++) {
		ids.push(i)
		sum += aspect(photos[i])
		const height = (width - gap * (ids.length - 1)) / sum
		if (height > target) continue
		rows.push(row(y, height, ids, photos))
		y += height + gap
		ids = []
		sum = 0
	}
	if (ids.length > 0) {
		const height = Math.min(target, (width - gap * (ids.length - 1)) / sum)
		rows.push(row(y, height, ids, photos))
	}
	return rows
}

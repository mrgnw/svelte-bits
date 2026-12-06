import type { Rect, Shape, Size } from './geometry.js'

export interface MainFit extends Rect {
	leftover: Rect | null
	thin: boolean
}

const SUBPIXEL = 0.5

export function fitMain(stage: Size, w: number, h: number, minStrip = 56): MainFit {
	const scale = Math.min(stage.width / w, stage.height / h)
	const width = w * scale
	const height = h * scale
	const spareX = stage.width - width
	const spareY = stage.height - height
	let leftover: Rect | null = null
	if (spareX >= SUBPIXEL) leftover = { x: width, y: 0, width: spareX, height: stage.height }
	else if (spareY >= SUBPIXEL) leftover = { x: 0, y: height, width: stage.width, height: spareY }
	const thickness = leftover ? Math.min(leftover.width, leftover.height) : 0
	return { x: 0, y: 0, width, height, leftover, thin: leftover !== null && thickness < minStrip }
}

interface Group {
	low: number
	high: number
}

function groupRange(aspects: number[]): Group {
	let row = 0
	let column = 0
	for (const aspect of aspects) {
		row += aspect
		column += 1 / aspect
	}
	return { low: 1 / column, high: row }
}

function natural(aspects: number[]): number {
	const { low, high } = groupRange(aspects)
	return Math.sqrt(low * high)
}

function mismatch(aspects: number[], rect: Size): number {
	const target = Math.log(rect.width / rect.height)
	if (aspects.length === 1) return Math.abs(target - Math.log(aspects[0]))
	const { low, high } = groupRange(aspects)
	if (target < Math.log(low)) return Math.log(low) - target
	if (target > Math.log(high)) return target - Math.log(high)
	return 0
}

function split(rect: Rect, share: number, vertical: boolean, gap: number): [Rect, Rect] {
	if (vertical) {
		const first = (rect.width - gap) * share
		return [
			{ x: rect.x, y: rect.y, width: first, height: rect.height },
			{ x: rect.x + first + gap, y: rect.y, width: rect.width - gap - first, height: rect.height },
		]
	}
	const first = (rect.height - gap) * share
	return [
		{ x: rect.x, y: rect.y, width: rect.width, height: first },
		{ x: rect.x, y: rect.y + first + gap, width: rect.width, height: rect.height - gap - first },
	]
}

function partition(rect: Rect, aspects: number[], gap: number, out: Rect[]) {
	if (aspects.length === 1) {
		out.push(rect)
		return
	}
	let best: { cost: number; at: number; halves: [Rect, Rect] } | null = null
	for (const vertical of [true, false]) {
		for (let at = 1; at < aspects.length; at++) {
			const head = natural(aspects.slice(0, at))
			const tail = natural(aspects.slice(at))
			const share = vertical ? head / (head + tail) : 1 / head / (1 / head + 1 / tail)
			const halves = split(rect, share, vertical, gap)
			const cost = mismatch(aspects.slice(0, at), halves[0]) + mismatch(aspects.slice(at), halves[1])
			if (best === null || cost < best.cost) best = { cost, at, halves }
		}
	}
	if (best === null) throw new Error('tileRect: no split for more than one photo')
	partition(best.halves[0], aspects.slice(0, best.at), gap, out)
	partition(best.halves[1], aspects.slice(best.at), gap, out)
}

export function tileRect(rect: Rect, photos: Shape[], { gap = 0 }: { gap?: number } = {}): Rect[] {
	if (photos.length === 0) return []
	const out: Rect[] = []
	partition(rect, photos.map((photo) => photo.w / photo.h), gap, out)
	return out
}

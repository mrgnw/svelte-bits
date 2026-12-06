import type { Rect, Size } from '../internal/geometry.js'
import { fitMain, tileRect } from '../internal/layout.js'
import { wrap } from '../internal/ring.js'
import type { NamedShape } from '../internal/geometry.js'

export const WINDOW = 20

const MAX_TILT = 6
const MAIN_TILT_MIN = 0.75
const MAIN_TILT_MAX = 1.5
const PRINT_EDGE = 3
const INFLATE = 1.14
const UNIT_SHARE = 0.4
const UNIT_MIN = 110
const UNIT_MAX = 260
const MIN_STRIP = 56
const RIBBON_MAX = 80
const RIBBON_LENGTH = 1.4
const HIDDEN_SCALE = 0.5
const BED_DETAIL = 4
const SUBPIXEL = 0.5

export interface Pose {
	x: number
	y: number
	r: number
	s: number
}

export type Role = 'main' | 'pile' | 'bed' | 'hidden'

export type Anchor = 'start' | 'center' | 'end'

export interface DealtCard {
	i: number
	name: string
	role: Role
	box: Size
	pose: Pose
	view: Size
	z: number
}

export interface DeckMemory {
	main: string | null
	anchor: Anchor | null
	pile: string[]
}

export interface Deal {
	cards: DealtCard[]
	memory: DeckMemory
}

interface Placement {
	main: Rect
	rects: Rect[]
	anchor: Anchor
}

export function nearby(index: number, count: number, limit: number): number[] {
	const size = Math.min(limit, count)
	const out = [index]
	for (let step = 1; out.length < size; step++) {
		for (const i of [wrap(index + step, count), wrap(index - step, count)]) {
			if (out.length < size && !out.includes(i)) out.push(i)
		}
	}
	return out
}

function unitHash(name: string, salt: number): number {
	let hash = 2166136261 ^ salt
	for (let k = 0; k < name.length; k++) hash = Math.imul(hash ^ name.charCodeAt(k), 16777619)
	hash ^= hash >>> 13
	hash = Math.imul(hash, 0x5bd1e995)
	hash ^= hash >>> 15
	return (hash >>> 0) / 0x100000000
}

function tilt(name: string): number {
	return unitHash(name, 0) * 2 * MAX_TILT - MAX_TILT
}

function mainTilt(name: string): number {
	const u = unitHash(name, 1) * 2 - 1
	return Math.sign(u || 1) * (MAIN_TILT_MIN + Math.abs(u) * (MAIN_TILT_MAX - MAIN_TILT_MIN))
}

function anchorFor(name: string, spare: number, memory: DeckMemory): Anchor {
	const options: Anchor[] = spare < SUBPIXEL ? ['start'] : spare / 2 >= MIN_STRIP ? ['start', 'center', 'end'] : ['start', 'end']
	if (memory.main === name && memory.anchor !== null && options.includes(memory.anchor)) return memory.anchor
	const pick = Math.floor(unitHash(name, 2) * options.length)
	const anchor = options[pick]
	if (anchor !== memory.anchor || options.length === 1) return anchor
	return options[(pick + 1) % options.length]
}

function ribbon(strip: Rect, vertical: boolean, before: boolean, stage: Size): Rect {
	const thickness = vertical ? strip.width : strip.height
	if (thickness >= MIN_STRIP) return strip
	const grown = Math.max(thickness, Math.min(thickness * 2, RIBBON_MAX))
	if (vertical) return { x: before ? 0 : stage.width - grown, y: 0, width: grown, height: stage.height }
	return { x: 0, y: before ? 0 : stage.height - grown, width: stage.width, height: grown }
}

function place(stage: Size, photo: NamedShape, memory: DeckMemory): Placement {
	const fit = fitMain(stage, photo.w, photo.h)
	const vertical = stage.width - fit.width >= stage.height - fit.height
	const spare = vertical ? stage.width - fit.width : stage.height - fit.height
	const anchor = anchorFor(photo.name, spare, memory)
	const offset = anchor === 'start' ? 0 : anchor === 'center' ? spare / 2 : spare
	const main = vertical
		? { x: offset, y: 0, width: fit.width, height: fit.height }
		: { x: 0, y: offset, width: fit.width, height: fit.height }
	const rects: Rect[] = []
	const after = spare - offset
	if (vertical) {
		if (offset >= SUBPIXEL) rects.push(ribbon({ x: 0, y: 0, width: offset, height: stage.height }, true, true, stage))
		if (after >= SUBPIXEL) rects.push(ribbon({ x: offset + fit.width, y: 0, width: after, height: stage.height }, true, false, stage))
	} else {
		if (offset >= SUBPIXEL) rects.push(ribbon({ x: 0, y: 0, width: stage.width, height: offset }, false, true, stage))
		if (after >= SUBPIXEL) rects.push(ribbon({ x: 0, y: offset + fit.height, width: stage.width, height: after }, false, false, stage))
	}
	return { main, rects, anchor }
}

function pileCount(rect: Rect, stage: Size): number {
	const unit = Math.min(UNIT_MAX, Math.max(UNIT_MIN, Math.min(stage.width, stage.height) * UNIT_SHARE))
	const thickness = Math.min(rect.width, rect.height)
	const count =
		thickness < unit
			? Math.round(Math.max(rect.width, rect.height) / (thickness * RIBBON_LENGTH))
			: Math.round((rect.width * rect.height) / (unit * unit))
	return Math.max(1, count)
}

function split(rects: Rect[], stage: Size, available: number): number[] {
	let remaining = available
	return rects.map((rect, n) => {
		const reserve = rects.length - n - 1
		const count = Math.max(0, Math.min(pileCount(rect, stage), remaining - reserve))
		remaining -= count
		return count
	})
}

function printScale(box: Size, cell: Size, degrees: number): number {
	const radians = (Math.abs(degrees) * Math.PI) / 180
	const cos = Math.cos(radians)
	const sin = Math.sin(radians)
	const coverW = (cell.width * cos + cell.height * sin) / box.width
	const coverH = (cell.width * sin + cell.height * cos) / box.height
	const inflated = INFLATE * Math.max(cell.width / box.width, cell.height / box.height)
	return Math.max(coverW, coverH, inflated)
}

function mainScale(main: Rect, degrees: number): number {
	const radians = (Math.abs(degrees) * Math.PI) / 180
	const cos = Math.cos(radians)
	const sin = Math.sin(radians)
	const spanW = main.width * cos + main.height * sin + 2 * PRINT_EDGE
	const spanH = main.width * sin + main.height * cos + 2 * PRINT_EDGE
	return Math.min(main.width / spanW, main.height / spanH)
}

function arrange(previous: string[], main: string, wanted: string[]): string[] {
	const fresh = wanted.filter((name) => !previous.includes(name))
	const order: string[] = []
	for (const name of previous) {
		if (name === main) {
			const incoming = fresh.shift()
			if (incoming !== undefined) order.push(incoming)
		} else if (wanted.includes(name)) order.push(name)
	}
	return [...order, ...fresh]
}

export function deal(
	stage: Size,
	photos: readonly NamedShape[],
	index: number,
	memory: DeckMemory,
	excluded: string | null,
	still: boolean,
): Deal {
	const count = photos.length
	const lookup = new Map(photos.map((photo, i) => [photo.name, i]))
	const main = photos[index]
	const placement = place(stage, main, memory)
	const near = nearby(index, count, WINDOW).map((i) => photos[i].name)
	const usable = (name: string) => name !== main.name && name !== excluded && lookup.has(name)
	const candidates = near.filter(usable)
	if (memory.main !== null && memory.main !== main.name && usable(memory.main)) {
		candidates.splice(candidates.indexOf(memory.main), 1)
		candidates.unshift(memory.main)
	}
	const spareForBed = still ? 0 : 1
	const counts = split(placement.rects, stage, Math.min(candidates.length - spareForBed, WINDOW - 3))
	const size = counts.reduce((sum, n) => sum + n, 0)
	const pile = arrange(memory.pile, main.name, candidates.slice(0, size))
	const boxOf = (photo: NamedShape) => {
		const own = fitMain(stage, photo.w, photo.h)
		return { width: own.width, height: own.height }
	}
	const center = { x: placement.main.x + placement.main.width / 2, y: placement.main.y + placement.main.height / 2 }

	const r = still ? 0 : mainTilt(main.name)
	const s = still ? 1 : mainScale(placement.main, r)
	const cards: DealtCard[] = [
		{
			i: index,
			name: main.name,
			role: 'main',
			box: boxOf(main),
			pose: { ...center, r, s },
			view: { width: placement.main.width * s, height: placement.main.height * s },
			z: WINDOW * 2,
		},
	]
	const cells: Rect[] = []
	let taken = 0
	placement.rects.forEach((rect, n) => {
		const names = pile.slice(taken, taken + counts[n])
		taken += counts[n]
		cells.push(...tileRect(rect, names.map((name) => photos[lookup.get(name) as number])))
	})
	pile.forEach((name, n) => {
		const i = lookup.get(name) as number
		const box = boxOf(photos[i])
		const cell = cells[n]
		const r = still ? 0 : tilt(name)
		const s = printScale(box, cell, r)
		const pose = { x: cell.x + cell.width / 2, y: cell.y + cell.height / 2, r, s }
		cards.push({ i, name, role: 'pile', box, pose, view: { width: box.width * s, height: box.height * s }, z: 0 })
	})
	const prints = cards.slice(1).sort((a, b) => b.view.width * b.view.height - a.view.width * a.view.height)
	prints.forEach((card, rank) => (card.z = rank + 2))
	const dealt = new Set(cards.map((card) => card.name))
	const rest = (excluded !== null && lookup.has(excluded) ? [excluded, ...near] : near).filter((name) => !dealt.has(name))
	const bed = rest.find((name) => name !== excluded)
	if (bed !== undefined && !still) {
		dealt.add(bed)
		const i = lookup.get(bed) as number
		const box = boxOf(photos[i])
		const s = Math.max(placement.main.width / box.width, placement.main.height / box.height)
		const view = { width: (box.width * s) / BED_DETAIL, height: (box.height * s) / BED_DETAIL }
		cards.push({ i, name: bed, role: 'bed', box, pose: { ...center, r: 0, s }, view, z: 1 })
	}
	for (const name of rest) {
		if (cards.length >= WINDOW) break
		if (dealt.has(name)) continue
		dealt.add(name)
		const i = lookup.get(name) as number
		const box = boxOf(photos[i])
		const pose = { ...center, r: 0, s: HIDDEN_SCALE }
		const view = { width: box.width * HIDDEN_SCALE, height: box.height * HIDDEN_SCALE }
		cards.push({ i, name, role: 'hidden', box, pose, view, z: 0 })
	}
	return { cards, memory: { main: main.name, anchor: placement.anchor, pile } }
}
